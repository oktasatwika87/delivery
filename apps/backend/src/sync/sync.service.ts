import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

import type {
  Payment,
  ReleasedOrder,
  SyncPullResponse,
  SyncPushPayload,
  SyncPushResponse,
  SyncRecordAck,
  SyncRecordPull,
} from '@delivery/shared';

import { ChatGateway } from '../chat/chat.gateway';
import { chatKeDomain } from '../chat/chat.mapper';
import { ChatService } from '../chat/chat.service';
import { orderKeDomain } from '../orders/orders.mapper';

/** Bentuk UUID, huruf besar atau kecil, sama dengan id di seluruh backend. */
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Batas jumlah id yang diterima dari satu kali pull. */
const HELD_ORDER_IDS_MAX = 100;

/**
 * Kursor paling baru yang boleh diberikan, dihitung mundur dari awal pull.
 *
 * `updatedAt` diisi sebelum barisnya tersimpan, misalnya selagi menunggu kunci
 * order. Baris yang baru tersimpan sesudah pull bisa lebih tua dari baris yang
 * sudah terambil, dan kalau kursornya sudah lewat, baris itu tidak pernah
 * terkirim. Jadi perubahan yang masih baru dikirim sekali lagi di pull
 * berikutnya.
 *
 * 20 detik lebih lama dari antre koneksi (10 detik) ditambah satu transaksi
 * (5 detik) di Prisma, dan lebih pendek dari jarak sinkron HP (30 detik).
 */
const TENGGANG_KURSOR_MS = 20_000;

/** Data yang tidak bisa diubah lewat sinkron, dan alasan penolakannya. */
const ALASAN_TOLAK_PUSH = new Map([
  ['order', 'Order hanya bisa diubah lewat endpoint order'],
  ['payment', 'Pembayaran hanya bisa diubah lewat endpoint pembayaran'],
]);

/**
 * Mengubah query `heldOrderIds` (id dipisah koma) jadi daftar id yang sah.
 * Tidak pernah melempar galat: pull tidak boleh gagal karena parameter ini,
 * walaupun HP mengirim bentuk yang salah. Dipakai untuk memberi tahu driver
 * bahwa order yang masih dipegangnya sudah bukan miliknya lagi.
 */
export function parseHeldOrderIds(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  const parts = value.split(',');
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (!UUID_REGEX.test(trimmed)) continue;
    const normalized = trimmed.toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
    if (result.length >= HELD_ORDER_IDS_MAX) break;
  }
  return result;
}

