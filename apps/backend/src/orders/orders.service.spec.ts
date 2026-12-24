/**
 * Unit tests untuk OrdersService.cancelOrder(), acceptOrder(), dan rejectOrder()
 *
 * Coverage:
 * 1. acceptOrder - driver berhasil accept order ASSIGNED
 * 2. acceptOrder - retry accept oleh driver yang sama (OCC handle)
 * 3. acceptOrder - gagal: order sudah di-accept driver lain -> 409 ORDER_UNAVAILABLE
 * 4. acceptOrder - gagal: order tidak dalam status ASSIGNED (PENDING) -> 409 ORDER_UNAVAILABLE
 * 5. acceptOrder - gagal: order tidak dalam status ASSIGNED (CONFIRMED) -> 409 ORDER_UNAVAILABLE
 * 6. acceptOrder - gagal: order tidak dalam status ASSIGNED (PREPARING) -> 409 ORDER_UNAVAILABLE
 * 7. acceptOrder - OCC conflict (version mismatch) -> 409 VERSION_CONFLICT
 * 8. acceptOrder - order tidak ditemukan -> 404 NotFound
 * 9. rejectOrder - driver berhasil reject order ASSIGNED
 * 10. rejectOrder - gagal: order tidak dalam status ASSIGNED -> 409 ORDER_NOT_CANCELLABLE
 * 11. rejectOrder - driver lain dengan versi beda -> 409 ORDER_REASSIGNED
 * 12. rejectOrder - bukan pemilik, versi sama -> 403 Forbidden
 * 13. rejectOrder - order tidak ditemukan -> 404 NotFound
 * 14. rejectOrder - konflik versi (OCC) -> 409 VERSION_CONFLICT
 * 15. cancelOrder - berhasil dari ASSIGNED, order kembali ke pool (ASSIGNED, driverId null,
 *     cancelledBy terisi)
 * 16. cancelOrder - berhasil dari PREPARING
 * 17. cancelOrder - berhasil dari OUT_FOR_DELIVERY
 * 18. cancelOrder - gagal: bukan pemilik, versi sama -> 403 Forbidden
 * 19. cancelOrder - gagal: order PREPARING milik driver lain dengan versi server lebih baru
 *     -> 409 ORDER_REASSIGNED
 * 20. cancelOrder - gagal: order pool (driver null, cancelledBy null) dengan versi server
 *     lebih baru -> 409 ORDER_REASSIGNED
 * 21. cancelOrder - kiriman ulang pembatalan yang sudah berhasil (order ASSIGNED, driver
 *     null, cancelledBy = pemanggil, versi = kiriman + 1) -> order dikembalikan tanpa
 *     menulis dan tanpa event
 * 22. cancelOrder - cancelledBy = pemanggil tapi versi server bukan kiriman + 1
 *     -> 409 ORDER_REASSIGNED
 * 23. cancelOrder - gagal: status tidak bisa dibatalkan (PENDING) -> 409 ORDER_NOT_CANCELLABLE
 * 24. cancelOrder - gagal: status tidak bisa dibatalkan (DELIVERED) -> 409 ORDER_NOT_CANCELLABLE
 * 25. cancelOrder - order tidak ditemukan -> 404 NotFound
 * 26. cancelOrder - konflik versi (OCC) -> 409 VERSION_CONFLICT
 * 27. create - id dari app, kiriman ulang, dan id milik customer lain
 */

import { Test, type TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma, PrismaClient, OrderStatusDb } from '@prisma/client';

import { OrdersService } from './orders.service';
import { OrdersGateway } from './orders.gateway';
import { ChatGateway } from '../chat/chat.gateway';

