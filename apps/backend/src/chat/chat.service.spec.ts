/**
 * Unit tests untuk ChatService.send() dan listByRoom()
 */

import { Test, type TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

import { ChatService } from './chat.service';

describe('ChatService.send()', () => {
  let service: ChatService;
  let prisma: { order: { findUnique: jest.Mock }; chatMessage: { create: jest.Mock; findUnique: jest.Mock } };

  // Test data
  const orderId = 'order-uuid-123';
  const customerId = 'customer-uuid';
  const driverId = 'driver-uuid';
  const outsiderId = 'outsider-uuid';

  const chatInput = {
    roomId: orderId,
    body: 'Halo, pesanan sudah sampai',
    attachment: undefined,
  };

  beforeEach(async () => {
    const mockPrisma = {
      order: {
        findUnique: jest.fn(),
      },
      chatMessage: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        {
          provide: PrismaClient,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<ChatService>(ChatService);
    prisma = module.get(PrismaClient);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('authorization', () => {
    test('berhasil ketika user adalah customer dari order', async () => {
      const mockOrder = {
        id: orderId,
        customerId,
        driverId: null,
      };
      const mockCreated = {
        id: 'chat-new-uuid',
        roomId: orderId,
        senderId: customerId,
        body: chatInput.body,
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.create as jest.Mock).mockResolvedValue(mockCreated);

      const result = await service.send(chatInput, customerId);

      expect(result.created).toBe(true);
      expect(result.message.senderId).toBe(customerId);
      expect(result.message.roomId).toBe(orderId);
      expect(prisma.order.findUnique).toHaveBeenCalledWith({
        where: { id: orderId },
        select: { id: true, customerId: true, driverId: true },
      });
      expect(prisma.chatMessage.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ roomId: orderId, senderId: customerId }),
      });
    });

    test('berhasil ketika user adalah driver dari order', async () => {
      const mockOrder = {
        id: orderId,
        customerId,
        driverId,
      };
      const mockCreated = {
        id: 'chat-new-uuid',
        roomId: orderId,
        senderId: driverId,
        body: chatInput.body,
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.create as jest.Mock).mockResolvedValue(mockCreated);

      const result = await service.send(chatInput, driverId);

      expect(result.created).toBe(true);
      expect(result.message.senderId).toBe(driverId);
      expect(prisma.chatMessage.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ roomId: orderId, senderId: driverId }),
      });
    });

    test('gagal ketika user tidak terlibat di order (outsider)', async () => {
      const mockOrder = {
        id: orderId,
        customerId,
        driverId,
      };

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);

      await expect(service.send(chatInput, outsiderId)).rejects.toThrow(ForbiddenException);
      await expect(service.send(chatInput, outsiderId)).rejects.toThrow('Order ini bukan milik Anda');
      expect(prisma.chatMessage.create).not.toHaveBeenCalled();
    });

    test('gagal ketika order tidak ditemukan (roomId invalid)', async () => {
      (prisma.order.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.send(chatInput, customerId)).rejects.toThrow(ForbiddenException);
      await expect(service.send(chatInput, customerId)).rejects.toThrow('Order tidak ditemukan');
      expect(prisma.chatMessage.create).not.toHaveBeenCalled();
    });
  });

  describe('idempotency', () => {
    test('send dengan id sudah ada milik pengirim lain: Forbidden, baris tidak berubah', async () => {
      const mockOrder = {
        id: orderId,
        customerId,
        driverId,
      };
      const existingRow = {
        id: 'existing-id',
        roomId: orderId,
        senderId: driverId,
        body: 'Pesan driver',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue(existingRow);

      const input = { ...chatInput, id: 'existing-id', roomId: orderId };
      await expect(service.send(input, customerId)).rejects.toThrow(ForbiddenException);
      await expect(service.send(input, customerId)).rejects.toThrow('Pesan ini bukan milik Anda di room ini');
      expect(prisma.chatMessage.create).not.toHaveBeenCalled();
    });

    test('send ulang id sendiri di room sama: created false, tidak ada create kedua', async () => {
      const mockOrder = {
        id: orderId,
        customerId,
        driverId,
      };
      const existingRow = {
        id: 'my-idempotent-id',
        roomId: orderId,
        senderId: customerId,
        body: 'Pesan pertama',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue(existingRow);

      const input = { ...chatInput, id: 'my-idempotent-id', roomId: orderId };
      const result = await service.send(input, customerId);

      expect(result.created).toBe(false);
      expect(result.message.id).toBe('my-idempotent-id');
      expect(result.message.body).toBe('Pesan pertama');
      expect(prisma.chatMessage.create).not.toHaveBeenCalled();
    });

    test('send ulang id sendiri di room berbeda: Forbidden', async () => {
      // Dua-duanya order milik customer yang sama, jadi yang salah cuma ruangnya.
      const otherOrderId = 'order-uuid-456';
      const mockOrderOther = { id: otherOrderId, customerId, driverId };
      const existingRow = {
        id: 'my-id',
        roomId: orderId,
        senderId: customerId,
        body: 'Pesan di room A',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrderOther);
      (prisma.chatMessage.findUnique as jest.Mock).mockResolvedValue(existingRow);

      const input = { ...chatInput, id: 'my-id', roomId: otherOrderId };
      const kirim = service.send(input, customerId);
      await expect(kirim).rejects.toThrow(ForbiddenException);
      await expect(kirim).rejects.toThrow('Pesan ini bukan milik Anda di room ini');
      expect(prisma.chatMessage.create).not.toHaveBeenCalled();
    });

    test('create lempar P2002 untuk id yang sudah ada: kalau baris milik pengirim sama, created false', async () => {
      const mockOrder = { id: orderId, customerId, driverId };
      const existingRow = {
        id: 'race-id',
        roomId: orderId,
        senderId: customerId,
        body: 'Pesan pertama',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const p2002Error = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '5',
      });

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.create as jest.Mock).mockRejectedValue(p2002Error);
      // Belum ada waktu dicek, baru ada sesudah create gagal.
      (prisma.chatMessage.findUnique as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existingRow);

      const input = { ...chatInput, id: 'race-id', roomId: orderId };
      const result = await service.send(input, customerId);

      expect(prisma.chatMessage.create).toHaveBeenCalledTimes(1);
      expect(result.created).toBe(false);
      expect(result.message.id).toBe('race-id');
      expect(result.message.body).toBe('Pesan pertama');
    });

    test('create lempar P2002 untuk id yang sudah ada: kalau baris milik pengirim lain, Forbidden', async () => {
      const mockOrder = { id: orderId, customerId, driverId };
      const existingRow = {
        id: 'race-id',
        roomId: orderId,
        senderId: driverId,
        body: 'Pesan driver',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const p2002Error = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '5',
      });

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.create as jest.Mock).mockRejectedValue(p2002Error);
      // Belum ada waktu dicek, baru ada sesudah create gagal.
      (prisma.chatMessage.findUnique as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existingRow);

      const input = { ...chatInput, id: 'race-id', roomId: orderId };
      await expect(service.send(input, customerId)).rejects.toThrow(ForbiddenException);
      expect(prisma.chatMessage.create).toHaveBeenCalledTimes(1);
    });

    test('create lempar P2002 untuk id yang sudah ada: kalau baris sendiri tapi di room lain, Forbidden', async () => {
      const mockOrder = { id: orderId, customerId, driverId };
      const existingRow = {
        id: 'race-id',
        roomId: 'order-uuid-456',
        senderId: customerId,
        body: 'Pesan di room lain',
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const p2002Error = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '5',
      });

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.create as jest.Mock).mockRejectedValue(p2002Error);
      // Belum ada waktu dicek, baru ada sesudah create gagal.
      (prisma.chatMessage.findUnique as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existingRow);

      const kirim = service.send({ ...chatInput, id: 'race-id' }, customerId);
      await expect(kirim).rejects.toThrow(ForbiddenException);
      await expect(kirim).rejects.toThrow('Pesan ini bukan milik Anda di room ini');
      expect(prisma.chatMessage.create).toHaveBeenCalledTimes(1);
    });

    test('status SENT dan serverCreatedAt terisi', async () => {
      const mockOrder = { id: orderId, customerId, driverId };
      const mockCreated = {
        id: 'chat-new-uuid',
        roomId: orderId,
        senderId: customerId,
        body: chatInput.body,
        attachmentJson: null,
        status: 'SENT',
        clientCreatedAt: new Date(),
        serverCreatedAt: new Date(),
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.create as jest.Mock).mockResolvedValue(mockCreated);

      const result = await service.send(chatInput, customerId);

      expect(result.created).toBe(true);
      expect(result.message.status).toBe('SENT');
      expect(result.message.serverCreatedAt).toBeDefined();
      expect(prisma.chatMessage.create).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'SENT' }) }),
      );
    });

    test('isi, lampiran, dan waktu server disimpan, lampirannya ikut di balasan', async () => {
      const attachment = { kind: 'image', url: 'https://example.com/pagar.png' };
      const dikirim = new Date(Date.now() - 60000);
      (prisma.order.findUnique as jest.Mock).mockResolvedValue({ id: orderId, customerId, driverId });
      // Baris yang dikembalikan dibangun dari yang disimpan, seperti database.
      (prisma.chatMessage.create as jest.Mock).mockImplementation(
        ({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ ...data, version: 1, createdAt: new Date(), updatedAt: new Date() }),
      );

      const sebelum = Date.now();
      const result = await service.send(
        { ...chatInput, id: 'pesan-lampiran', attachment, clientCreatedAt: dikirim.toISOString() },
        customerId,
      );

      expect(prisma.chatMessage.create).toHaveBeenCalledWith({
        data: {
          id: 'pesan-lampiran',
          roomId: orderId,
          senderId: customerId,
          body: chatInput.body,
          attachmentJson: attachment,
          status: 'SENT',
          clientCreatedAt: dikirim,
          serverCreatedAt: expect.any(Date),
        },
      });
      expect(result.message.attachment).toEqual(attachment);
      // Waktu server bukan waktu kiriman HP.
      expect(Date.parse(result.message.serverCreatedAt ?? '')).toBeGreaterThanOrEqual(sebelum);
    });

    test('clientCreatedAt dari input dipakai bila valid; masa depan diganti waktu server', async () => {
      const mockOrder = { id: orderId, customerId, driverId };
      const now = new Date();
      const pastDate = new Date(now.getTime() - 60000);
      const futureDate = new Date(now.getTime() + 100000);

      (prisma.order.findUnique as jest.Mock).mockResolvedValue(mockOrder);
      (prisma.chatMessage.create as jest.Mock).mockImplementation(({ data }: { data: { clientCreatedAt: Date } }) =>
        Promise.resolve({
          id: 'new-id',
          roomId: orderId,
          senderId: customerId,
          body: chatInput.body,
          attachmentJson: null,
          status: 'SENT',
          clientCreatedAt: data.clientCreatedAt,
          serverCreatedAt: now,
          version: 1,
          createdAt: now,
          updatedAt: now,
        }),
      );

      const inputPast = { ...chatInput, clientCreatedAt: pastDate.toISOString() };
      const resultPast = await service.send(inputPast, customerId);
      expect(resultPast.created).toBe(true);
      expect(new Date(resultPast.message.clientCreatedAt).getTime()).toBeCloseTo(pastDate.getTime(), -3);

      const inputFuture = { ...chatInput, clientCreatedAt: futureDate.toISOString() };
      const resultFuture = await service.send(inputFuture, customerId);
      expect(resultFuture.created).toBe(true);
      expect(new Date(resultFuture.message.clientCreatedAt).getTime()).toBeLessThanOrEqual(Date.now());
    });
  });
});

