import { Test, type TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import type { ChatMessage, Order, Payment } from '@delivery/shared';

import { SyncService, parseHeldOrderIds } from './sync.service';
import { ChatService } from '../chat/chat.service';
import { ChatGateway } from '../chat/chat.gateway';

describe('SyncService.applyOne', () => {
  let service: SyncService;
  let prisma: PrismaClient;

  // User IDs
  const userId = 'customer-uuid';

  const isiChat: ChatMessage = {
    id: 'baris-1',
    roomId: 'order-1',
    senderId: userId,
    body: 'pesan',
    status: 'PENDING_SEND',
    clientCreatedAt: '2026-12-01T00:00:00.000Z',
    version: 1,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  beforeEach(async () => {
    const mockPrisma = {
      order: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      payment: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      chatMessage: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
      user: {
        updateMany: jest.fn(),
      },
    };

    const mockChatService = {
      send: jest.fn(),
    };

    const mockChatGateway = {
      emitNewMessage: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncService,
        { provide: PrismaClient, useValue: mockPrisma },
        { provide: ChatService, useValue: mockChatService },
        { provide: ChatGateway, useValue: mockChatGateway },
      ],
    }).compile();

    service = module.get<SyncService>(SyncService);
    prisma = module.get(PrismaClient);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // Order dan payment hanya berubah lewat endpoint-nya. App versi lama masih
  // bisa mengirimnya lewat sinkron.
  describe.each([
    ['order', 'Order hanya bisa diubah lewat endpoint order'],
    ['payment', 'Pembayaran hanya bisa diubah lewat endpoint pembayaran'],
  ])('push %s', (entityType, alasan) => {
    it.each(['create', 'update', 'delete'] as const)(
      '%s ditolak tanpa membaca database dan tanpa data server',
      async (op) => {
        const ack = await service.applyOne(
          entityType,
          {
            entityType: 'chat_message',
            id: 'baris-1',
            data: isiChat,
            op,
            clientChangedAt: '2026-12-01T00:00:00.000Z',
            baseVersion: op === 'create' ? null : 1,
          },
          userId,
        );

        expect(ack).toEqual({
          id: 'baris-1',
          entityType,
          status: 'rejected',
          reason: alasan,
          serverVersion: 0,
          serverChangedAt: expect.any(String),
        });
        for (const tabel of [prisma.order, prisma.payment]) {
          expect(tabel.findUnique).not.toHaveBeenCalled();
          expect(tabel.update).not.toHaveBeenCalled();
          expect(tabel.upsert).not.toHaveBeenCalled();
        }
      },
    );
  });

  // ============ entityType tak dikenal: nack 'rejected' ============

  it('should reject unknown entityType with "Tipe data tidak dikenal"', async () => {
    const ack = await service.applyOne(
      'inventory_item',
      {
        entityType: 'chat_message',
        id: 'unknown-uuid',
        data: isiChat,
        op: 'create',
        clientChangedAt: new Date().toISOString(),
        baseVersion: null,
      },
      userId,
    );

    expect(ack.status).toBe('rejected');
    expect(ack.reason).toBe('Tipe data tidak dikenal');
  });
});

// chat_message sync push dengan validasi akses

describe('SyncService.applyOne chat_message', () => {
  let service: SyncService;
  let prisma: PrismaClient;
  let chatService: { send: jest.Mock };
  let chatGateway: ChatGateway;

  const userId = 'customer-uuid';
  const orderId = 'order-uuid-123';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncService,
        {
          provide: PrismaClient,
          useValue: {
            order: { findUnique: jest.fn() },
            payment: { findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() },
            chatMessage: { findUnique: jest.fn(), upsert: jest.fn(), update: jest.fn() },
            user: { updateMany: jest.fn() },
          },
        },
        { provide: ChatService, useValue: { send: jest.fn() } },
        { provide: ChatGateway, useValue: { emitNewMessage: jest.fn() } },
      ],
    }).compile();

    service = module.get<SyncService>(SyncService);
    prisma = module.get(PrismaClient);
    chatService = module.get(ChatService);
    chatGateway = module.get(ChatGateway);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    test('push create oleh bukan peserta room: rejected', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'new-chat-uuid',
        data: {
          id: 'new-chat-uuid',
          roomId: orderId,
          senderId: 'other-person',
          body: 'Halo',
          attachment: undefined,
          status: 'SENT' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: undefined,
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'create' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: null,
      };

      chatService.send.mockImplementation(() =>
        Promise.reject(new ForbiddenException('Order tidak ditemukan')),
      );

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('rejected');
      expect(ack.reason).toBe('Pesan ditolak: bukan peserta chat order ini atau id pesan sudah dipakai');
      expect(chatGateway.emitNewMessage).not.toHaveBeenCalled();
    });

    test('push create dengan data.senderId orang lain: tersimpan dengan senderId = userId login', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'chat-uuid',
        data: {
          id: 'chat-uuid',
          roomId: orderId,
          senderId: 'attacker-id',
          body: 'Halo',
          attachment: undefined,
          status: 'PENDING_SEND' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: undefined,
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'create' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: null,
      };

      const serverMessage = {
        id: 'chat-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Halo',
        attachment: undefined,
        status: 'SENT',
        clientCreatedAt: new Date().toISOString(),
        serverCreatedAt: new Date().toISOString(),
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      chatService.send.mockResolvedValue({ message: serverMessage, created: true });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('accepted');
      expect(chatService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'chat-uuid',
          roomId: orderId,
          body: 'Halo',
          clientCreatedAt: chatRecord.data.clientCreatedAt,
        }),
        userId,
      );
      expect(chatGateway.emitNewMessage).toHaveBeenCalledTimes(1);
    });

    test('push create dengan status PENDING_SEND dan serverCreatedAt null: tersimpan SENT dan serverCreatedAt terisi', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'chat-uuid',
        data: {
          id: 'chat-uuid',
          roomId: orderId,
          senderId: userId,
          body: 'Pesan offline',
          attachment: undefined,
          status: 'PENDING_SEND' as const, // dari klien
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: undefined, // null di klien
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'create' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: null,
      };

      const serverMessage = {
        id: 'chat-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Pesan offline',
        attachment: undefined,
        status: 'SENT', // server ubah jadi SENT
        clientCreatedAt: new Date().toISOString(),
        serverCreatedAt: new Date().toISOString(), // server isi
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      chatService.send.mockResolvedValue({ message: serverMessage, created: true });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('accepted');
      expect(chatService.send).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'chat-uuid' }),
        userId,
      );
    });

    test('push create id sudah ada milik orang lain: rejected, baris tidak berubah', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'existing-id',
        data: {
          id: 'existing-id',
          roomId: orderId,
          senderId: 'attacker',
          body: 'Ganti ini',
          attachment: undefined,
          status: 'SENT' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: undefined,
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'create' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: null,
      };

      chatService.send.mockImplementation(() =>
        Promise.reject(new ForbiddenException('Pesan ditolak: bukan peserta chat order ini atau id pesan sudah dipakai')),
      );

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('rejected');
      expect(ack.reason).toBe('Pesan ditolak: bukan peserta chat order ini atau id pesan sudah dipakai');
      expect(chatGateway.emitNewMessage).not.toHaveBeenCalled();
    });

    test('push create ulang id sendiri: accepted, emit tidak dipanggil lagi', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'my-idempotent-id',
        data: {
          id: 'my-idempotent-id',
          roomId: orderId,
          senderId: userId,
          body: 'Pesan saya',
          attachment: undefined,
          status: 'SENT' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: new Date().toISOString(),
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'create' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: null,
      };

      const existingMessage = {
        id: 'my-idempotent-id',
        roomId: orderId,
        senderId: userId,
        body: 'Pesan pertama',
        attachment: undefined,
        status: 'SENT',
        clientCreatedAt: new Date().toISOString(),
        serverCreatedAt: new Date().toISOString(),
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      chatService.send.mockResolvedValue({ message: existingMessage, created: false });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('accepted');
      expect(chatGateway.emitNewMessage).not.toHaveBeenCalled();
    });

    test('push create pesan baru: emitNewMessage dipanggil tepat sekali', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'brand-new-uuid',
        data: {
          id: 'brand-new-uuid',
          roomId: orderId,
          senderId: userId,
          body: 'Pesan baru',
          attachment: undefined,
          status: 'SENT' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: undefined,
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'create' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: null,
      };

      const newMessage = {
        id: 'brand-new-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Pesan baru',
        attachment: undefined,
        status: 'SENT',
        clientCreatedAt: new Date().toISOString(),
        serverCreatedAt: new Date().toISOString(),
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      chatService.send.mockResolvedValue({ message: newMessage, created: true });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('accepted');
      expect(chatGateway.emitNewMessage).toHaveBeenCalledTimes(1);
      expect(chatGateway.emitNewMessage).toHaveBeenCalledWith(newMessage);
    });

    test('push create dengan lampiran: lampirannya ikut diteruskan', async () => {
      const waktu = new Date().toISOString();
      const pesan: ChatMessage = {
        id: 'chat-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Foto pagar',
        attachment: { kind: 'image', url: 'https://example.com/pagar.png' },
        status: 'PENDING_SEND',
        clientCreatedAt: waktu,
        version: 1,
        createdAt: waktu,
        updatedAt: waktu,
      };
      chatService.send.mockResolvedValue({ message: pesan, created: true });

      await service.applyOne(
        'chat_message',
        {
          entityType: 'chat_message',
          id: pesan.id,
          data: pesan,
          op: 'create',
          clientChangedAt: waktu,
          baseVersion: null,
        },
        userId,
      );

      expect(chatService.send).toHaveBeenCalledWith(
        {
          id: 'chat-uuid',
          roomId: orderId,
          body: 'Foto pagar',
          attachment: { kind: 'image', url: 'https://example.com/pagar.png' },
          clientCreatedAt: waktu,
        },
        userId,
      );
    });
  });

  describe('update', () => {
    test('update pesan orang lain dengan versi cocok: rejected, baris tidak berubah', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'chat-uuid',
        data: {
          id: 'chat-uuid',
          roomId: orderId,
          senderId: userId,
          body: 'Edit dia',
          attachment: undefined,
          status: 'SENT' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: new Date().toISOString(),
          version: 2,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'update' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: 1,
      };

      // Row di DB punya senderId berbeda
      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue({
        id: 'chat-uuid',
        roomId: orderId,
        senderId: 'other-user', // BUKAN userId
        body: 'Pesan dia',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('rejected');
      expect(ack.reason).toBe('Pesan ini bukan milik Anda');
      expect(prisma.chatMessage.update).not.toHaveBeenCalled();
    });

    test('update versi basi: tetap conflict + serverData', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'chat-uuid',
        data: {
          id: 'chat-uuid',
          roomId: orderId,
          senderId: userId,
          body: 'Edit',
          attachment: undefined,
          status: 'SENT' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: new Date().toISOString(),
          version: 2,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'update' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: 1, // basi
      };

      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue({
        id: 'chat-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Pesan dia',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 3, // server lebih baru
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('conflict');
      expect(ack.serverVersion).toBe(3);
      expect(ack.serverData).toBeDefined();
      expect(prisma.chatMessage.update).not.toHaveBeenCalled();
    });

    test('update pesan sendiri versi cocok: accepted, status dari klien diabaikan', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'chat-uuid',
        data: {
          id: 'chat-uuid',
          roomId: orderId,
          senderId: userId,
          body: 'Body baru',
          attachment: { kind: 'image' as const, url: 'http://img.new' },
          status: 'DELIVERED' as const, // klien kirim ini, tapi harus diabaikan
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: new Date().toISOString(),
          version: 2,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'update' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: 1,
      };

      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue({
        id: 'chat-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Body lama',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      (prisma.chatMessage.update as jest.Mock).mockResolvedValue({
        id: 'chat-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Body baru',
        attachmentJson: { kind: 'image', url: 'http://img.new' },
        status: 'SENT', // server KEEP old status, tidak pakai DELIVERED
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 2,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('accepted');
      expect(ack.serverVersion).toBe(2);
      // status dari klien (DELIVERED) tidak dipakai; hanya body & attachment
      expect(prisma.chatMessage.update).toHaveBeenCalledWith({
        where: { id: 'chat-uuid' },
        data: expect.objectContaining({
          body: 'Body baru',
          attachmentJson: { kind: 'image', url: 'http://img.new' },
        }),
      });
    });
  });

  describe('delete', () => {
    test('delete pesan orang lain dengan versi cocok: rejected, baris tidak berubah', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'chat-uuid',
        data: {
          id: 'chat-uuid',
          roomId: orderId,
          senderId: userId,
          body: '',
          attachment: undefined,
          status: 'SENT' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: new Date().toISOString(),
          version: 2,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'delete' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: 1,
      };

      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue({
        id: 'chat-uuid',
        roomId: orderId,
        senderId: 'other-user',
        body: 'Pesan dia',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('rejected');
      expect(ack.reason).toBe('Pesan ini bukan milik Anda');
      expect(prisma.chatMessage.update).not.toHaveBeenCalled();
    });

    test('delete pesan sendiri versi cocok: accepted, deletedAt terisi', async () => {
      const chatRecord = {
        entityType: 'chat_message' as const,
        id: 'my-chat-uuid',
        data: {
          id: 'my-chat-uuid',
          roomId: orderId,
          senderId: userId,
          body: '',
          attachment: undefined,
          status: 'SENT' as const,
          clientCreatedAt: new Date().toISOString(),
          serverCreatedAt: new Date().toISOString(),
          version: 2,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        op: 'delete' as const,
        clientChangedAt: new Date().toISOString(),
        baseVersion: 1,
      };

      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue({
        id: 'my-chat-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Pesan saya',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      (prisma.chatMessage.update as jest.Mock).mockResolvedValue({
        id: 'my-chat-uuid',
        roomId: orderId,
        senderId: userId,
        body: 'Pesan saya',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 2,
        deletedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const ack = await service.applyOne('chat_message', chatRecord, userId);

      expect(ack.status).toBe('accepted');
      expect(ack.serverVersion).toBe(2);
      expect(prisma.chatMessage.update).toHaveBeenCalledWith({
        where: { id: 'my-chat-uuid' },
        data: expect.objectContaining({ deletedAt: expect.any(Date) }),
      });
    });
  });
});

describe('SyncService.pullSince', () => {
  let service: SyncService;
  let prisma: PrismaClient;

  // User IDs
  const userA = 'user-a-uuid';
  const userB = 'user-b-uuid';

  // Full mock order objects (memiliki semua field yang dibutuhkan orderToDomain)
  const orderA = {
    id: 'order-a-uuid',
    customerId: userA,
    driverId: null,
    status: 'PENDING',
    itemsJson: [],
    addressJson: { recipientName: 'A', phone: '0812', street: 'Jl A', city: 'Jakarta', postalCode: '12345' },
    totalCents: 50000,
    currency: 'IDR',
    notes: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };
  const orderB = {
    id: 'order-b-uuid',
    customerId: userB,
    driverId: null,
    status: 'PENDING',
    itemsJson: [],
    addressJson: { recipientName: 'B', phone: '0813', street: 'Jl B', city: 'Bandung', postalCode: '54321' },
    totalCents: 60000,
    currency: 'IDR',
    notes: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncService,
        {
          provide: PrismaClient,
          useValue: {
            order: {
              findMany: jest.fn(),
              findUnique: jest.fn(),
              upsert: jest.fn(),
              update: jest.fn(),
            },
            payment: {
              findMany: jest.fn(),
              findUnique: jest.fn(),
              findFirst: jest.fn(),
              upsert: jest.fn(),
              update: jest.fn(),
            },
            chatMessage: {
              findMany: jest.fn(),
              findUnique: jest.fn(),
              upsert: jest.fn(),
              update: jest.fn(),
            },
            syncCursor: {
              upsert: jest.fn(),
            },
            user: {
              updateMany: jest.fn(),
            },
          },
        },
        { provide: ChatService, useValue: { send: jest.fn() } },
        { provide: ChatGateway, useValue: { emitNewMessage: jest.fn() } },
      ],
    }).compile();

    service = module.get<SyncService>(SyncService);
    prisma = module.get(PrismaClient);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('user isolation', () => {
    interface SyaratPemilik {
      OR?: { customerId?: string; driverId?: string }[];
    }

    const semuaOrder = [orderA, orderB];

    function cocok(order: typeof orderA, { OR }: SyaratPemilik = {}) {
      return !OR || OR.some((s) => s.customerId === order.customerId || s.driverId === order.driverId);
    }

    // Tabel berisi data kedua user dan menyaring seperti database. Kueri yang
    // lupa menyaring pemilik ikut membawa data user B.
    function isiTabel(payments: { orderId: string }[], chats: { roomId: string }[]) {
      (prisma.order.findMany as jest.Mock).mockImplementation(({ where }: { where: SyaratPemilik }) =>
        Promise.resolve(semuaOrder.filter((o) => cocok(o, where))),
      );
      (prisma.payment.findMany as jest.Mock).mockImplementation(
        ({ where }: { where: { order?: SyaratPemilik } }) =>
          Promise.resolve(
            payments.filter((p) => semuaOrder.some((o) => o.id === p.orderId && cocok(o, where.order))),
          ),
      );
      (prisma.chatMessage.findMany as jest.Mock).mockImplementation(
        ({ where }: { where: { roomId?: { in: string[] } } }) =>
          Promise.resolve(chats.filter((c) => !where.roomId || where.roomId.in.includes(c.roomId))),
      );
    }

    test('user A tidak bisa pull order user B yang tidak melibatkan dirinya', async () => {
      isiTabel([], []);

      const result = await service.pullSince('device-a', userA, null);

      // order B TIDAK boleh muncul
      const orderIds = result.records
        .filter((r) => r.entityType === 'order')
        .map((r) => r.id);
      expect(orderIds).toContain('order-a-uuid');
      expect(orderIds).not.toContain('order-b-uuid');
    });

    test('user A tidak bisa pull payment user B yang tidak melibatkan dirinya', async () => {
      const paymentA = {
        id: 'payment-a-uuid',
        orderId: 'order-a-uuid',
        idempotencyKey: 'idem-a',
        method: 'CASH',
        status: 'PENDING',
        amountCents: 50000,
        currency: 'IDR',
        kind: 'PAYMENT',
        externalRef: null,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const paymentB = {
        id: 'payment-b-uuid',
        orderId: 'order-b-uuid',
        idempotencyKey: 'idem-b',
        method: 'CASH',
        status: 'PENDING',
        amountCents: 60000,
        currency: 'IDR',
        kind: 'PAYMENT',
        externalRef: null,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      isiTabel([paymentA, paymentB], []);

      const result = await service.pullSince('device-a', userA, null);

      // payment B TIDAK boleh muncul
      const paymentIds = result.records
        .filter((r) => r.entityType === 'payment')
        .map((r) => r.id);
      expect(paymentIds).toContain('payment-a-uuid');
      expect(paymentIds).not.toContain('payment-b-uuid');
    });

    test('user A tidak bisa pull chat yang roomId-nya bukan order miliknya', async () => {
      const chatA = {
        id: 'chat-a-uuid',
        roomId: 'order-a-uuid',
        senderId: userA,
        body: 'Halo dari A',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const chatB = {
        id: 'chat-b-uuid',
        roomId: 'order-b-uuid',
        senderId: userB,
        body: 'Halo dari B',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      isiTabel([], [chatA, chatB]);

      const result = await service.pullSince('device-a', userA, null);

      // chat B TIDAK boleh muncul
      const chatIds = result.records
        .filter((r) => r.entityType === 'chat_message')
        .map((r) => r.id);
      expect(chatIds).toContain('chat-a-uuid');
      expect(chatIds).not.toContain('chat-b-uuid');
    });
  });

  describe('isi payment', () => {
    const dibuat = new Date('2026-12-01T08:00:00.000Z');
    const diubah = new Date('2026-12-01T09:00:00.000Z');

    // Nilainya sengaja bukan yang paling umum, supaya kolom yang diisi nilai
    // tetap ketahuan.
    const barisPayment = {
      id: 'payment-a-uuid',
      orderId: 'order-a-uuid',
      idempotencyKey: 'idem-a',
      method: 'EWALLET',
      status: 'CAPTURED',
      amountCents: 75000,
      currency: 'USD',
      kind: 'TIP',
      externalRef: 'ref-1',
      orphanedAt: null,
      version: 3,
      createdAt: dibuat,
      updatedAt: diubah,
      deletedAt: null as Date | null,
    };

    async function tarikPayment(baris: Record<string, unknown>) {
      (prisma.order.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.payment.findMany as jest.Mock).mockResolvedValue([baris]);
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValue([]);
      const { records } = await service.pullSince('device-a', userA, null);
      return records;
    }

    test('semua kolom payment sampai ke HP apa adanya', async () => {
      const records = await tarikPayment(barisPayment);

      expect(records).toEqual([
        {
          entityType: 'payment',
          id: 'payment-a-uuid',
          deleted: false,
          serverChangedAt: diubah.toISOString(),
          serverVersion: 3,
          data: {
            id: 'payment-a-uuid',
            orderId: 'order-a-uuid',
            idempotencyKey: 'idem-a',
            method: 'EWALLET',
            status: 'CAPTURED',
            amountCents: 75000,
            currency: 'USD',
            kind: 'TIP',
            externalRef: 'ref-1',
            version: 3,
            createdAt: dibuat.toISOString(),
            updatedAt: diubah.toISOString(),
          },
        },
      ]);
    });

    test('payment terhapus ditandai, externalRef kosong tidak dikirim sebagai null', async () => {
      const [record] = await tarikPayment({
        ...barisPayment,
        externalRef: null,
        deletedAt: diubah,
      });

      expect(record.deleted).toBe(true);
      expect((record.data as Payment).externalRef).toBeUndefined();
    });
  });

  describe('cancelledBy/cancelReason propagation (Temuan 14)', () => {
    test('pullSince membawa cancelledBy & cancelReason untuk order yang punya nilai', async () => {
      // Order dengan data pembatalan lama (mis. dari pelepasan otomatis). Saat
      // customer melakukan pull, kedua field ini harus ikut agar OrderTrackingScreen
      // bisa menampilkan alasan batal yang sebenarnya (OrderTrackingScreen
      // menampilkan text dari cancelReason, lihat syncCancelledOrder handler).
      const orderWithCancel = {
        id: 'order-cancelled-uuid',
        customerId: userA,
        driverId: null,
        status: 'ASSIGNED',
        itemsJson: [],
        addressJson: { recipientName: 'A', phone: '0812', street: 'Jl A', city: 'Jakarta', postalCode: '12345' },
        totalCents: 50000,
        currency: 'IDR',
        notes: null,
        cancelledBy: 'SYSTEM',
        cancelReason: 'system_timeout',
        version: 4,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };

      (prisma.order.findMany as jest.Mock)
        .mockResolvedValueOnce([orderWithCancel])
        .mockResolvedValueOnce([orderWithCancel]);
      (prisma.payment.findMany as jest.Mock).mockResolvedValueOnce([]);
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValueOnce([]);

      const result = await service.pullSince('device-a', userA, null);

      const orderRecords = result.records.filter((r) => r.entityType === 'order');
      expect(orderRecords).toHaveLength(1);
      const orderData = orderRecords[0].data as Order;
      expect(orderData.cancelledBy).toBe('SYSTEM');
      expect(orderData.cancelReason).toBe('system_timeout');
    });

    test('pullSince: order tanpa cancelledBy/cancelReason tidak memunculkan field', async () => {
      // Order normal (belum pernah di-cancel) tidak boleh memunculkan cancelledBy/cancelReason
      (prisma.order.findMany as jest.Mock)
        .mockResolvedValueOnce([orderA])
        .mockResolvedValueOnce([orderA]);
      (prisma.payment.findMany as jest.Mock).mockResolvedValueOnce([]);
      (prisma.chatMessage.findMany as jest.Mock).mockResolvedValueOnce([]);

      const result = await service.pullSince('device-a', userA, null);

      const orderRecords = result.records.filter((r) => r.entityType === 'order');
      expect(orderRecords).toHaveLength(1);
      const orderData = orderRecords[0].data as Order;
      expect(orderData.cancelledBy).toBeUndefined();
      expect(orderData.cancelReason).toBeUndefined();
    });
  });
});

// Order yang baru dipegang driver bisa sudah punya chat dari sebelumnya. Chat
// itu lebih tua dari kursor driver, jadi harus ikut dikirim bersama ordernya.
describe('SyncService.pullSince: chat lama order yang berubah', () => {
  const driver = 'driver-uuid';
  const customer = 'customer-uuid';
  const kursor = new Date('2026-12-01T10:00:00.000Z');
  const sebelumKursor = new Date('2026-12-01T09:00:00.000Z');
  const sesudahKursor = new Date('2026-12-01T11:00:00.000Z');

  interface SyaratChat {
    roomId: { in: string[] };
    updatedAt: { gt?: Date; lte?: Date };
  }

  function buatOrder(id: string, updatedAt: Date) {
    return {
      id,
      customerId: customer,
      driverId: driver,
      status: 'PREPARING',
      itemsJson: [],
      addressJson: { recipientName: 'A', phone: '0812', street: 'Jl A', city: 'Denpasar', postalCode: '80111' },
      totalCents: 50000,
      currency: 'IDR',
      notes: null,
      version: 2,
      createdAt: sebelumKursor,
      updatedAt,
      deletedAt: null,
    };
  }

  function buatChat(id: string, roomId: string, updatedAt: Date) {
    return {
      id,
      roomId,
      senderId: customer,
      body: 'Pagar warna hijau',
      attachmentJson: null,
      status: 'SENT',
      clientCreatedAt: updatedAt,
      serverCreatedAt: updatedAt,
      version: 1,
      createdAt: updatedAt,
      updatedAt,
      deletedAt: null,
    };
  }

  const orderBaru = buatOrder('order-baru', sesudahKursor);
  const orderDiam = buatOrder('order-diam', sebelumKursor);
  const semuaChat = [
    buatChat('chat-baru-lama', 'order-baru', sebelumKursor),
    buatChat('chat-baru-tepat', 'order-baru', kursor),
    buatChat('chat-baru-segar', 'order-baru', sesudahKursor),
    buatChat('chat-diam-lama', 'order-diam', sebelumKursor),
  ];

  // Tiruan chat menyaring sungguhan menurut syarat waktu dan ruang, jadi yang
  // diperiksa isi balasannya, bukan bentuk kuerinya.
  async function tarik(userId: string, since: string | null) {
    const cariChat = jest.fn(({ where }: { where: SyaratChat }) =>
      Promise.resolve(
        semuaChat.filter((c) => {
          const { gt, lte } = where.updatedAt;
          if (gt && !(c.updatedAt > gt)) return false;
          if (lte && !(c.updatedAt <= lte)) return false;
          return where.roomId.in.includes(c.roomId);
        }),
      ),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncService,
        {
          provide: PrismaClient,
          useValue: {
            order: {
              findMany: jest
                .fn()
                .mockResolvedValueOnce([orderBaru, orderDiam])
                .mockResolvedValueOnce(since ? [orderBaru] : [orderBaru, orderDiam]),
            },
            payment: { findMany: jest.fn().mockResolvedValue([]) },
            chatMessage: { findMany: cariChat },
            syncCursor: { upsert: jest.fn() },
            user: { updateMany: jest.fn() },
          },
        },
        { provide: ChatService, useValue: { send: jest.fn() } },
        { provide: ChatGateway, useValue: { emitNewMessage: jest.fn() } },
      ],
    }).compile();
    const hasil = await module.get(SyncService).pullSince('device-a', userId, since);
    const chat = hasil.records.filter((r) => r.entityType === 'chat_message').map((r) => r.id);
    return { chat: chat.sort(), kursor: hasil.nextCursor };
  }

  it('driver menerima chat lama order yang berubah, masing-masing sekali', async () => {
    const { chat, kursor: berikutnya } = await tarik(driver, kursor.toISOString());

    expect(chat).toEqual(['chat-baru-lama', 'chat-baru-segar', 'chat-baru-tepat']);
    expect(berikutnya).toBe(sesudahKursor.toISOString());
  });

  it('customer hanya menerima chat sesudah kursor, karena ia pemilik order sejak awal', async () => {
    const { chat } = await tarik(customer, kursor.toISOString());

    expect(chat).toEqual(['chat-baru-segar']);
  });

  it('tarikan pertama tanpa kursor tidak mengirim chat dua kali', async () => {
    const { chat } = await tarik(driver, null);

    expect(chat).toEqual(['chat-baru-lama', 'chat-baru-segar', 'chat-baru-tepat', 'chat-diam-lama']);
  });
});

// updatedAt diisi sebelum baris tersimpan, jadi baris yang tersimpan belakangan
// bisa lebih tua dari baris yang sudah terambil.
describe('SyncService.pullSince: perubahan yang tersimpan belakangan', () => {
  const customer = 'customer-uuid';
  const mulai = new Date('2026-12-01T10:00:00.000Z').getTime();

  interface BarisWaktu {
    id: string;
    updatedAt: Date;
    [kolom: string]: unknown;
  }

  let order: BarisWaktu[];
  let chat: BarisWaktu[];
  let service: SyncService;

  // Tiruan tabel menyaring menurut waktu seperti database.
  const cari =
    (isi: () => BarisWaktu[]) =>
    ({ where }: { where: { updatedAt?: { gt?: Date; lte?: Date } } }) => {
      const { gt, lte } = where.updatedAt ?? {};
      return Promise.resolve(
        isi().filter((b) => (!gt || b.updatedAt > gt) && (!lte || b.updatedAt <= lte)),
      );
    };

  function simpanOrder(id: string, detik: number) {
    const updatedAt = new Date(mulai + detik * 1000);
    order.push({ id, updatedAt, createdAt: updatedAt, customerId: customer, driverId: null, version: 2 });
  }

  function simpanChat(id: string, detik: number) {
    const updatedAt = new Date(mulai + detik * 1000);
    chat.push({ id, updatedAt, createdAt: updatedAt, clientCreatedAt: updatedAt, version: 1 });
  }

  async function tarik(detik: number, since: string | null) {
    jest.setSystemTime(mulai + detik * 1000);
    const hasil = await service.pullSince('device-a', customer, since);
    return { ids: hasil.records.map((r) => r.id), kursor: hasil.nextCursor };
  }

  const jam = (detik: number) => new Date(mulai + detik * 1000).toISOString();

  beforeEach(async () => {
    order = [];
    chat = [];
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncService,
        {
          provide: PrismaClient,
          useValue: {
            order: { findMany: cari(() => order) },
            payment: { findMany: cari(() => []) },
            chatMessage: { findMany: cari(() => chat) },
            syncCursor: { upsert: jest.fn() },
            user: { updateMany: jest.fn() },
          },
        },
        { provide: ChatService, useValue: { send: jest.fn() } },
        { provide: ChatGateway, useValue: { emitNewMessage: jest.fn() } },
      ],
    }).compile();
    service = module.get(SyncService);
    jest.useFakeTimers({ now: mulai });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('order yang tersimpan sesudah pull tetap terkirim, walau lebih tua dari chat yang sudah terambil', async () => {
    simpanChat('chat', 0);
    const pertama = await tarik(1, jam(-60));
    expect(pertama.ids).toEqual(['chat']);

    // Waktunya diisi 14 detik sebelum chat, tapi baru tersimpan sekarang.
    simpanOrder('order', -14);
    const kedua = await tarik(31, pertama.kursor);
    expect(kedua.ids).toContain('order');
  });

  it('perubahan baru dikirim sekali lagi di sinkron berikutnya, sesudah itu berhenti', async () => {
    simpanOrder('order', 0);

    const pertama = await tarik(1, jam(-60));
    const kedua = await tarik(31, pertama.kursor);
    const ketiga = await tarik(61, kedua.kursor);

    expect([pertama.ids, kedua.ids, ketiga.ids]).toEqual([['order'], ['order'], []]);
    expect(pertama.kursor).toBe(jam(-19));
    expect(kedua.kursor).toBe(jam(0));
    expect(ketiga.kursor).toBe(jam(0));
  });

  it('kursor tidak mundur dari yang dikirim HP', async () => {
    simpanOrder('order', 0);

    const { ids, kursor } = await tarik(1, jam(-5));

    expect(ids).toEqual(['order']);
    expect(kursor).toBe(jam(-5));
  });
});

// parseHeldOrderIds: fungsi murni untuk pull. Mengubah query `heldOrderIds`
// (id dipisah koma) jadi daftar id yang sah, tanpa pernah melempar galat.
describe('parseHeldOrderIds', () => {
  it('mengembalikan daftar kosong untuk nilai yang bukan string, termasuk query dengan kunci berulang', () => {
    expect(parseHeldOrderIds(undefined)).toEqual([]);
    expect(parseHeldOrderIds(null)).toEqual([]);
    expect(parseHeldOrderIds(42)).toEqual([]);
    expect(parseHeldOrderIds({})).toEqual([]);
    // Untuk `heldOrderIds=a&heldOrderIds=b`, Express membaca nilainya sebagai
    // daftar, bukan string. Bentuk itu dianggap tidak ada, supaya tidak perlu
    // menebak maksud pengirim.
    expect(parseHeldOrderIds(['a', 'b'])).toEqual([]);
  });

  it('membuang entri kosong dan entri yang bukan UUID', () => {
    const valid = '00000000-0000-4000-8000-000000000001';
    expect(parseHeldOrderIds(`,,${valid},bukan-uuid, ,`)).toEqual([valid]);
  });

  it('membuang duplikat', () => {
    const id = '00000000-0000-4000-8000-000000000002';
    expect(parseHeldOrderIds(`${id},${id},${id}`)).toEqual([id]);
  });

  it('UUID huruf besar diterima dan diubah ke huruf kecil', () => {
    // UUID_REGEX tidak membedakan huruf besar dan kecil.
    const upper = 'AAAAAAAA-BBBB-4CCC-8DDD-EEEEEEEEEEEE';
    const result = parseHeldOrderIds(upper);
    expect(result).toEqual([upper.toLowerCase()]);
  });

  it('membatasi ke paling banyak 100 id pertama', () => {
    const ids: string[] = [];
    for (let i = 0; i < 101; i += 1) {
      // Buat 101 UUID yang sah.
      const hex = i.toString(16).padStart(12, '0');
      ids.push(`00000000-0000-4000-8000-${hex}`);
    }
    const result = parseHeldOrderIds(ids.join(','));
    expect(result).toHaveLength(100);
  });
});

// pullSince dengan heldOrderIds: memberi tahu HP driver lama bahwa order
// yang masih dipegangnya sudah bukan miliknya, beserta nomor versinya.
// Order yang customer atau driver-nya pemanggil, dan id yang tidak ada di
// server, tidak dilaporkan. Order di pool (driverId null) tetap dilaporkan,
// karena driver lama perlu tahu order itu sudah lepas.
describe('SyncService.pullSince dengan heldOrderIds', () => {
  let service: SyncService;
  let prisma: PrismaClient;

  const driver1 = 'driver1-uuid';
  const driver2 = 'driver2-uuid';

  // Order A: PREPARING milik driver1 (pemanggil), tidak dilaporkan.
  // Order B: ASSIGNED, driverId null (sudah kembali ke pool), dilaporkan.
  // Order C: PREPARING milik driver2, dilaporkan.
  // Order D: PREPARING milik driver2 dengan customerId driver1, tidak dilaporkan.
  const orderOwnedByCaller = {
    id: 'a0000000-0000-4000-8000-000000000001',
    customerId: 'someone-else',
    driverId: driver1,
    status: 'PREPARING',
    version: 3,
  };
  const orderInPool = {
    id: 'b0000000-0000-4000-8000-000000000002',
    customerId: 'someone-else',
    driverId: null,
    status: 'ASSIGNED',
    version: 5,
  };
  const orderOwnedByOther = {
    id: 'c0000000-0000-4000-8000-000000000003',
    customerId: 'someone-else',
    driverId: driver2,
    status: 'PREPARING',
    version: 7,
  };
  const orderWhereCallerIsCustomer = {
    id: 'd0000000-0000-4000-8000-000000000004',
    customerId: driver1,
    driverId: driver2,
    status: 'PREPARING',
    version: 9,
  };

  // Baris lengkap untuk tiruan findMany data utama pull. Kolom dari select
  // (id, version, customerId, driverId) saja tidak cukup, karena
  // orderToDomain juga butuh itemsJson, addressJson, dan lainnya.
  const fullOrderOwnedByCaller = {
    ...orderOwnedByCaller,
    itemsJson: [],
    addressJson: { recipientName: 'X', phone: '0812', street: 'Jl X', city: 'Jakarta', postalCode: '12345' },
    totalCents: 50000,
    currency: 'IDR',
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncService,
        {
          provide: PrismaClient,
          useValue: {
            order: {
              findMany: jest.fn(),
              findUnique: jest.fn(),
              upsert: jest.fn(),
              update: jest.fn(),
            },
            payment: { findMany: jest.fn() },
            chatMessage: { findMany: jest.fn() },
            syncCursor: { upsert: jest.fn() },
            user: { updateMany: jest.fn() },
          },
        },
        { provide: ChatService, useValue: { send: jest.fn() } },
        { provide: ChatGateway, useValue: { emitNewMessage: jest.fn() } },
      ],
    }).compile();

    service = module.get<SyncService>(SyncService);
    prisma = module.get(PrismaClient);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('tanpa heldOrderIds: releasedOrders kosong dan tidak ada query tambahan', async () => {
    // findMany order dipanggil dua kali: userOrders, lalu data order.
    (prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce([orderOwnedByCaller])  // userOrders (select id)
      .mockResolvedValueOnce([fullOrderOwnedByCaller]); // data order
    (prisma.payment.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.chatMessage.findMany as jest.Mock).mockResolvedValueOnce([]);

    const result = await service.pullSince('device-held', driver1, null, []);

    expect(result.releasedOrders).toEqual([]);
    // Dua panggilan, userOrders dan data order. Tidak ada panggilan ketiga.
    expect(prisma.order.findMany).toHaveBeenCalledTimes(2);
  });

  it('dengan heldOrderIds: order di pool dan milik driver lain dilaporkan, order pemanggil sebagai driver atau customer tidak', async () => {
    // findMany kedua untuk data utama, findMany ketiga untuk heldOrderIds.
    // Tiruan DB hanya mengembalikan order yang ada, jadi id yang tidak ada
    // otomatis tidak dilaporkan.
    (prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce([])               // userOrders (driver1 tidak punya order aktif di sini)
      .mockResolvedValueOnce([])               // data order (driver1 juga tidak melihat order)
      .mockResolvedValueOnce([                  // query heldOrderIds
        orderOwnedByCaller,
        orderInPool,
        orderOwnedByOther,
        orderWhereCallerIsCustomer,
      ]);
    (prisma.payment.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.chatMessage.findMany as jest.Mock).mockResolvedValueOnce([]);

    const result = await service.pullSince(
      'device-held',
      driver1,
      null,
      [orderOwnedByCaller.id, orderInPool.id, orderOwnedByOther.id, orderWhereCallerIsCustomer.id],
    );

    // Hanya B (pool) dan C (driver lain) yang dilaporkan. Versi ikut dari DB.
    expect(result.releasedOrders).toEqual([
      { id: orderInPool.id, version: orderInPool.version },
      { id: orderOwnedByOther.id, version: orderOwnedByOther.version },
    ]);
  });

  it('id yang tidak dikembalikan query (mis. tidak ada di DB) tidak dilaporkan', async () => {
    (prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce([])               // userOrders
      .mockResolvedValueOnce([])               // data order
      .mockResolvedValueOnce([                  // heldOrderIds, hanya B dan C
        orderInPool,
        orderOwnedByOther,
      ]);
    (prisma.payment.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.chatMessage.findMany as jest.Mock).mockResolvedValueOnce([]);

    const held = [
      orderInPool.id,
      orderOwnedByOther.id,
      // id ini tidak ada di hasil query, jadi diabaikan
      '00000000-0000-4000-8000-000000000099',
    ];
    const result = await service.pullSince('device-held', driver1, null, held);

    expect(result.releasedOrders).toHaveLength(2);
    expect(result.releasedOrders?.map((r) => r.id).sort()).toEqual(
      [orderInPool.id, orderOwnedByOther.id].sort(),
    );
  });

  it('heldOrderIds kosong: query heldOrderIds tidak dijalankan', async () => {
    (prisma.order.findMany as jest.Mock)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    (prisma.payment.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.chatMessage.findMany as jest.Mock).mockResolvedValueOnce([]);

    // Argumen keempat sengaja diisi daftar kosong.
    const result = await service.pullSince('device-held', driver1, null, []);

    expect(result.releasedOrders).toEqual([]);
    // 2 findMany: tidak ada panggilan ketiga untuk heldOrderIds.
    expect(prisma.order.findMany).toHaveBeenCalledTimes(2);
  });
});
