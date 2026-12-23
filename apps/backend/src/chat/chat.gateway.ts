import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { ChatMessage } from '@delivery/shared';
import { JwtService } from '@nestjs/jwt';

import { ChatService } from './chat.service';
import { SendChatMessageDto } from './chat.dto';
import { createSocketAuthMiddleware } from '../auth/socket-auth';

/**
 * Ruang pribadi satu user. Setiap socket masuk ke ruang ini saat connect,
 * jadi semua socket milik satu user bisa dikecualikan sekaligus waktu
 * socket lain dikeluarkan dari ruang order.
 */
function ruangPribadi(userId: string): string {
  return `user:${userId}`;
}

/**
 * WebSocket Gateway untuk chat real-time.
 *
 * Auth: JWT diverifikasi di middleware namespace (lihat socket-auth.ts)
 * yang dipasang lewat afterInit. handleConnection tinggal memastikan userId
 * ada di socket.data.
 * roomId = orderId kontrak yang sama dengan ChatService.
 * Ownership validasi dilakukan via ChatService.validateRoomAccess().
 */
@WebSocketGateway({ namespace: '/chat', cors: true })
export class ChatGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer() server!: Server;

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Pasang middleware auth namespace sebelum ada soket yang tersambung.
   */
  afterInit(server: Pick<Server, 'use'>): void {
    server.use(createSocketAuthMiddleware(this.jwtService, '/chat'));
  }

  /**
   * Middleware sudah mengisi socket.data.userId. Kalau kosong (seharusnya
   * tidak terjadi karena middleware menolak lebih dulu), socket diputus.
   */
  async handleConnection(client: Socket): Promise<void> {
    const userId: unknown = client.data['userId'];
    if (typeof userId !== 'string' || userId.length === 0) {
      client.disconnect();
      return;
    }

    // Dipakai keluarkanSelainCustomer untuk mengenali socket customer.
    await client.join(ruangPribadi(userId));
  }

  /**
   * User join ke room chat (order-specific).
   *
   * Payload: { roomId: string }
   *
   * Validasi: user harus customer atau driver dari order terkait
   * (reuse ChatService.validateRoomAccess).
   */
  @SubscribeMessage('join_room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string },
  ): Promise<{ success: boolean; error?: string }> {
    const userId = client.data['userId'] as string | undefined;
    if (!userId) {
      return { success: false, error: 'Not authenticated' };
    }

    let sudahJoin = false;
    try {
      // Ownership validation via ChatService (reuse logic dari REST endpoint)
      await this.chatService.validateRoomAccess(payload.roomId, userId);

      // Join Socket.IO room
      await client.join(payload.roomId);
      sudahJoin = true;

      // Order bisa dilepas ke pool di antara cek pertama dan masuk ruang,
      // jadi hak akses dicek sekali lagi setelah join.
      await this.chatService.validateRoomAccess(payload.roomId, userId);

      return { success: true };
    } catch (err) {
      // Cek kedua gagal: ruang sudah dimasuki, jadi socket dikeluarkan lagi
      // supaya tidak tetap menerima pesan order yang bukan haknya.
      if (sudahJoin) {
        await client.leave(payload.roomId);
      }
      return { success: false, error: (err as Error).message };
    }
  }

  /**
   * Keluarkan semua socket di ruang order ini kecuali socket customer.
   *
   * Dipakai saat order dilepas ke pool: driver lama masih berada di ruang
   * order itu, jadi tanpa dikeluarkan dia masih kebagian pesan customer
   * untuk driver berikutnya.
   */
  keluarkanSelainCustomer(orderId: string, customerId: string): void {
    this.server.in(orderId).except(ruangPribadi(customerId)).socketsLeave(orderId);
  }

  /**
   * Pancarkan new_message ke semua client di room.
   * Harusnya dipanggil oleh pemanggil (gateway, controller, sync) setelah pesan dibuat.
   */
  emitNewMessage(message: ChatMessage): void {
    this.server.to(message.roomId).emit('new_message', message);
  }

  /**
   * Kirim chat message.
   *
   * Payload: SendChatMessageDto
   *
   * Validasi room access dilakukan di ChatService.send().
   * Setelah berhasil, broadcast ke semua socket di room yang sama.
   */
  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: unknown,
  ): Promise<{ success: boolean; error?: string; message?: ChatMessage }> {
    const userId = client.data['userId'] as string | undefined;
    if (!userId) {
      return { success: false, error: 'Not authenticated' };
    }

    const dto = plainToInstance(SendChatMessageDto, payload);
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length > 0) {
      const first = errors[0];
      const msg = Object.values(first.constraints ?? {})[0] ?? 'Payload tidak valid';
      return { success: false, error: msg };
    }

    try {
      const { message, created } = await this.chatService.send(dto, userId);

      if (created) {
        this.emitNewMessage(message);
      }

      return { success: true, message };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  /**
   * Leave room (opsional, socket auto-leave saat disconnect).
   */
  @SubscribeMessage('leave_room')
  handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { roomId: string },
  ): void {
    client.leave(payload.roomId);
  }
}