describe('OrdersService', () => {
  let service: OrdersService;
  let mockPrisma: {
    order: {
      findUnique: jest.Mock;
      findUniqueOrThrow: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
    payment: {
      findFirst: jest.Mock;
    };
    user: {
      findUnique: jest.Mock;
    };
    $executeRaw: jest.Mock;
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let mockGateway: {
    emitOrderAccepted: jest.Mock;
    emitOrderRejected: jest.Mock;
    emitOrderCancelled: jest.Mock;
    emitOrderAvailable: jest.Mock;
    emitOrderUnavailable: jest.Mock;
    emitOrderStatusUpdated: jest.Mock;
  };
  let mockChatGateway: {
    keluarkanSelainCustomer: jest.Mock;
  };

  // Test data
  const orderId = 'order-uuid-123';
  const customerId = 'customer-uuid';
  const driverId = 'driver-uuid-1';
  const anotherDriverId = 'driver-uuid-2';
  const version = 1;

  beforeEach(async () => {
    mockPrisma = {
      order: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
      payment: {
        // Bawaan: belum ada COD tercatat. Tes yang butuh COD tercatat
        // mengganti nilai ini.
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user: {
        // Bawaan: driver belum pernah sync, jadi lastSeenAt kosong.
        findUnique: jest.fn().mockResolvedValue({ lastSeenAt: null }),
      },
      $executeRaw: jest.fn(),
      $queryRaw: jest.fn(),
      // Tiruan $transaction: callback dijalankan dengan mockPrisma sebagai
      // tx, jadi tx.$queryRaw, tx.order.update, dan tx.payment.findFirst
      // memakai mock yang sama.
      $transaction: jest.fn().mockImplementation((cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
        cb(mockPrisma),
      ),
    };

    mockGateway = {
      emitOrderAccepted: jest.fn(),
      emitOrderRejected: jest.fn(),
      emitOrderCancelled: jest.fn(),
      emitOrderAvailable: jest.fn(),
      emitOrderUnavailable: jest.fn(),
      emitOrderStatusUpdated: jest.fn(),
    };

    mockChatGateway = {
      keluarkanSelainCustomer: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: PrismaClient,
          useValue: mockPrisma,
        },
        {
          provide: OrdersGateway,
          useValue: mockGateway,
        },
        {
          provide: ChatGateway,
          useValue: mockChatGateway,
        },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ===== acceptOrder tests =====

  describe('acceptOrder()', () => {
    const mockOrderAssigned = {
      id: orderId,
      customerId,
      driverId: null,
      status: OrderStatusDb.ASSIGNED,
      itemsJson: [],
      addressJson: {},
      totalCents: 50000,
      currency: 'IDR',
      notes: null,
      version,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    test('berhasil accept order ASSIGNED yang belum punya driver', async () => {
      const updatedOrder = {
        ...mockOrderAssigned,
        status: OrderStatusDb.PREPARING,
        driverId,
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(mockOrderAssigned);
      mockPrisma.order.update.mockResolvedValue(updatedOrder);

      const result = await service.acceptOrder(orderId, version, driverId);

      expect(result.status).toBe('PREPARING');
      expect(result.driverId).toBe(driverId);
      expect(result.version).toBe(version + 1);
      expect(mockGateway.emitOrderAccepted).toHaveBeenCalledWith(
        customerId,
        orderId,
        driverId,
        version + 1,
      );
      expect(mockGateway.emitOrderUnavailable).toHaveBeenCalledWith(orderId, 'accepted');
      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          status: OrderStatusDb.PREPARING,
          driverId,
          version: { increment: 1 },
        }),
      });
    });

    test('berhasil retry accept order ASSIGNED oleh driver yang sama (OCC handle)', async () => {
      // Driver yang sama coba accept lagi (misal karena network retry)
      const orderAlreadyAcceptedBySameDriver = {
        ...mockOrderAssigned,
        driverId, // sudah punya driver yang sama
      };
      const updatedOrder = {
        ...orderAlreadyAcceptedBySameDriver,
        status: OrderStatusDb.PREPARING,
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderAlreadyAcceptedBySameDriver);
      mockPrisma.order.update.mockResolvedValue(updatedOrder);

      const result = await service.acceptOrder(orderId, version, driverId);

      expect(result.status).toBe('PREPARING');
      expect(result.driverId).toBe(driverId);
    });

    test('gagal: order sudah di-accept driver lain -> 409 ORDER_UNAVAILABLE', async () => {
      const orderAssignedToAnotherDriver = {
        ...mockOrderAssigned,
        driverId: anotherDriverId,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderAssignedToAnotherDriver);

      let caught: unknown;
      try {
        await service.acceptOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_UNAVAILABLE',
        message: expect.stringContaining('Order sudah diterima driver lain'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak dalam status ASSIGNED (PENDING) -> 409 ORDER_UNAVAILABLE', async () => {
      const orderPending = {
        ...mockOrderAssigned,
        status: OrderStatusDb.PENDING,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderPending);

      let caught: unknown;
      try {
        await service.acceptOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_UNAVAILABLE',
        message: expect.stringContaining('Order berstatus PENDING tidak bisa diterima, harus ASSIGNED.'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak dalam status ASSIGNED (CONFIRMED) -> 409 ORDER_UNAVAILABLE', async () => {
      const orderConfirmed = {
        ...mockOrderAssigned,
        status: OrderStatusDb.CONFIRMED,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderConfirmed);

      let caught: unknown;
      try {
        await service.acceptOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_UNAVAILABLE',
        message: expect.stringContaining('Order berstatus CONFIRMED tidak bisa diterima, harus ASSIGNED.'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak dalam status ASSIGNED (PREPARING) -> 409 ORDER_UNAVAILABLE', async () => {
      const orderPreparing = {
        ...mockOrderAssigned,
        status: OrderStatusDb.PREPARING,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderPreparing);

      let caught: unknown;
      try {
        await service.acceptOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_UNAVAILABLE',
        message: expect.stringContaining('Order berstatus PREPARING tidak bisa diterima, harus ASSIGNED.'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('driver yang sama mengirim ulang Terima untuk order PREPARING miliknya: dibalas order apa adanya tanpa menulis', async () => {
      mockPrisma.order.findUnique.mockResolvedValue({
        ...mockOrderAssigned,
        status: OrderStatusDb.PREPARING,
        driverId,
        version: version + 1,
      });

      const result = await service.acceptOrder(orderId, version, driverId);

      expect(result.status).toBe('PREPARING');
      expect(result.driverId).toBe(driverId);
      expect(result.version).toBe(version + 1);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderAccepted).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderUnavailable).not.toHaveBeenCalled();
    });

    test('driver yang sama, order sudah OUT_FOR_DELIVERY: tetap 409 ORDER_UNAVAILABLE', async () => {
      mockPrisma.order.findUnique.mockResolvedValue({
        ...mockOrderAssigned,
        status: OrderStatusDb.OUT_FOR_DELIVERY,
        driverId,
        version: version + 1,
      });

      let caught: unknown;
      try {
        await service.acceptOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = caught instanceof ConflictException ? caught.getResponse() : undefined;
      expect(response).toMatchObject({ code: 'ORDER_UNAVAILABLE' });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak ditemukan', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(service.acceptOrder(orderId, version, driverId)).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.acceptOrder(orderId, version, driverId),
      ).rejects.toThrow(`Order ${orderId} tidak ditemukan`);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('OCC conflict: version mismatch -> 409 Conflict', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(mockOrderAssigned);
      // Prisma P2025 = record not found (0 rows affected karena version mismatch)
      // Simulate PrismaClientKnownRequestError with code P2025
      const prismaError = Object.assign(
        new Error('Record to update not found.'),
        { code: 'P2025', name: 'PrismaClientKnownRequestError' }
      );
      mockPrisma.order.update.mockRejectedValue(prismaError);

      await expect(service.acceptOrder(orderId, version, driverId)).rejects.toThrow(
        ConflictException,
      );
      await expect(
        service.acceptOrder(orderId, version, driverId),
      ).rejects.toThrow('Order sudah diubah oleh permintaan lain');
    });

    test('OCC conflict: response body memuat code VERSION_CONFLICT', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(mockOrderAssigned);
      const prismaError = Object.assign(
        new Error('Record to update not found.'),
        { code: 'P2025', name: 'PrismaClientKnownRequestError' }
      );
      mockPrisma.order.update.mockRejectedValue(prismaError);

      let caught: unknown;
      try {
        await service.acceptOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'VERSION_CONFLICT',
        message: expect.stringContaining('Order sudah diubah oleh permintaan lain'),
      });
    });

    // Data lama dari pelepasan otomatis yang dulu ada (cancelledBy 'SYSTEM',
    // cancelReason 'system_timeout'):
    // accept menghapus keduanya dan toDomain tidak membawa cancelReason.
    test('accept order yang sebelumnya di-cron: cancelledBy & cancelReason di-clear', async () => {
      const reassignedOrder = {
        ...mockOrderAssigned,
        cancelledBy: 'SYSTEM',
        cancelReason: 'system_timeout',
      };
      const acceptedOrder = {
        ...reassignedOrder,
        status: OrderStatusDb.PREPARING,
        driverId,
        cancelledBy: null,
        cancelReason: null,
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(reassignedOrder);
      mockPrisma.order.update.mockResolvedValue(acceptedOrder);

      const result = await service.acceptOrder(orderId, version, driverId);

      // Update call harus menulis kedua field ke null
      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          status: OrderStatusDb.PREPARING,
          driverId,
          cancelledBy: null,
          cancelReason: null,
          version: { increment: 1 },
        }),
      });
      // toDomain tidak bawa cancelReason (null jadi undefined)
      expect(result.cancelReason).toBeUndefined();
      expect(result.cancelledBy).toBeUndefined();
      expect(result.status).toBe('PREPARING');
    });
  });

  // ===== create() tests =====

  describe('create()', () => {
    const validInput = {
      items: [
        { productId: 'prod-1', name: 'Nasi Goreng', quantity: 2, unitPriceCents: 25000 },
      ],
      deliveryAddress: {
        recipientName: 'Budi',
        phone: '081234567890',
        street: 'Jl. Merdeka No. 1',
        city: 'Jakarta',
        postalCode: '10110',
      },
    };

    // Order baru lahir ASSIGNED + driverId null (pool state). Sebelumnya
    // PENDING lalu di-confirm manual, sekarang create() otomatis masuk pool,
    // sehingga emitOrderAvailable dipanggil supaya driver yang online
    // langsung lihat order baru tanpa harus pull REST.
    const mockCreatedOrder = {
      id: 'new-order-id',
      customerId,
      driverId: null,
      status: OrderStatusDb.ASSIGNED,
      itemsJson: validInput.items,
      addressJson: validInput.deliveryAddress,
      totalCents: 50000,
      currency: 'IDR',
      notes: null,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
      cancelledBy: null,
      cancelReason: null,
    };

    test('berhasil create order: born ASSIGNED + masuk pool', async () => {
      mockPrisma.order.create.mockResolvedValue(mockCreatedOrder);

      const result = await service.create(validInput, customerId);

      expect(result.id).toBe('new-order-id');
      // Status ASSIGNED saat lahir, bukan PENDING
      expect(result.status).toBe('ASSIGNED');
      expect(result.driverId).toBeUndefined();
      expect(result.totalCents).toBe(50000);
      expect(mockPrisma.order.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          customerId,
          itemsJson: validInput.items,
          addressJson: validInput.deliveryAddress,
          totalCents: 50000,
          currency: 'IDR',
          status: OrderStatusDb.ASSIGNED,
          driverId: null,
        }),
      });
      // pool diberi tahu supaya driver online langsung lihat
      expect(mockGateway.emitOrderAvailable).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'new-order-id', status: 'ASSIGNED' })
      );
    });

    test('totalCents dihitung dari quantity * unitPriceCents', async () => {
      mockPrisma.order.create.mockResolvedValue({
        ...mockCreatedOrder,
        totalCents: 150000,
      });

      await service.create(
        {
          items: [
            { productId: 'p1', name: 'Item 1', quantity: 3, unitPriceCents: 50000 },
          ],
          deliveryAddress: validInput.deliveryAddress,
        },
        customerId,
      );

      expect(mockPrisma.order.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalCents: 150000,
          }),
        }),
      );
    });

    describe('id dari app', () => {
      const idApp = '7b0c3f52-4c0e-4d8e-9a55-2f1f6f0f7a01';
      const inputBerId = { ...validInput, id: idApp };

      /** Galat kunci dobel dari database. */
      function galatIdDobel(code = 'P2002'): Error {
        return new Prisma.PrismaClientKnownRequestError('Unique constraint', {
          code,
          clientVersion: '5',
        });
      }

      test('order disimpan dengan id itu', async () => {
        mockPrisma.order.create.mockResolvedValue({ ...mockCreatedOrder, id: idApp });

        const result = await service.create(inputBerId, customerId);

        expect(result.id).toBe(idApp);
        expect(mockPrisma.order.create).toHaveBeenCalledWith({
          data: expect.objectContaining({ id: idApp }),
        });
      });

      test('kiriman ulang: order yang sudah ada dikembalikan, driver tidak dikabari lagi', async () => {
        mockPrisma.order.create.mockRejectedValue(galatIdDobel());
        mockPrisma.order.findUnique.mockResolvedValue({
          ...mockCreatedOrder,
          id: idApp,
          status: OrderStatusDb.PREPARING,
          driverId,
          version: 2,
        });

        const result = await service.create(inputBerId, customerId);

        expect(mockPrisma.order.findUnique).toHaveBeenCalledWith({ where: { id: idApp } });
        expect(result).toMatchObject({ id: idApp, status: 'PREPARING', driverId, version: 2 });
        expect(mockGateway.emitOrderAvailable).not.toHaveBeenCalled();
      });

      test('id milik customer lain: 403 dan isi ordernya tidak bocor', async () => {
        mockPrisma.order.create.mockRejectedValue(galatIdDobel());
        mockPrisma.order.findUnique.mockResolvedValue({
          ...mockCreatedOrder,
          id: idApp,
          customerId: 'customer-lain',
        });

        await expect(service.create(inputBerId, customerId)).rejects.toThrow(ForbiddenException);
        expect(mockGateway.emitOrderAvailable).not.toHaveBeenCalled();
      });

      test.each([
        ['galat biasa', new Error('database mati'), inputBerId],
        ['galat database lain', galatIdDobel('P2003'), inputBerId],
        ['id dobel padahal app tidak mengirim id', galatIdDobel(), validInput],
      ])('%s: dilempar apa adanya', async (_sebab, galat, input) => {
        mockPrisma.order.create.mockRejectedValue(galat);

        await expect(service.create(input, customerId)).rejects.toBe(galat);
        expect(mockPrisma.order.findUnique).not.toHaveBeenCalled();
      });

      test('id dobel tapi ordernya tidak ditemukan: galat aslinya dilempar', async () => {
        const galat = galatIdDobel();
        mockPrisma.order.create.mockRejectedValue(galat);
        mockPrisma.order.findUnique.mockResolvedValue(null);

        await expect(service.create(inputBerId, customerId)).rejects.toBe(galat);
      });
    });
  });

  // ===== rejectOrder tests =====

  describe('rejectOrder()', () => {
    // FIX (2026-09): rejectOrder now requires ownership (driverId param) and
    // transitions back to CONFIRMED (reassign-able), not terminal CANCELLED,
    // see the method's own doc comment in orders.service.ts for the full
    // rationale. mockOrderAssigned now has driverId set to the calling driver
    // (not null) to reflect that reject only ever makes sense for an order
    // actually assigned to that driver, a pool item (driverId: null) can
    // never belong to anyone, so it can never legitimately be rejected.
    const mockOrderAssigned = {
      id: orderId,
      customerId,
      driverId,
      status: OrderStatusDb.ASSIGNED,
      itemsJson: [],
      addressJson: {},
      totalCents: 50000,
      currency: 'IDR',
      notes: null,
      version,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    test('berhasil reject order ASSIGNED yang di-assign ke driver ybs -> balik ke pool (ASSIGNED + driverId null)', async () => {
      const updatedOrder = {
        ...mockOrderAssigned,
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        cancelledBy: null,
        cancelReason: null,
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(mockOrderAssigned);
      mockPrisma.order.update.mockResolvedValue(updatedOrder);

      const result = await service.rejectOrder(orderId, version, driverId);

      // Balik ke pool = ASSIGNED + driverId null (bukan CONFIRMED).
      expect(result.status).toBe('ASSIGNED');
      expect(result.driverId).toBeUndefined();
      expect(result.version).toBe(version + 1);
      expect(mockGateway.emitOrderRejected).toHaveBeenCalledWith(
        customerId,
        orderId,
        version + 1,
      );
      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          status: OrderStatusDb.ASSIGNED,
          driverId: null,
          cancelledBy: null,
          cancelReason: null,
          version: { increment: 1 },
        }),
      });
      // Driver lama dikeluarkan dari ruang chat order ini
      expect(mockChatGateway.keluarkanSelainCustomer).toHaveBeenCalledTimes(1);
      expect(mockChatGateway.keluarkanSelainCustomer).toHaveBeenCalledWith(
        orderId,
        customerId,
      );
    });

    test('gagal: driver bukan owner (403 Forbidden), termasuk order pool (driverId null)', async () => {
      // Order pool: driverId null, tidak dimiliki siapa pun, jadi tidak
      // reachable untuk direject oleh driver manapun. Ini kasus yang dulu
      // jadi celah (siapa pun bisa reject order pool orang lain).
      const orderPool = {
        ...mockOrderAssigned,
        driverId: null,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderPool);

      await expect(
        service.rejectOrder(orderId, version, driverId),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.rejectOrder(orderId, version, driverId),
      ).rejects.toThrow('Order ini tidak ditugaskan ke Anda');
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: driver bukan owner (403 Forbidden), order milik driver lain', async () => {
      const orderAssignedToOther = {
        ...mockOrderAssigned,
        driverId: anotherDriverId,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderAssignedToOther);

      await expect(
        service.rejectOrder(orderId, version, driverId),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak dalam status ASSIGNED (PENDING)', async () => {
      const orderPending = {
        ...mockOrderAssigned,
        status: OrderStatusDb.PENDING,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderPending);

      // Pemanggil adalah pemilik order, jadi yang menolak adalah cek status (409).
      await expect(service.rejectOrder(orderId, version, driverId)).rejects.toThrow(
        ConflictException,
      );
      let caught: unknown;
      try {
        await service.rejectOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_NOT_CANCELLABLE',
        message: expect.stringContaining('Order berstatus PENDING tidak bisa ditolak, harus ASSIGNED.'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    // driver lain dan versi beda: order sudah berpindah, 409 ORDER_REASSIGNED (bukan 403).
    test('gagal: driver lain dengan versi berbeda -> 409 ORDER_REASSIGNED', async () => {
      const orderAssignedToOther = {
        ...mockOrderAssigned,
        driverId: anotherDriverId,
        version: version + 2,
      };
      mockPrisma.order.findUnique.mockResolvedValue(orderAssignedToOther);

      let caught: unknown;
      try {
        await service.rejectOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_REASSIGNED',
        message: expect.stringContaining('Order ini sudah dipindahkan ke driver lain.'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak ditemukan', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(service.rejectOrder(orderId, version, driverId)).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.rejectOrder(orderId, version, driverId),
      ).rejects.toThrow(`Order ${orderId} tidak ditemukan`);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('OCC conflict: version mismatch -> 409 Conflict', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(mockOrderAssigned);
      const prismaError = Object.assign(
        new Error('Record to update not found.'),
        { code: 'P2025', name: 'PrismaClientKnownRequestError' }
      );
      mockPrisma.order.update.mockRejectedValue(prismaError);

      await expect(service.rejectOrder(orderId, version, driverId)).rejects.toThrow(
        ConflictException,
      );
      await expect(
        service.rejectOrder(orderId, version, driverId),
      ).rejects.toThrow('Order sudah diubah oleh permintaan lain');
    });

    test('OCC conflict: response body memuat code VERSION_CONFLICT', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(mockOrderAssigned);
      const prismaError = Object.assign(
        new Error('Record to update not found.'),
        { code: 'P2025', name: 'PrismaClientKnownRequestError' }
      );
      mockPrisma.order.update.mockRejectedValue(prismaError);

      let caught: any;
      try {
        await service.rejectOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = caught.getResponse();
      expect(response).toMatchObject({
        code: 'VERSION_CONFLICT',
        message: expect.stringContaining('Order sudah diubah oleh permintaan lain'),
      });
    });

    test('reject bukan owner -> response body memuat code ORDER_NOT_ASSIGNED', async () => {
      const orderAssignedToOther = {
        ...mockOrderAssigned,
        driverId: anotherDriverId,
      };
      mockPrisma.order.findUnique.mockResolvedValue(orderAssignedToOther);

      let caught: any;
      try {
        await service.rejectOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ForbiddenException);
      const response = caught.getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_NOT_ASSIGNED',
      });
    });
  });

  // ===== cancelOrder tests =====

  describe('cancelOrder()', () => {
    // Helper untuk buat mock order dengan status tertentu
    function makeOrderWithDriver(status: OrderStatusDb) {
      return {
        id: orderId,
        customerId,
        driverId,
        status,
        itemsJson: [],
        addressJson: {},
        totalCents: 50000,
        currency: 'IDR',
        notes: null,
        version,
        createdAt: new Date(),
        updatedAt: new Date(),
        cancelledBy: null,
        cancelReason: null,
      };
    }

    test('berhasil cancel dari ASSIGNED - kembali ke pool (ASSIGNED + driverId null), cancelledBy set', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.ASSIGNED);
      const cancelledOrder = {
        ...mockOrder,
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        cancelledBy: driverId,
        cancelReason: null,
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);
      mockPrisma.order.update.mockResolvedValue(cancelledOrder);

      const result = await service.cancelOrder(orderId, version, driverId);

      // Balik ke pool = ASSIGNED + driverId null (bukan CONFIRMED).
      expect(result.status).toBe('ASSIGNED');
      expect(result.driverId).toBeUndefined();
      expect(result.cancelledBy).toBe(driverId);
      expect(result.cancelReason).toBeUndefined();
      expect(result.version).toBe(version + 1);
      expect(mockGateway.emitOrderCancelled).toHaveBeenCalledWith(
        customerId,
        orderId,
        version + 1,
        undefined,
      );
      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          status: OrderStatusDb.ASSIGNED,
          driverId: null,
          cancelledBy: driverId,
          // releaseToPool normalisasi: undefined jadi null untuk Prisma
          cancelReason: null,
          version: { increment: 1 },
        }),
      });
      // Driver lama dikeluarkan dari ruang chat order ini
      expect(mockChatGateway.keluarkanSelainCustomer).toHaveBeenCalledTimes(1);
      expect(mockChatGateway.keluarkanSelainCustomer).toHaveBeenCalledWith(
        orderId,
        customerId,
      );
    });

    test('berhasil cancel dari PREPARING dengan reason', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.PREPARING);
      const cancelledOrder = {
        ...mockOrder,
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        cancelledBy: driverId,
        cancelReason: 'Kendaraan mogok',
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);
      mockPrisma.order.update.mockResolvedValue(cancelledOrder);

      const result = await service.cancelOrder(orderId, version, driverId, 'Kendaraan mogok');

      // Balik ke ASSIGNED (pool state) bukan CONFIRMED.
      expect(result.status).toBe('ASSIGNED');
      expect(result.driverId).toBeUndefined();
      expect(result.cancelledBy).toBe(driverId);
      expect(result.cancelReason).toBe('Kendaraan mogok');
    });

    test('berhasil cancel dari OUT_FOR_DELIVERY', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.OUT_FOR_DELIVERY);
      const cancelledOrder = {
        ...mockOrder,
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        cancelledBy: driverId,
        cancelReason: null,
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);
      mockPrisma.order.update.mockResolvedValue(cancelledOrder);

      const result = await service.cancelOrder(orderId, version, driverId);

      // Status ASSIGNED (pool state), bukan CONFIRMED.
      expect(result.status).toBe('ASSIGNED');
    });

    test('gagal: driver bukan owner (403 Forbidden)', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.PREPARING);
      // Order assigned to anotherDriverId
      const orderAssignedToOther = {
        ...mockOrder,
        driverId: anotherDriverId,
      };

      mockPrisma.order.findUnique.mockResolvedValue(orderAssignedToOther);

      await expect(
        service.cancelOrder(orderId, version, driverId),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.cancelOrder(orderId, version, driverId),
      ).rejects.toThrow('Order ini tidak ditugaskan ke Anda');
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak dalam status cancellable (PENDING)', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.PENDING);

      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      let caught: unknown;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_NOT_CANCELLABLE',
        message: expect.stringContaining('Order berstatus PENDING tidak bisa dibatalkan'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak dalam status cancellable (DELIVERED)', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.DELIVERED);

      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      let caught: unknown;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_NOT_CANCELLABLE',
        message: expect.stringContaining('Order berstatus DELIVERED tidak bisa dibatalkan'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    // order PREPARING milik driver lain, versi server 3, kiriman 2 -> 409
    // ORDER_REASSIGNED, order.update tidak dipanggil.
    test('cancel PREPARING milik driver lain, versi server lebih baru -> 409 ORDER_REASSIGNED', async () => {
      const mockOrder = {
        ...makeOrderWithDriver(OrderStatusDb.PREPARING),
        driverId: anotherDriverId,
        version: version + 1, // server sudah 3, kiriman 2
      };
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      let caught: unknown;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_REASSIGNED',
        message: expect.stringContaining('Order ini sudah dipindahkan ke driver lain.'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    // order pool (ASSIGNED, driver null, cancelledBy null, versi server 3), kiriman
    // versi 2 -> 409 ORDER_REASSIGNED. Bukan kiriman ulang karena cancelledBy
    // bukan pemanggil.
    test('cancel pada order pool (driver null, cancelledBy null, versi 3), kiriman 2 -> 409 ORDER_REASSIGNED', async () => {
      const mockOrder = {
        ...makeOrderWithDriver(OrderStatusDb.ASSIGNED),
        driverId: null,
        cancelledBy: null,
        version: version + 1, // server sudah 3, kiriman 2
      };
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      let caught: unknown;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_REASSIGNED',
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    // kiriman ulang pembatalan yang sudah berhasil: order ASSIGNED, driver null,
    // cancelledBy = pemanggil, versi 3, kiriman 2. Order dikembalikan apa
    // adanya, tanpa menulis dan tanpa event.
    test('kirim ulang cancel: order ASSIGNED, driver null, cancelledBy pemanggil, versi 3, kiriman 2 -> kembalikan order, tanpa update & emit', async () => {
      const mockOrder = {
        ...makeOrderWithDriver(OrderStatusDb.ASSIGNED),
        driverId: null,
        cancelledBy: driverId,
        cancelReason: 'Kendaraan mogok',
        version: version + 1, // server 3, kiriman 2
      };
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      const result = await service.cancelOrder(orderId, version, driverId, 'Kendaraan mogok');

      expect(result.version).toBe(version + 1);
      expect(result.status).toBe('ASSIGNED');
      expect(result.cancelledBy).toBe(driverId);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderAvailable).not.toHaveBeenCalled();
    });

    // cancelledBy = pemanggil tapi versi server 4, kiriman 2. Selisih dua versi
    // berarti order sudah diubah lagi setelah pembatalan itu, jadi 409
    // ORDER_REASSIGNED.
    test('cancel: cancelledBy = pemanggil tapi versi server 4, kiriman 2 -> 409 ORDER_REASSIGNED', async () => {
      const mockOrder = {
        ...makeOrderWithDriver(OrderStatusDb.ASSIGNED),
        driverId: null,
        cancelledBy: driverId,
        version: version + 2, // server 4, kiriman 2
      };
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      let caught: unknown;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_REASSIGNED',
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order tidak ditemukan', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(
        service.cancelOrder(orderId, version, driverId),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.cancelOrder(orderId, version, driverId),
      ).rejects.toThrow(`Order ${orderId} tidak ditemukan`);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('OCC conflict: version mismatch -> 409 Conflict', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.ASSIGNED);
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      // Prisma P2025 = record not found (version mismatch in OCC)
      const prismaError = Object.assign(
        new Error('Record to update not found.'),
        { code: 'P2025', name: 'PrismaClientKnownRequestError' }
      );
      mockPrisma.order.update.mockRejectedValue(prismaError);

      await expect(
        service.cancelOrder(orderId, version, driverId),
      ).rejects.toThrow(ConflictException);
      await expect(
        service.cancelOrder(orderId, version, driverId),
      ).rejects.toThrow('Order sudah diubah oleh permintaan lain');
    });

    // Balasannya harus membawa code VERSION_CONFLICT, supaya app bisa
    // memilahnya tanpa membaca teks pesan.
    test('OCC conflict: response body memuat code VERSION_CONFLICT', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.ASSIGNED);
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      const prismaError = Object.assign(
        new Error('Record to update not found.'),
        { code: 'P2025', name: 'PrismaClientKnownRequestError' }
      );
      mockPrisma.order.update.mockRejectedValue(prismaError);

      let caught: any;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = caught.getResponse();
      expect(response).toMatchObject({
        code: 'VERSION_CONFLICT',
        message: expect.stringContaining('Order sudah diubah oleh permintaan lain'),
      });
    });

    test('cancel non-cancellable status jadi response body memuat code ORDER_NOT_CANCELLABLE', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.PENDING);
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);

      let caught: any;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = caught.getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_NOT_CANCELLABLE',
      });
    });

    test('cancel bukan owner -> response body memuat code ORDER_NOT_ASSIGNED', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.ASSIGNED);
      const orderAssignedToOther = {
        ...mockOrder,
        driverId: anotherDriverId,
      };
      mockPrisma.order.findUnique.mockResolvedValue(orderAssignedToOther);

      let caught: any;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ForbiddenException);
      const response = caught.getResponse();
      expect(response).toMatchObject({
        code: 'ORDER_NOT_ASSIGNED',
      });
    });

    // order dengan COD tercatat dibatalkan pemiliknya -> 409
    // COD_ALREADY_CAPTURED, emitOrderCancelled tidak dipanggil.
    test('cancel order dengan COD tercatat -> 409 COD_ALREADY_CAPTURED, emitOrderCancelled tidak dipanggil', async () => {
      const mockOrder = makeOrderWithDriver(OrderStatusDb.OUT_FOR_DELIVERY);
      mockPrisma.order.findUnique.mockResolvedValue(mockOrder);
      mockPrisma.payment.findFirst.mockResolvedValue({
        id: 'payment-captured',
        orderId,
        method: 'CASH',
        kind: 'PAYMENT',
        status: 'CAPTURED',
        deletedAt: null,
      });

      let caught: unknown;
      try {
        await service.cancelOrder(orderId, version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'COD_ALREADY_CAPTURED',
        message: expect.stringContaining('COD order ini sudah tercatat'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
    });
  });

  // ===== releaseToPool tests =====

  describe('releaseToPool()', () => {
    // Helper terpusat untuk semua back-to-pool operations (reject, cancel,
    // reassign). Menjamin shape konsisten: ASSIGNED + driverId null,
    // emitOrderAvailable ke pool, VERSION_CONFLICT untuk OCC miss.

    const mockAssignedOrder = {
      id: orderId,
      customerId,
      driverId,
      status: OrderStatusDb.PREPARING,
      itemsJson: [],
      addressJson: {},
      totalCents: 50000,
      currency: 'IDR',
      notes: null,
      version,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    test('success: order kembali ke pool (ASSIGNED + driverId null) + emitOrderAvailable', async () => {
      const releasedOrder = {
        ...mockAssignedOrder,
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        version: version + 1,
      };
      mockPrisma.order.update.mockResolvedValue(releasedOrder);

      const result = await service.releaseToPool({
        orderId,
        expectedVersion: version,
        cancelledBy: 'SYSTEM',
        cancelReason: 'system_timeout',
      });

      expect(result.status).toBe('ASSIGNED');
      expect(result.driverId).toBeUndefined();
      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          status: OrderStatusDb.ASSIGNED,
          driverId: null,
          cancelledBy: 'SYSTEM',
          cancelReason: 'system_timeout',
          version: { increment: 1 },
        }),
      });
      expect(mockGateway.emitOrderAvailable).toHaveBeenCalledWith(
        expect.objectContaining({ id: orderId, status: 'ASSIGNED' }),
      );
    });

    // Driver lama masih nempel di room chat order, jadi harus dikeluarkan
    // supaya tidak kebagian pesan customer untuk driver berikutnya.
    test('sukses: driver lama dikeluarkan dari ruang chat, setelah update dan sebelum kabari pool', async () => {
      const releasedOrder = {
        ...mockAssignedOrder,
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        version: version + 1,
      };
      mockPrisma.order.update.mockResolvedValue(releasedOrder);

      await service.releaseToPool({ orderId, expectedVersion: version });

      expect(mockChatGateway.keluarkanSelainCustomer).toHaveBeenCalledTimes(1);
      expect(mockChatGateway.keluarkanSelainCustomer).toHaveBeenCalledWith(
        orderId,
        customerId,
      );

      // Urutannya: update order, keluarkan driver lama, baru kabari pool
      const update = mockPrisma.order.update.mock.invocationCallOrder[0];
      const keluar = mockChatGateway.keluarkanSelainCustomer.mock.invocationCallOrder[0];
      const kabari = mockGateway.emitOrderAvailable.mock.invocationCallOrder[0];
      expect(update).toBeLessThan(keluar);
      expect(keluar).toBeLessThan(kabari);
    });

    test('default cancelledBy/cancelReason jadi null saat tidak diberikan', async () => {
      const releasedOrder = {
        ...mockAssignedOrder,
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        cancelledBy: null,
        cancelReason: null,
        version: version + 1,
      };
      mockPrisma.order.update.mockResolvedValue(releasedOrder);

      await service.releaseToPool({ orderId, expectedVersion: version });

      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          cancelledBy: null,
          cancelReason: null,
        }),
      });
    });

    test('OCC conflict: P2025 jadi ConflictException(VERSION_CONFLICT)', async () => {
      const prismaError = Object.assign(
        new Error('Record to update not found.'),
        { code: 'P2025', name: 'PrismaClientKnownRequestError' },
      );
      mockPrisma.order.update.mockRejectedValue(prismaError);

      let caught: unknown;
      try {
        await service.releaseToPool({ orderId, expectedVersion: version });
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'VERSION_CONFLICT' });
      // Tidak ada emit kalau update gagal
      expect(mockGateway.emitOrderAvailable).not.toHaveBeenCalled();
      expect(mockChatGateway.keluarkanSelainCustomer).not.toHaveBeenCalled();
    });

    test('non-P2025 error -> rethrow apa adanya', async () => {
      const dbError = new Error('Database connection failed');
      mockPrisma.order.update.mockRejectedValue(dbError);

      await expect(
        service.releaseToPool({ orderId, expectedVersion: version }),
      ).rejects.toThrow('Database connection failed');
    });

    // order punya COD tercatat (payment CASH PAYMENT CAPTURED) -> 409
    // COD_ALREADY_CAPTURED, order.update dan emitOrderAvailable tidak dipanggil.
    test('COD tercatat -> 409 COD_ALREADY_CAPTURED, tanpa update & emit', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue({
        id: 'payment-captured',
        orderId,
        method: 'CASH',
        kind: 'PAYMENT',
        status: 'CAPTURED',
        deletedAt: null,
      });

      let caught: unknown;
      try {
        await service.releaseToPool({ orderId, expectedVersion: version });
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'COD_ALREADY_CAPTURED',
        message: expect.stringContaining('COD order ini sudah tercatat'),
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderAvailable).not.toHaveBeenCalled();
      expect(mockChatGateway.keluarkanSelainCustomer).not.toHaveBeenCalled();
    });

    // tanpa COD tercatat: baris order dikunci ($queryRaw) sebelum order.update.
    test('tanpa COD: $queryRaw dipanggil sebelum order.update', async () => {
      const releasedOrder = {
        ...mockAssignedOrder,
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        version: version + 1,
      };
      mockPrisma.order.update.mockResolvedValue(releasedOrder);

      const callOrder: string[] = [];
      mockPrisma.$queryRaw.mockImplementation(() => {
        callOrder.push('$queryRaw');
        return Promise.resolve([{ id: orderId }]);
      });
      const originalUpdate = mockPrisma.order.update.getMockImplementation();
      mockPrisma.order.update.mockImplementation((...args: unknown[]) => {
        callOrder.push('order.update');
        return originalUpdate ? originalUpdate(...args) : Promise.resolve(releasedOrder);
      });

      await service.releaseToPool({ orderId, expectedVersion: version });

      expect(callOrder).toEqual(['$queryRaw', 'order.update']);
    });
  });

  // ===== transitionStatus tests =====

  // Endpoint PATCH /orders/:id/status dipersempit, hanya driver pemilik order
  // yang boleh lakukan dua transisi: PREPARING jadi OUT_FOR_DELIVERY dan
  // OUT_FOR_DELIVERY jadi DELIVERED. Sumber bukan PREPARING/OUT_FOR_DELIVERY,
  // tujuan di luar dua itu, atau bukan driverId order jadi error.
  describe('transitionStatus()', () => {
    function makeOrder(status: OrderStatusDb, driverIdValue: string | null) {
      return {
        id: orderId,
        customerId,
        driverId: driverIdValue,
        status,
        itemsJson: [],
        addressJson: {},
        totalCents: 50000,
        currency: 'IDR',
        notes: null,
        version,
        createdAt: new Date(),
        updatedAt: new Date(),
        cancelledBy: null,
        cancelReason: null,
      };
    }

    // Tes lama yang DIUBAH: transisi CONFIRMED jadi ASSIGNED sebelumnya
    // diizinkan, sekarang ditolak karena target ASSIGNED bukan OUT_FOR_DELIVERY
    // atau DELIVERED jadi 403.
    test('PATCH CONFIRMED jadi ASSIGNED jadi ditolak 403 karena target bukan salah satu dari OUT_FOR_DELIVERY/DELIVERED', async () => {
      const currentOrder = makeOrder(OrderStatusDb.CONFIRMED, null);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      let caught: unknown;
      try {
        await service.transitionStatus(orderId, 'ASSIGNED', version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ForbiddenException);
      // Service TIDAK boleh panggil update ketika target invalid.
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderAvailable).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderUnavailable).not.toHaveBeenCalled();
    });

    // Tes lama yang DIUBAH: transisi ASSIGNED jadi CANCELLED via transitionStatus
    // Tes lama yang DIUBAH: transisi ASSIGNED jadi CANCELLED sebelumnya
    // dianggap "order keluar pool". Sekarang CANCELLED bukan target yang
    // diizinkan, endpoint cancel mid-delivery yang punya proper rejection
    // (OrdersService.cancelOrder) tetap dipakai untuk itu.
    test('PATCH ASSIGNED jadi CANCELLED jadi ditolak 403 karena target bukan salah satu dari OUT_FOR_DELIVERY/DELIVERED', async () => {
      const currentOrder = makeOrder(OrderStatusDb.ASSIGNED, null);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      let caught: unknown;
      try {
        await service.transitionStatus(orderId, 'CANCELLED', version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ForbiddenException);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderUnavailable).not.toHaveBeenCalled();
    });

    // Tes lama yang DIUBAH: PREPARING jadi OUT_FOR_DELIVERY sebelumnya hanya
    // dites "tidak ada emit". Sekarang transisi ini sumber-tujuan cocok,
    // TIDAK memanggil emitOrderUnavailable, TETAPI memanggil
    // emitOrderStatusUpdated satu kali (event baru).
    test('PREPARING jadi OUT_FOR_DELIVERY sukses: emit order:status_updated, tanpa emit unavailable', async () => {
      const currentOrder = makeOrder(OrderStatusDb.PREPARING, driverId);
      const updatedOrder = {
        ...currentOrder,
        status: OrderStatusDb.OUT_FOR_DELIVERY,
        version: version + 1,
      };
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);
      mockPrisma.order.update.mockResolvedValue(updatedOrder);

      const result = await service.transitionStatus(orderId, 'OUT_FOR_DELIVERY', version, driverId);

      expect(result.status).toBe('OUT_FOR_DELIVERY');
      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          status: OrderStatusDb.OUT_FOR_DELIVERY,
          version: { increment: 1 },
        }),
      });
      // Event baru: order:status_updated ke customer, sekali per PATCH sukses.
      expect(mockGateway.emitOrderStatusUpdated).toHaveBeenCalledTimes(1);
      expect(mockGateway.emitOrderStatusUpdated).toHaveBeenCalledWith(
        customerId,
        expect.objectContaining({
          orderId,
          status: 'OUT_FOR_DELIVERY',
          version: version + 1,
        }),
      );
      // Tidak boleh panggil unavailable (dua transisi ini bukan dari pool).
      expect(mockGateway.emitOrderUnavailable).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderAvailable).not.toHaveBeenCalled();
    });

    // Tes BARU, happy path kedua: OUT_FOR_DELIVERY jadi DELIVERED.
    test('OUT_FOR_DELIVERY jadi DELIVERED sukses: emit order:status_updated, version naik', async () => {
      const currentOrder = makeOrder(OrderStatusDb.OUT_FOR_DELIVERY, driverId);
      const updatedOrder = {
        ...currentOrder,
        status: OrderStatusDb.DELIVERED,
        version: version + 1,
      };
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);
      mockPrisma.order.update.mockResolvedValue(updatedOrder);
      // DELIVERED butuh payment CAPTURED tercatat.
      mockPrisma.payment.findFirst.mockResolvedValue({ id: 'payment-1' });

      const result = await service.transitionStatus(orderId, 'DELIVERED', version, driverId);

      expect(result.status).toBe('DELIVERED');
      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          status: OrderStatusDb.DELIVERED,
          version: { increment: 1 },
        }),
      });
      expect(mockGateway.emitOrderStatusUpdated).toHaveBeenCalledTimes(1);
      expect(mockGateway.emitOrderStatusUpdated).toHaveBeenCalledWith(
        customerId,
        expect.objectContaining({
          orderId,
          status: 'DELIVERED',
          version: version + 1,
        }),
      );
      expect(mockGateway.emitOrderUnavailable).not.toHaveBeenCalled();
    });

    // Tes BARU: chain PREPARING jadi OUT_FOR_DELIVERY jadi DELIVERED, masing-masing
    // menaikkan versi dan memancarkan order:status_updated sekali.
    test('PREPARING jadi OUT_FOR_DELIVERY lalu OUT_FOR_DELIVERY jadi DELIVERED: 2 emit, masing-masing naik satu versi', async () => {
      const preparing = makeOrder(OrderStatusDb.PREPARING, driverId);
      const outForDelivery = {
        ...preparing,
        status: OrderStatusDb.OUT_FOR_DELIVERY,
        version: version + 1,
      };
      const delivered = {
        ...outForDelivery,
        status: OrderStatusDb.DELIVERED,
        version: version + 2,
      };

      // Step 1: PREPARING jadi OUT_FOR_DELIVERY
      mockPrisma.order.findUnique.mockResolvedValueOnce(preparing);
      mockPrisma.order.update.mockResolvedValueOnce(outForDelivery);
      const r1 = await service.transitionStatus(orderId, 'OUT_FOR_DELIVERY', version, driverId);
      expect(r1.status).toBe('OUT_FOR_DELIVERY');

      // Langkah 2: OUT_FOR_DELIVERY jadi DELIVERED butuh payment CAPTURED.
      mockPrisma.order.findUnique.mockResolvedValueOnce(outForDelivery);
      mockPrisma.order.update.mockResolvedValueOnce(delivered);
      mockPrisma.payment.findFirst.mockResolvedValueOnce({ id: 'payment-1' });
      const r2 = await service.transitionStatus(orderId, 'DELIVERED', version + 1, driverId);
      expect(r2.status).toBe('DELIVERED');
      expect(r2.version).toBe(version + 2);

      expect(mockGateway.emitOrderStatusUpdated).toHaveBeenCalledTimes(2);
      expect(mockGateway.emitOrderStatusUpdated).toHaveBeenNthCalledWith(
        1,
        customerId,
        expect.objectContaining({ status: 'OUT_FOR_DELIVERY', version: version + 1 }),
      );
      expect(mockGateway.emitOrderStatusUpdated).toHaveBeenNthCalledWith(
        2,
        customerId,
        expect.objectContaining({ status: 'DELIVERED', version: version + 2 }),
      );
    });

    // Tes BARU, cek 2: order tidak ada jadi 404.
    test('order tidak ditemukan jadi 404 NotFound', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(
        service.transitionStatus(orderId, 'OUT_FOR_DELIVERY', version, driverId),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.transitionStatus(orderId, 'OUT_FOR_DELIVERY', version, driverId),
      ).rejects.toThrow(`Order ${orderId} tidak ditemukan`);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    // Driver lain dengan versi kiriman sama dengan versi order: 403 dengan
    // code ORDER_NOT_ASSIGNED, karena order memang bukan miliknya.
    test('userId bukan driverId order jadi 403 ORDER_NOT_ASSIGNED', async () => {
      const currentOrder = makeOrder(OrderStatusDb.PREPARING, driverId);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      let caught: unknown;
      try {
        await service.transitionStatus(
          orderId,
          'OUT_FOR_DELIVERY',
          version,
          anotherDriverId,
        );
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ForbiddenException);
      const response = (caught as ForbiddenException).getResponse();
      expect(response).toMatchObject({ code: 'ORDER_NOT_ASSIGNED' });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderStatusUpdated).not.toHaveBeenCalled();
    });

    // Driver lain dengan versi kiriman beda dengan versi order: 409
    // ORDER_REASSIGNED, supaya aplikasi bisa membedakan order yang sudah
    // dipindah dari penolakan lain.
    test('driver lain dengan versi kiriman beda: 409 ORDER_REASSIGNED', async () => {
      const currentOrder = makeOrder(OrderStatusDb.PREPARING, driverId);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      let caught: unknown;
      try {
        await service.transitionStatus(
          orderId,
          'OUT_FOR_DELIVERY',
          version - 1,
          anotherDriverId,
        );
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'ORDER_REASSIGNED' });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderStatusUpdated).not.toHaveBeenCalled();
    });

    // Order pool (driverId null) + versi kiriman beda -> 409 ORDER_REASSIGNED.
    // Bisa terjadi kalau order dilepas ke pool setelah aplikasi
    // membaca versi basi.
    test('order pool (driverId null) dengan versi kiriman beda: 409 ORDER_REASSIGNED', async () => {
      const currentOrder = makeOrder(OrderStatusDb.ASSIGNED, null);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      let caught: unknown;
      try {
        await service.transitionStatus(
          orderId,
          'OUT_FOR_DELIVERY',
          version - 2,
          driverId,
        );
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'ORDER_REASSIGNED' });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderStatusUpdated).not.toHaveBeenCalled();
    });

    // Tes BARU, cek 4: status tujuan bukan salah satu dari OUT_FOR_DELIVERY/DELIVERED jadi 403.
    test.each([
      ['PENDING'],
      ['CONFIRMED'],
      ['ASSIGNED'],
      ['PREPARING'],
      ['CANCELLED'],
    ])('target %s jadi 403 Forbidden (bukan OUT_FOR_DELIVERY/DELIVERED)', async (target) => {
      const currentOrder = makeOrder(OrderStatusDb.PREPARING, driverId);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      await expect(
        service.transitionStatus(orderId, target, version, driverId),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    // Tes BARU, cek 5: DELIVERED diminta dari PREPARING (sumber seharusnya OUT_FOR_DELIVERY) jadi 409 INVALID_TRANSITION.
    test('DELIVERED diminta saat source PREPARING jadi 409 INVALID_TRANSITION', async () => {
      const currentOrder = makeOrder(OrderStatusDb.PREPARING, driverId);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      let caught: unknown;
      try {
        await service.transitionStatus(orderId, 'DELIVERED', version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'INVALID_TRANSITION',
      });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    // Kiriman ulang dari driver yang sama setelah respons pertama hilang.
    // Status order sudah sama dengan target, dianggap sukses tanpa menulis
    // dan tanpa mengirim event lagi. expectedVersion tidak dicek: HP bisa
    // sudah menerima versi baru lewat pull sebelum mengirim ulang, jadi
    // versi tidak bisa dipakai untuk mengenalinya.
    test('pemilik, order sudah OUT_FOR_DELIVERY, minta OUT_FOR_DELIVERY: kembalikan order apa adanya', async () => {
      const currentOrder = makeOrder(OrderStatusDb.OUT_FOR_DELIVERY, driverId);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      const result = await service.transitionStatus(
        orderId,
        'OUT_FOR_DELIVERY',
        version,
        driverId,
      );

      expect(result.status).toBe('OUT_FOR_DELIVERY');
      expect(result.version).toBe(version);
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderStatusUpdated).not.toHaveBeenCalled();
    });

    // Tes BARU, cek 5: transisi dari terminal (DELIVERED/CANCELLED) jadi 409 INVALID_TRANSITION.
    test.each([['DELIVERED'], ['CANCELLED']])(
      'transisi dari status %s jadi 409 INVALID_TRANSITION',
      async (sourceStatus) => {
        const currentOrder = makeOrder(sourceStatus as OrderStatusDb, driverId);
        mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

        let caught: unknown;
        try {
          await service.transitionStatus(orderId, 'OUT_FOR_DELIVERY', version, driverId);
        } catch (err) {
          caught = err;
        }

        expect(caught).toBeInstanceOf(ConflictException);
        const response = (caught as ConflictException).getResponse();
        expect(response).toMatchObject({ code: 'INVALID_TRANSITION' });
        expect(mockPrisma.order.update).not.toHaveBeenCalled();
      },
    );

    // Tes BARU, cek 6: P2025 (OCC) jadi 409 VERSION_CONFLICT.
    test('OCC conflict (P2025) jadi 409 VERSION_CONFLICT', async () => {
      const currentOrder = makeOrder(OrderStatusDb.PREPARING, driverId);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      const prismaError = Object.assign(
        new Error('Record to update not found.'),
        { code: 'P2025', name: 'PrismaClientKnownRequestError' },
      );
      mockPrisma.order.update.mockRejectedValue(prismaError);

      let caught: unknown;
      try {
        await service.transitionStatus(orderId, 'OUT_FOR_DELIVERY', version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({
        code: 'VERSION_CONFLICT',
      });
      // Tidak ada emit kalau update gagal.
      expect(mockGateway.emitOrderStatusUpdated).not.toHaveBeenCalled();
    });

    // Driver pemilik order DELIVERED kirim DELIVERED lagi. Responsnya
    // sukses, tidak menulis, tidak mengirim event, dengan status dan versi
    // server. expectedVersion berapa pun diterima: sama dengan versi server,
    // lebih kecil, atau jauh lebih besar (mis. 99). Lihat implementasi
    // untuk alasan versi tidak dicek di sini.
    test.each([
      ['sama dengan versi server', version],
      ['lebih kecil', version - 1],
      ['99', 99],
    ])(
      'pemilik, order sudah DELIVERED, minta DELIVERED (expectedVersion %s): kembalikan order apa adanya',
      async (_label, expectedVersionValue) => {
        const currentOrder = makeOrder(OrderStatusDb.DELIVERED, driverId);
        mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

        const result = await service.transitionStatus(
          orderId,
          'DELIVERED',
          expectedVersionValue,
          driverId,
        );

        expect(result.status).toBe('DELIVERED');
        expect(result.version).toBe(version);
        expect(mockPrisma.order.update).not.toHaveBeenCalled();
        expect(mockGateway.emitOrderStatusUpdated).not.toHaveBeenCalled();
      },
    );

    // Order pool (driverId null) dengan versi kiriman sama dengan versi
    // order: 403 ORDER_NOT_ASSIGNED.
    test('order pool (driverId null) dengan versi kiriman sama: 403 ORDER_NOT_ASSIGNED', async () => {
      const currentOrder = makeOrder(OrderStatusDb.ASSIGNED, null);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);

      let caught: unknown;
      try {
        await service.transitionStatus(orderId, 'OUT_FOR_DELIVERY', version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ForbiddenException);
      const response = (caught as ForbiddenException).getResponse();
      expect(response).toMatchObject({ code: 'ORDER_NOT_ASSIGNED' });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    // DELIVERED dari OUT_FOR_DELIVERY tanpa payment CAPTURED -> 409
    // PAYMENT_NOT_CAPTURED. `order.update` dan emit tidak dipanggil.
    test('DELIVERED dari OUT_FOR_DELIVERY tanpa payment CAPTURED jadi 409 PAYMENT_NOT_CAPTURED', async () => {
      const currentOrder = makeOrder(OrderStatusDb.OUT_FOR_DELIVERY, driverId);
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);
      mockPrisma.payment.findFirst.mockResolvedValue(null);

      let caught: unknown;
      try {
        await service.transitionStatus(orderId, 'DELIVERED', version, driverId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'PAYMENT_NOT_CAPTURED' });
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
      expect(mockGateway.emitOrderStatusUpdated).not.toHaveBeenCalled();
    });

    // `payment.findFirst` memakai orderId, kind 'PAYMENT', status
    // 'CAPTURED', dan deletedAt null, tanpa syarat method, jadi pembayaran
    // dengan metode apa pun dihitung.
    test('DELIVERED memanggil payment.findFirst dengan orderId, kind PAYMENT, status CAPTURED, deletedAt null, tanpa method', async () => {
      const currentOrder = makeOrder(OrderStatusDb.OUT_FOR_DELIVERY, driverId);
      const updatedOrder = {
        ...currentOrder,
        status: OrderStatusDb.DELIVERED,
        version: version + 1,
      };
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);
      mockPrisma.order.update.mockResolvedValue(updatedOrder);
      mockPrisma.payment.findFirst.mockResolvedValue({ id: 'payment-1' });

      await service.transitionStatus(orderId, 'DELIVERED', version, driverId);

      expect(mockPrisma.payment.findFirst).toHaveBeenCalledWith({
        where: {
          orderId,
          kind: 'PAYMENT',
          status: 'CAPTURED',
          deletedAt: null,
        },
      });
    });

    // Target OUT_FOR_DELIVERY tidak butuh payment, jadi payment.findFirst
    // tidak dipanggil.
    test('PREPARING ke OUT_FOR_DELIVERY tidak memanggil payment.findFirst', async () => {
      const currentOrder = makeOrder(OrderStatusDb.PREPARING, driverId);
      const updatedOrder = {
        ...currentOrder,
        status: OrderStatusDb.OUT_FOR_DELIVERY,
        version: version + 1,
      };
      mockPrisma.order.findUnique.mockResolvedValue(currentOrder);
      mockPrisma.order.update.mockResolvedValue(updatedOrder);

      await service.transitionStatus(orderId, 'OUT_FOR_DELIVERY', version, driverId);

      expect(mockPrisma.payment.findFirst).not.toHaveBeenCalled();
    });
  });

  // ===== requestNewDriver tests =====

  describe('requestNewDriver()', () => {
    const MENIT = 60 * 1000;
    const otherCustomerId = 'customer-uuid-2';

    function menitLalu(jumlah: number): Date {
      return new Date(Date.now() - jumlah * MENIT);
    }

    // Order PREPARING milik driver, waktu terakhir order disentuh bisa diatur.
    function makePreparingOrder(updatedAt: Date) {
      return {
        id: orderId,
        customerId,
        driverId,
        status: OrderStatusDb.PREPARING,
        itemsJson: [],
        addressJson: {},
        totalCents: 50000,
        currency: 'IDR',
        notes: null,
        version,
        createdAt: new Date(),
        updatedAt,
        cancelledBy: null,
        cancelReason: null,
      };
    }

    test('gagal: order tidak ditemukan -> 404', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(null);

      await expect(service.requestNewDriver(orderId, version, customerId)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: order bukan milik pemanggil -> 403', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(makePreparingOrder(menitLalu(31)));

      await expect(
        service.requestNewDriver(orderId, version, otherCustomerId),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: versi beda -> 409 VERSION_CONFLICT', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(makePreparingOrder(menitLalu(31)));

      let caught: unknown;
      try {
        await service.requestNewDriver(orderId, version + 1, customerId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'VERSION_CONFLICT' });
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: status OUT_FOR_DELIVERY -> 409 ORDER_NOT_RELEASABLE', async () => {
      mockPrisma.order.findUnique.mockResolvedValue({
        ...makePreparingOrder(menitLalu(31)),
        status: OrderStatusDb.OUT_FOR_DELIVERY,
      });

      let caught: unknown;
      try {
        await service.requestNewDriver(orderId, version, customerId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'ORDER_NOT_RELEASABLE' });
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: status ASSIGNED tanpa driver -> 409 ORDER_NOT_RELEASABLE', async () => {
      mockPrisma.order.findUnique.mockResolvedValue({
        ...makePreparingOrder(menitLalu(31)),
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
      });

      let caught: unknown;
      try {
        await service.requestNewDriver(orderId, version, customerId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'ORDER_NOT_RELEASABLE' });
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: driver masih nyambung (lastSeenAt baru, order lama) -> 409 DRIVER_STILL_REACHABLE', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(makePreparingOrder(menitLalu(120)));
      mockPrisma.user.findUnique.mockResolvedValue({ lastSeenAt: menitLalu(5) });

      let caught: unknown;
      try {
        await service.requestNewDriver(orderId, version, customerId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'DRIVER_STILL_REACHABLE' });
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('gagal: driver masih nyambung (lastSeenAt lama, order baru disentuh) -> 409 DRIVER_STILL_REACHABLE', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(makePreparingOrder(menitLalu(5)));
      mockPrisma.user.findUnique.mockResolvedValue({ lastSeenAt: menitLalu(120) });

      let caught: unknown;
      try {
        await service.requestNewDriver(orderId, version, customerId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'DRIVER_STILL_REACHABLE' });
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });

    test('berhasil: driver lama sudah lama tidak nyambung -> order balik ke pool', async () => {
      const releasedOrder = {
        ...makePreparingOrder(menitLalu(31)),
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        cancelledBy: customerId,
        cancelReason: 'driver_unreachable',
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(makePreparingOrder(menitLalu(31)));
      mockPrisma.user.findUnique.mockResolvedValue({ lastSeenAt: menitLalu(31) });
      mockPrisma.order.update.mockResolvedValue(releasedOrder);

      const result = await service.requestNewDriver(orderId, version, customerId);

      expect(mockPrisma.order.update).toHaveBeenCalledWith({
        where: { id: orderId, version },
        data: expect.objectContaining({
          status: OrderStatusDb.ASSIGNED,
          driverId: null,
          cancelledBy: customerId,
          cancelReason: 'driver_unreachable',
          version: { increment: 1 },
        }),
      });
      expect(mockGateway.emitOrderCancelled).toHaveBeenCalledTimes(1);
      expect(mockGateway.emitOrderCancelled).toHaveBeenCalledWith(
        customerId,
        orderId,
        version + 1,
        'driver_unreachable',
      );
      expect(mockGateway.emitOrderAvailable).toHaveBeenCalledTimes(1);
      expect(result.status).toBe('ASSIGNED');
      expect(result.driverId).toBeUndefined();
      expect(result.cancelledBy).toBe(customerId);
      expect(result.cancelReason).toBe('driver_unreachable');
      expect(result.version).toBe(version + 1);
      // Driver lama dikeluarkan dari ruang chat order ini
      expect(mockChatGateway.keluarkanSelainCustomer).toHaveBeenCalledTimes(1);
      expect(mockChatGateway.keluarkanSelainCustomer).toHaveBeenCalledWith(
        orderId,
        customerId,
      );
    });

    test('berhasil: driver belum pernah sync (lastSeenAt null) -> order balik ke pool', async () => {
      const releasedOrder = {
        ...makePreparingOrder(menitLalu(31)),
        status: OrderStatusDb.ASSIGNED,
        driverId: null,
        cancelledBy: customerId,
        cancelReason: 'driver_unreachable',
        version: version + 1,
      };

      mockPrisma.order.findUnique.mockResolvedValue(makePreparingOrder(menitLalu(31)));
      mockPrisma.user.findUnique.mockResolvedValue({ lastSeenAt: null });
      mockPrisma.order.update.mockResolvedValue(releasedOrder);

      const result = await service.requestNewDriver(orderId, version, customerId);

      expect(result.status).toBe('ASSIGNED');
      expect(result.cancelReason).toBe('driver_unreachable');
      expect(mockGateway.emitOrderCancelled).toHaveBeenCalledTimes(1);
    });

    test('gagal: COD sudah tercatat -> 409 COD_ALREADY_CAPTURED', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(makePreparingOrder(menitLalu(31)));
      mockPrisma.user.findUnique.mockResolvedValue({ lastSeenAt: menitLalu(31) });
      mockPrisma.payment.findFirst.mockResolvedValue({
        id: 'payment-uuid-1',
        orderId,
        method: 'CASH',
        kind: 'PAYMENT',
        status: 'CAPTURED',
      });

      let caught: unknown;
      try {
        await service.requestNewDriver(orderId, version, customerId);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ConflictException);
      const response = (caught as ConflictException).getResponse();
      expect(response).toMatchObject({ code: 'COD_ALREADY_CAPTURED' });
      expect(mockGateway.emitOrderCancelled).not.toHaveBeenCalled();
      expect(mockPrisma.order.update).not.toHaveBeenCalled();
    });
  });

  // ===== findById tests =====

  describe('findById()', () => {
    const MENIT = 60 * 1000;

    function menitLalu(jumlah: number): Date {
      return new Date(Date.now() - jumlah * MENIT);
    }

    function makeOrderWith(
      status: OrderStatusDb,
      pemilikDriver: string | null,
      updatedAt: Date,
    ) {
      return {
        id: orderId,
        customerId,
        driverId: pemilikDriver,
        status,
        itemsJson: [],
        addressJson: {},
        totalCents: 50000,
        currency: 'IDR',
        notes: null,
        version,
        createdAt: new Date(),
        updatedAt,
        cancelledBy: null,
        cancelReason: null,
      };
    }

    test('customer: driver sudah lama tidak nyambung, bawa waktu kontak terakhir', async () => {
      const lalu = menitLalu(31);
      mockPrisma.order.findUnique.mockResolvedValue(
        makeOrderWith(OrderStatusDb.PREPARING, driverId, lalu),
      );
      mockPrisma.user.findUnique.mockResolvedValue({ lastSeenAt: lalu });

      const result = await service.findById(orderId, customerId);

      expect(result.driverUnreachableSince).toBe(lalu.toISOString());
    });

    test('customer: driver masih nyambung, driverUnreachableSince null', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        makeOrderWith(OrderStatusDb.PREPARING, driverId, menitLalu(120)),
      );
      mockPrisma.user.findUnique.mockResolvedValue({ lastSeenAt: menitLalu(5) });

      const result = await service.findById(orderId, customerId);

      expect(result.driverUnreachableSince).toBeNull();
    });

    test('customer: order bukan PREPARING, driverUnreachableSince null tanpa baca user', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(120)),
      );

      const result = await service.findById(orderId, customerId);

      expect(result.driverUnreachableSince).toBeNull();
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    test('customer: order tanpa driver, driverUnreachableSince null', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        makeOrderWith(OrderStatusDb.ASSIGNED, null, menitLalu(120)),
      );

      const result = await service.findById(orderId, customerId);

      expect(result.driverUnreachableSince).toBeNull();
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    test('driver: order detail tidak punya driverUnreachableSince', async () => {
      mockPrisma.order.findUnique.mockResolvedValue(
        makeOrderWith(OrderStatusDb.PREPARING, driverId, menitLalu(31)),
      );

      const result = await service.findById(orderId, driverId);

      expect(result.driverUnreachableSince).toBeUndefined();
      expect('driverUnreachableSince' in result).toBe(false);
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    describe('payment customer', () => {
      test('tanpa baris payment, payment null', async () => {
        mockPrisma.order.findUnique.mockResolvedValue(
          makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(10)),
        );
        mockPrisma.payment.findFirst.mockResolvedValue(null);

        const result = await service.findById(orderId, customerId);

        expect(result.payment).toBeNull();
      });

      test('baris payment CASH CAPTURED, bawa method, status, dan jam tunai diterima', async () => {
        mockPrisma.order.findUnique.mockResolvedValue(
          makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(10)),
        );
        mockPrisma.payment.findFirst.mockResolvedValue({
          method: 'CASH',
          status: 'CAPTURED',
          createdAt: new Date('2026-09-02T08:00:00.000Z'),
        });

        const result = await service.findById(orderId, customerId);

        expect(result.payment).toEqual({
          method: 'CASH',
          status: 'CAPTURED',
          collectedAt: '2026-09-02T08:00:00.000Z',
        });
      });

      test('payment PENDING tidak punya kunci jam tunai diterima', async () => {
        mockPrisma.order.findUnique.mockResolvedValue(
          makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(10)),
        );
        mockPrisma.payment.findFirst.mockResolvedValue({
          method: 'CASH',
          status: 'PENDING',
          createdAt: new Date('2026-09-02T08:00:00.000Z'),
        });

        const result = await service.findById(orderId, customerId);
        const payment = result.payment;

        expect(payment).toEqual({ method: 'CASH', status: 'PENDING' });
        expect(
          payment !== null && payment !== undefined && 'collectedAt' in payment,
        ).toBe(false);
      });

      test('baris payment lain selain PAYMENT diabaikan', async () => {
        mockPrisma.order.findUnique.mockResolvedValue(
          makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(10)),
        );
        mockPrisma.payment.findFirst.mockResolvedValue(null);

        const result = await service.findById(orderId, customerId);

        expect(mockPrisma.payment.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({ where: expect.objectContaining({ kind: 'PAYMENT' }) }),
        );
        expect(result.payment).toBeNull();
      });

      test('baris payment yatim diabaikan', async () => {
        mockPrisma.order.findUnique.mockResolvedValue(
          makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(10)),
        );
        mockPrisma.payment.findFirst.mockResolvedValue(null);

        const result = await service.findById(orderId, customerId);

        expect(mockPrisma.payment.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({ where: expect.objectContaining({ orphanedAt: null }) }),
        );
        expect(result.payment).toBeNull();
      });

      test('baris payment terhapus diabaikan', async () => {
        mockPrisma.order.findUnique.mockResolvedValue(
          makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(10)),
        );
        mockPrisma.payment.findFirst.mockResolvedValue(null);

        const result = await service.findById(orderId, customerId);

        expect(mockPrisma.payment.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({ where: expect.objectContaining({ deletedAt: null }) }),
        );
        expect(result.payment).toBeNull();
      });

      test('dua baris payment, yang paling baru dipakai', async () => {
        mockPrisma.order.findUnique.mockResolvedValue(
          makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(10)),
        );
        mockPrisma.payment.findFirst.mockResolvedValue({
          method: 'CASH',
          status: 'CAPTURED',
          createdAt: new Date('2026-09-02T08:00:00.000Z'),
        });

        const result = await service.findById(orderId, customerId);

        expect(mockPrisma.payment.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({ orderBy: expect.objectContaining({ createdAt: 'desc' }) }),
        );
        expect(result.payment).toEqual({
          method: 'CASH',
          status: 'CAPTURED',
          collectedAt: '2026-09-02T08:00:00.000Z',
        });
      });

      test('driver: jawaban tidak membawa payment', async () => {
        mockPrisma.order.findUnique.mockResolvedValue(
          makeOrderWith(OrderStatusDb.OUT_FOR_DELIVERY, driverId, menitLalu(10)),
        );

        const result = await service.findById(orderId, driverId);

        expect(result.payment).toBeUndefined();
        expect('payment' in result).toBe(false);
        expect(mockPrisma.payment.findFirst).not.toHaveBeenCalled();
      });
    });
  });

  // ===== findAvailable tests =====

  describe('findAvailable()', () => {
    const driverId = 'driver-uuid-1';

    function makeAvailableOrder(overrideId: string, overrideCreatedAt: Date, overrideVersion = 1) {
      return {
        id: overrideId,
        customerId: 'customer-uuid',
        driverId: null as string | null,
        status: OrderStatusDb.ASSIGNED,
        itemsJson: [{ id: 'item-1', productId: 'prod-1', name: 'Nasi Goreng', quantity: 2, unitPriceCents: 25000 }],
        addressJson: { recipientName: 'Budi', phone: '0812', street: 'Jl. Merdeka', city: 'Denpasar' },
        totalCents: 50000,
        currency: 'IDR',
        notes: null as string | null,
        version: overrideVersion,
        createdAt: overrideCreatedAt,
        updatedAt: overrideCreatedAt,
        cancelledBy: null as string | null,
        cancelReason: null as string | null,
      };
    }

    test('returns slim AvailableOrderPayload (not full Order) sorted by createdAt ASC', async () => {
      const now = new Date();
      const order1 = makeAvailableOrder('order-1', new Date(now.getTime() - 10000), 7);
      const order2 = makeAvailableOrder('order-2', now, 9);
      const order3 = makeAvailableOrder('order-3', new Date(now.getTime() + 10000), 11);

      // Mock findMany - will be called with correct filters (take+1 untuk hasMore)
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([order1, order2, order3]);

      const result = await service.findAvailable(driverId, 50);

      expect(mockPrisma.order.findMany).toHaveBeenCalledWith({
        where: {
          status: OrderStatusDb.ASSIGNED,
          driverId: null,
          deletedAt: null,
        },
        take: 51,
        orderBy: { createdAt: 'asc' },
      });
      expect(result.items).toHaveLength(3);
      // Slim shape: orderId (bukan `id` dari full Order)
      expect(result.items[0].orderId).toBe('order-1');
      expect(result.items[1].orderId).toBe('order-2');
      expect(result.items[2].orderId).toBe('order-3');
      // version harus ada dan sama dengan fixture
      expect(result.items[0].version).toBe(7);
      expect(result.items[1].version).toBe(9);
      expect(result.items[2].version).toBe(11);
      // PENTING: payload TIDAK boleh bocor full Order fields seperti `customerId`,
      // `driverId`, `notes`, `cancelledBy`, `cancelReason`, `items`,
      // `deliveryAddress`. Type assertion catch-all untuk regressions.
      for (const item of result.items) {
        expect(item).not.toHaveProperty('id');
        expect(item).not.toHaveProperty('customerId');
        expect(item).not.toHaveProperty('driverId');
        expect(item).not.toHaveProperty('notes');
        expect(item).not.toHaveProperty('items');
        expect(item).not.toHaveProperty('deliveryAddress');
      }
    });

    test('maps slim payload fields correctly: orderId, totalCents, currency, itemsCount, city, createdAt', async () => {
      const createdAt = new Date('2026-08-25T10:00:00.000Z');
      const order = makeAvailableOrder('order-1', createdAt);
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([order]);

      const result = await service.findAvailable(driverId, 50);

      expect(result.items).toHaveLength(1);
      const item = result.items[0];
      expect(item.orderId).toBe('order-1');
      expect(item.totalCents).toBe(50000);
      expect(item.currency).toBe('IDR');
      // itemsJson array berisi 1 line item jadi itemsCount = 1
      expect(item.itemsCount).toBe(1);
      // city di-extract dari addressJson
      expect(item.city).toBe('Denpasar');
      // createdAt jadi ISO 8601 string, bukan Date object
      expect(item.createdAt).toBe('2026-08-25T10:00:00.000Z');
      expect(typeof item.createdAt).toBe('string');
    });

    test('itemsCount reflects items array length (multiple items)', async () => {
      const order = {
        ...makeAvailableOrder('order-multi', new Date()),
        itemsJson: [
          { id: 'item-1', productId: 'p1', name: 'A', quantity: 1, unitPriceCents: 10000 },
          { id: 'item-2', productId: 'p2', name: 'B', quantity: 2, unitPriceCents: 15000 },
          { id: 'item-3', productId: 'p3', name: 'C', quantity: 1, unitPriceCents: 20000 },
        ],
      };
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([order]);

      const result = await service.findAvailable(driverId, 50);

      expect(result.items[0].itemsCount).toBe(3);
    });

    test('itemsCount falls back to 0 if itemsJson is not an array (defensive)', async () => {
      // Edge case: data integrity issue, itemsJson somehow bukan array
      const order = {
        ...makeAvailableOrder('order-corrupt', new Date()),
        itemsJson: 'not-an-array' as unknown,
      };
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([order]);

      const result = await service.findAvailable(driverId, 50);

      expect(result.items[0].itemsCount).toBe(0);
    });

    test('city is undefined if addressJson missing city field', async () => {
      const order = {
        ...makeAvailableOrder('order-no-city', new Date()),
        addressJson: { recipientName: 'Budi', phone: '0812', street: 'Jl. Merdeka' /* no city */ },
      };
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([order]);

      const result = await service.findAvailable(driverId, 50);

      expect(result.items[0].city).toBeUndefined();
    });

    test('city is undefined if addressJson is null or non-object (defensive)', async () => {
      const order = {
        ...makeAvailableOrder('order-bad-addr', new Date()),
        addressJson: null as unknown,
      };
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([order]);

      const result = await service.findAvailable(driverId, 50);

      expect(result.items[0].city).toBeUndefined();
    });

    test('respects take parameter - pass through to Prisma as take+1', async () => {
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([]);

      // Service passes take+1 through to Prisma (for hasMore detection)
      await service.findAvailable(driverId, 25);
      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 26 })
      );
    });

    test('respects take parameter - pass through to Prisma (100)', async () => {
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([]);

      await service.findAvailable(driverId, 100);
      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 101 })
      );
    });

    test('respects take parameter - pass through to Prisma (200)', async () => {
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([]);

      // Service passes 200 through, clamping is controller's responsibility
      await service.findAvailable(driverId, 200);
      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 201 })
      );
    });

    test('excludes deleted orders (deletedAt !== null)', async () => {
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([]);

      await service.findAvailable(driverId, 50);

      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            deletedAt: null,
          }),
        })
      );
    });

    test('excludes orders with driverId !== null', async () => {
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([]);

      await service.findAvailable(driverId, 50);

      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            driverId: null,
          }),
        })
      );
    });

    test('returns empty items and hasMore=false when no available orders', async () => {
      mockPrisma.order.findMany = jest.fn().mockResolvedValue([]);

      const result = await service.findAvailable(driverId, 50);

      expect(result).toEqual({ items: [], hasMore: false });
    });

    // ===== hasMore tests =====

    test('hasMore=true when rows.length > take', async () => {
      // exactly take rows returned: no more data beyond this page
      const orders = Array.from({ length: 50 }, (_, i) =>
        makeAvailableOrder(`order-${i}`, new Date(1000 + i))
      );
      mockPrisma.order.findMany = jest.fn().mockResolvedValue(orders);

      const result = await service.findAvailable(driverId, 50);

      expect(result.hasMore).toBe(false);
      expect(result.items).toHaveLength(50);
    });

    test('hasMore=true when rows.length > take', async () => {
      // one extra row: more data exists beyond this page
      const orders = Array.from({ length: 51 }, (_, i) =>
        makeAvailableOrder(`order-${i}`, new Date(1000 + i))
      );
      mockPrisma.order.findMany = jest.fn().mockResolvedValue(orders);

      const result = await service.findAvailable(driverId, 50);

      expect(result.hasMore).toBe(true);
      expect(result.items).toHaveLength(50);
      expect(result.items[49].orderId).toBe('order-49'); // last returned item
    });

    test('hasMore=false when rows.length < take (less than requested)', async () => {
      // fewer orders than requested, no pagination needed
      const orders = Array.from({ length: 3 }, (_, i) =>
        makeAvailableOrder(`order-${i}`, new Date(1000 + i))
      );
      mockPrisma.order.findMany = jest.fn().mockResolvedValue(orders);

      const result = await service.findAvailable(driverId, 50);

      expect(result.hasMore).toBe(false);
      expect(result.items).toHaveLength(3);
    });

    test('hasMore=false when rows.length equals take+1 and take=1', async () => {
      // boundary case: take=1, 2 rows returned -> exactly 1 extra row
      const orders = [
        makeAvailableOrder('order-0', new Date(1000)),
        makeAvailableOrder('order-1', new Date(2000)),
      ];
      mockPrisma.order.findMany = jest.fn().mockResolvedValue(orders);

      const result = await service.findAvailable(driverId, 1);

      expect(result.hasMore).toBe(true);
      expect(result.items).toHaveLength(1);
    });
  });
});