describe('ChatService.listByRoom()', () => {
  const roomId = 'order-uuid-123';
  const jam = (menit: number) => new Date(Date.UTC(2026, 11, 1, 10, menit));

  function buatPesan(id: string, menit: number, ubahan: Record<string, unknown> = {}) {
    return {
      id,
      roomId,
      senderId: 'customer-uuid',
      body: `isi ${id}`,
      attachmentJson: null,
      status: 'SENT',
      clientCreatedAt: jam(menit),
      serverCreatedAt: jam(menit),
      version: 1,
      createdAt: jam(menit),
      updatedAt: jam(menit),
      deletedAt: null,
      ...ubahan,
    };
  }

  // Tabel tiruan menyaring dan mengurutkan seperti database, jadi yang
  // diperiksa isi balasannya, bukan bentuk kuerinya.
  async function daftar(tabel: Record<string, unknown>[]) {
    const findMany = jest.fn(
      ({ where, orderBy }: {
        where: Record<string, unknown>;
        orderBy?: { createdAt: 'asc' | 'desc' };
      }) => {
        const hasil = tabel.filter((baris) =>
          Object.entries(where).every(([kolom, nilai]) => baris[kolom] === nilai),
        );
        if (orderBy) {
          const arah = orderBy.createdAt === 'asc' ? 1 : -1;
          hasil.sort((a, b) => arah * (Number(a.createdAt) - Number(b.createdAt)));
        }
        return Promise.resolve(hasil);
      },
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatService,
        { provide: PrismaClient, useValue: { chatMessage: { findMany } } },
      ],
    }).compile();
    const pesan = await module.get(ChatService).listByRoom(roomId);
    return pesan.map((p) => p.id);
  }

  test('pesan yang sudah dihapus tidak ikut', async () => {
    expect(
      await daftar([buatPesan('ada', 1), buatPesan('terhapus', 2, { deletedAt: jam(3) })]),
    ).toEqual(['ada']);
  });

  test('pesan ruang lain tidak ikut', async () => {
    expect(
      await daftar([buatPesan('sini', 1), buatPesan('sana', 2, { roomId: 'order-uuid-456' })]),
    ).toEqual(['sini']);
  });

  test('urut dari yang paling lama', async () => {
    expect(
      await daftar([buatPesan('kedua', 2), buatPesan('ketiga', 3), buatPesan('pertama', 1)]),
    ).toEqual(['pertama', 'kedua', 'ketiga']);
  });
});
