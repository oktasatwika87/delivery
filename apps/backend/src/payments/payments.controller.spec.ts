/**
 * Unit tests untuk PaymentsController: hanya driver yang boleh mencatat COD
 * dan melaporkan COD yatim.
 */

import { Test, type TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';

import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { UserRole } from '@delivery/shared';

describe('PaymentsController', () => {
  let controller: PaymentsController;
  let mockService: { collectCod: jest.Mock; flagOrphanedCod: jest.Mock };

  const orderId = 'order-uuid-123';
  const driverId = 'driver-uuid';
  const customerId = 'customer-uuid';
  const body = { idempotencyKey: 'cod:idem-key-123-0000-4000-a000-000000000000' };
  const payment = { id: 'payment-uuid' };

  beforeEach(async () => {
    mockService = {
      collectCod: jest.fn().mockResolvedValue(payment),
      flagOrphanedCod: jest.fn().mockResolvedValue(payment),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [{ provide: PaymentsService, useValue: mockService }],
    }).compile();

    controller = module.get<PaymentsController>(PaymentsController);
  });

  // Penolakannya dilempar langsung, bukan lewat promise, jadi dibungkus fungsi.
  describe('collectCod()', () => {
    test('customer ditolak 403, service tidak dipanggil', () => {
      const catat = () => controller.collectCod(orderId, body, customerId, UserRole.CUSTOMER);

      expect(catat).toThrow(ForbiddenException);
      expect(catat).toThrow('Hanya driver yang bisa mencatat COD');
      expect(mockService.collectCod).not.toHaveBeenCalled();
    });

    test('driver diteruskan ke service', async () => {
      const hasil = await controller.collectCod(orderId, body, driverId, UserRole.DRIVER);

      expect(hasil).toBe(payment);
      expect(mockService.collectCod).toHaveBeenCalledWith(orderId, driverId, body.idempotencyKey);
    });
  });

  describe('flagOrphaned()', () => {
    test('customer ditolak 403, service tidak dipanggil', () => {
      const lapor = () => controller.flagOrphaned(orderId, body, customerId, UserRole.CUSTOMER);

      expect(lapor).toThrow(ForbiddenException);
      expect(lapor).toThrow('Hanya driver yang bisa melaporkan COD yatim');
      expect(mockService.flagOrphanedCod).not.toHaveBeenCalled();
    });

    test('driver diteruskan ke service', async () => {
      const hasil = await controller.flagOrphaned(orderId, body, driverId, UserRole.DRIVER);

      expect(hasil).toBe(payment);
      expect(mockService.flagOrphanedCod).toHaveBeenCalledWith(
        orderId,
        driverId,
        body.idempotencyKey,
      );
    });
  });
});