@Injectable()
export class SyncService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  async applyPush(payload: SyncPushPayload, userId: string): Promise<SyncPushResponse> {
    const acks: SyncRecordAck[] = [];
    for (const record of payload.records) {
      const ack = await this.applyOne(record.entityType, record, userId);
      acks.push(ack);
    }
    return { acks };
  }

  async pullSince(
    deviceId: string,
    userId: string,
    since: string | null,
    heldOrderIds: string[] = [],
  ): Promise<SyncPullResponse> {
    const sinceDate = since ? new Date(since) : new Date(0);
    // Dihitung sebelum kueri pertama, supaya lamanya pull tidak mengurangi tenggang.
    const batasKursor = new Date(Date.now() - TENGGANG_KURSOR_MS);

    // Dapatkan order IDs di mana user adalah customer ATAU driver
    // roomId di chat_messages merujuk ke orderId
    const userOrders = await this.prisma.order.findMany({
      where: { OR: [{ customerId: userId }, { driverId: userId }] },
      select: { id: true },
    });
    const userOrderIds = userOrders.map((o) => o.id);

    // Pull orders (customer atau driver)
    const [orders, payments, chats] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          updatedAt: { gt: sinceDate },
          OR: [{ customerId: userId }, { driverId: userId }],
        },
      }),
      // Payments visible oleh customer DAN driver (driver perlu tahu COD status sebelum antar)
      this.prisma.payment.findMany({
        where: {
          updatedAt: { gt: sinceDate },
          order: { OR: [{ customerId: userId }, { driverId: userId }] },
        },
      }),
      // Chat messages: tampilkan semua pesan di room tempat user terlibat
      // roomId = orderId, jadi filter berdasarkan userOrderIds
      this.prisma.chatMessage.findMany({
        where: {
          updatedAt: { gt: sinceDate },
          roomId: { in: userOrderIds },
        },
      }),
    ]);

    // Order yang baru dipegang driver bisa sudah punya chat dari sebelumnya,
    // dan chat itu lebih tua dari kursornya. Menerima order mengubah
    // updatedAt order, jadi chat lamanya dikirim bersama order yang berubah.
    // Batas lte membuat pesan yang sudah terambil di atas tidak dikirim dua
    // kali, dan kursor tidak ikut bergeser.
    const orderDriverBerubah = since
      ? orders.filter((o) => o.driverId === userId).map((o) => o.id)
      : [];
    const chatLama =
      orderDriverBerubah.length > 0
        ? await this.prisma.chatMessage.findMany({
            where: {
              updatedAt: { lte: sinceDate },
              roomId: { in: orderDriverBerubah },
            },
          })
        : [];

    // Order yang menurut HP masih dipegang pemanggil tapi di server sudah
    // bukan miliknya. Hanya id dan versi yang dikirim, karena pemanggil
    // sudah tidak berhak melihat data order itu. Disaring di kode, bukan
    // dengan NOT di Prisma: perbandingan dengan driverId null hasilnya NULL
    // di SQL, jadi order di pool ikut tersaring keluar.
    let releasedOrders: ReleasedOrder[] = [];
    if (heldOrderIds.length > 0) {
      const heldRows = await this.prisma.order.findMany({
        where: { id: { in: heldOrderIds } },
        select: { id: true, version: true, customerId: true, driverId: true },
      });
      releasedOrders = heldRows
        .filter((row) => row.driverId !== userId && row.customerId !== userId)
        .map((row) => ({ id: row.id, version: row.version }));
    }

    const records: SyncRecordPull[] = [
      ...orders.map((o) => ({
        entityType: 'order' as const,
        id: o.id,
        deleted: !!o.deletedAt,
        serverChangedAt: o.updatedAt.toISOString(),
        serverVersion: o.version,
        data: orderKeDomain(o),
      })),
      ...payments.map((p) => ({
        entityType: 'payment' as const,
        id: p.id,
        deleted: !!p.deletedAt,
        serverChangedAt: p.updatedAt.toISOString(),
        serverVersion: p.version,
        data: this.paymentToDomain(p),
      })),
      ...[...chatLama, ...chats].map((c) => ({
        entityType: 'chat_message' as const,
        id: c.id,
        deleted: !!c.deletedAt,
        serverChangedAt: c.updatedAt.toISOString(),
        serverVersion: c.version,
        data: chatKeDomain(c),
      })),
    ];

    // Update cursor (last seen updatedAt per device). Berhenti di batasKursor,
    // tapi tidak pernah mundur dari kursor yang dikirim HP.
    const lastUpdatedAt = records.reduce<Date | null>((acc, r) => {
      const berubah = new Date(r.serverChangedAt);
      const calon = berubah > batasKursor ? batasKursor : berubah;
      return !acc || calon > acc ? calon : acc;
    }, sinceDate);
    if (lastUpdatedAt) {
      await this.prisma.syncCursor.upsert({
        where: { deviceId },
        create: {
          deviceId,
          userId,
          cursor: lastUpdatedAt.toISOString(),
        },
        update: { cursor: lastUpdatedAt.toISOString() },
      });
    }

    // Update driver lastSeenAt setiap kali device berhasil sync.
    // Dipakai untuk menilai kapan customer boleh meminta driver lain.
    await this.prisma.user.updateMany({
      where: { id: userId },
      data: { lastSeenAt: new Date() },
    });

    return {
      nextCursor: lastUpdatedAt ? lastUpdatedAt.toISOString() : since,
      records,
      releasedOrders,
      serverTime: new Date().toISOString(),
    };
  }

  /**
   * Terapkan satu kiriman sinkron. Hanya pesan chat yang diterima.
   *
   * App sekarang tidak mengirim order dan payment, tapi app versi lama masih
   * bisa. Keduanya ditolak tanpa membaca database, jadi balasannya tidak bisa
   * dipakai untuk melihat data orang lain. HP mendapat data terbaru lewat pull.
   */
  public async applyOne(
    entityType: string,
    record: SyncPushPayload['records'][number],
    userId: string,
  ): Promise<SyncRecordAck> {
    const { id, data, baseVersion, op } = record;
    const now = new Date().toISOString();

    if (entityType !== 'chat_message') {
      const alasan = ALASAN_TOLAK_PUSH.get(entityType) ?? 'Tipe data tidak dikenal';
      return this.nack(id, entityType, 'rejected', alasan, now);
    }

    if (op === 'create') {
      try {
        const { message, created } = await this.chatService.send(
          {
            id,
            roomId: data.roomId,
            body: data.body,
            attachment: data.attachment,
            clientCreatedAt: data.clientCreatedAt,
          },
          userId,
        );
        if (created) {
          this.chatGateway.emitNewMessage(message);
        }
        return {
          id: message.id,
          entityType: 'chat_message' as const,
          status: 'accepted',
          serverVersion: message.version,
          serverChangedAt: new Date().toISOString(),
        };
      } catch (err: unknown) {
        if (err instanceof ForbiddenException) {
          return this.nack(id, 'chat_message', 'rejected',
            'Pesan ditolak: bukan peserta chat order ini atau id pesan sudah dipakai', new Date().toISOString());
        }
        throw err;
      }
    }

    // Update/delete: OCC check dulu, lalu cek senderId
    const row = await this.prisma.chatMessage.findUnique({ where: { id } });
    if (!row) {
      return this.nack(id, 'chat_message', 'rejected', `Entity ${id} not found`, now);
    }
    if (row.version !== baseVersion) {
      return {
        id: row.id,
        entityType: 'chat_message',
        status: 'conflict',
        reason: `Version mismatch: base=${baseVersion}, server=${row.version}`,
        serverVersion: row.version,
        serverChangedAt: row.updatedAt.toISOString(),
        serverData: chatKeDomain(row),
      };
    }
    // Setelah OCC pass, cek sender
    if (row.senderId !== userId) {
      return this.nack(id, 'chat_message', 'rejected', 'Pesan ini bukan milik Anda', now, row.version);
    }

    if (op === 'delete') {
      const deleted = await this.prisma.chatMessage.update({
        where: { id },
        data: { deletedAt: new Date(), version: { increment: 1 } },
      });
      return {
        id,
        entityType: 'chat_message' as const,
        status: 'accepted',
        serverVersion: deleted.version,
        serverChangedAt: now,
      };
    }

    // op === 'update': hanya body & attachment; status dari klien diabaikan
    const updated = await this.prisma.chatMessage.update({
      where: { id },
      data: {
        body: data.body,
        attachmentJson: data.attachment ?? undefined,
        version: { increment: 1 },
      },
    });
    return {
      id,
      entityType: 'chat_message' as const,
      status: 'accepted',
      serverVersion: updated.version,
      serverChangedAt: now,
    };
  }

  private nack(
    id: string,
    entityType: string,
    status: 'rejected' | 'conflict',
    reason: string,
    now: string,
    serverVersion: number = 0,
  ): SyncRecordAck {
    return { id, entityType: entityType as SyncRecordAck['entityType'], status, reason, serverVersion, serverChangedAt: now };
  }

  private paymentToDomain(row: {
    id: string;
    orderId: string;
    idempotencyKey: string;
    method: string;
    status: string;
    amountCents: number;
    currency: string;
    kind: string;
    externalRef: string | null;
    version: number;
    createdAt: Date;
    updatedAt: Date;
  }): Payment {
    return {
      id: row.id,
      orderId: row.orderId,
      method: row.method as Payment['method'],
      status: row.status as Payment['status'],
      amountCents: row.amountCents,
      currency: row.currency,
      kind: row.kind as Payment['kind'],
      idempotencyKey: row.idempotencyKey,
      externalRef: row.externalRef ?? undefined,
      version: row.version,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
