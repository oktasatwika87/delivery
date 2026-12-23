/**
 * Unit tests untuk ChatGateway
 *
 * JWT diverifikasi di middleware namespace (lihat auth/socket-auth.ts)
 * yang dipasang lewat afterInit. handleConnection tinggal membaca
 * userId dari socket.data, lalu memasukkan socket ke ruang pribadi user.
 *
 * Field test untuk handleSendMessage menggunakan pendekatan DI mock NestJS.
 * Perilaku emitNewMessage (created=true) diuji di chat.controller.spec.ts
 * karena ChatController memanggil ChatGateway.emitNewMessage secara langsung.
 */

import { Test, type TestingModule } from '@nestjs/testing';
import { Server } from 'socket.io';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import { JwtService } from '@nestjs/jwt';

describe('ChatGateway', () => {
  let gateway: ChatGateway;
  let mockSend: jest.Mock;
  let mockValidateRoomAccess: jest.Mock;
  let emitNewMessageSpy: jest.SpyInstance;
  let toMock: jest.Mock;
  let emitMock: jest.Mock;
  let useMock: jest.Mock;
  let inMock: jest.Mock;
  let exceptMock: jest.Mock;
  let socketsLeaveMock: jest.Mock;

  const orderId = '11111111-1111-4111-8111-111111111111';
  const userId = '22222222-2222-4222-8222-222222222222';
  const customerId = '33333333-3333-4333-8333-333333333333';

  beforeEach(async () => {
    mockSend = jest.fn();
    mockValidateRoomAccess = jest.fn();
    const mockChatService = {
      send: mockSend,
      validateRoomAccess: mockValidateRoomAccess,
    };

    // Mock server: to() mengembalikan objek dengan emit() mock
    emitMock = jest.fn();
    toMock = jest.fn().mockReturnValue({ emit: emitMock });
    useMock = jest.fn();
    // in() mengembalikan objek dengan except(), except() mengembalikan objek
    // dengan socketsLeave()
    socketsLeaveMock = jest.fn();
    exceptMock = jest.fn().mockReturnValue({ socketsLeave: socketsLeaveMock });
    inMock = jest.fn().mockReturnValue({ except: exceptMock });
    const mockServer = { to: toMock, use: useMock, in: inMock };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatGateway,
        { provide: ChatService, useValue: mockChatService },
        { provide: JwtService, useValue: { verify: jest.fn() } },
        { provide: Server, useValue: mockServer },
      ],
    }).compile();

    gateway = module.get<ChatGateway>(ChatGateway);
    // Override server yang di-assign NestJS dengan mock yang bisa kita akses
    gateway.server = mockServer;
    // Simpan referensi ke fungsi asli sebelum dispy supaya bisa dipanggil
    // tanpa infinite recursion
    const realEmitNewMessage = gateway.emitNewMessage;
    emitNewMessageSpy = jest.spyOn(gateway, 'emitNewMessage').mockImplementation(
      (msg: Parameters<typeof realEmitNewMessage>[0]) => realEmitNewMessage.call(gateway, msg),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('afterInit', () => {
    test('memasang middleware lewat server.use tepat sekali', () => {
      const namespace = { use: jest.fn() };

      gateway.afterInit(namespace);

      expect(namespace.use).toHaveBeenCalledTimes(1);
      expect(typeof namespace.use.mock.calls[0][0]).toBe('function');
    });
  });

  describe('handleConnection', () => {
    test('data.userId ada: socket tidak diputus dan masuk ruang pribadi user', async () => {
      const mockClient = {
        id: 'socket-1',
        data: { userId },
        disconnect: jest.fn(),
        join: jest.fn(),
      };

      await gateway.handleConnection(
        mockClient as Parameters<typeof gateway.handleConnection>[0],
      );

      expect(mockClient.disconnect).not.toHaveBeenCalled();
      expect(mockClient.join).toHaveBeenCalledTimes(1);
      expect(mockClient.join).toHaveBeenCalledWith(`user:${userId}`);
    });

    test('tanpa data.userId: socket diputus dan tidak masuk ruang mana pun', async () => {
      const mockClient = {
        id: 'socket-2',
        data: {},
        disconnect: jest.fn(),
        join: jest.fn(),
      };

      await gateway.handleConnection(
        mockClient as Parameters<typeof gateway.handleConnection>[0],
      );

      expect(mockClient.disconnect).toHaveBeenCalled();
      expect(mockClient.join).not.toHaveBeenCalled();
    });

    test('data.userId string kosong: socket diputus dan tidak masuk ruang mana pun', async () => {
      const mockClient = {
        id: 'socket-3',
        data: { userId: '' },
        disconnect: jest.fn(),
        join: jest.fn(),
      };

      await gateway.handleConnection(
        mockClient as Parameters<typeof gateway.handleConnection>[0],
      );

      expect(mockClient.disconnect).toHaveBeenCalled();
      expect(mockClient.join).not.toHaveBeenCalled();
    });
  });

  describe('handleJoinRoom', () => {
    const roomId = '44444444-4444-4444-8444-444444444444';

    function makeClient() {
      return {
        data: { userId },
        join: jest.fn(),
        leave: jest.fn(),
      };
    }

    test('berhak di kedua cek: masuk room, balas sukses, tidak keluar', async () => {
      mockValidateRoomAccess.mockResolvedValue(undefined);
      const mockClient = makeClient();

      const r = await gateway.handleJoinRoom(
        mockClient as Parameters<typeof gateway.handleJoinRoom>[0],
        { roomId },
      );

      expect(r).toEqual({ success: true });
      expect(mockValidateRoomAccess).toHaveBeenCalledTimes(2);
      expect(mockClient.join).toHaveBeenCalledTimes(1);
      expect(mockClient.join).toHaveBeenCalledWith(roomId);
      expect(mockClient.leave).not.toHaveBeenCalled();
    });

    test('cek pertama ditolak: join tidak dipanggil', async () => {
      mockValidateRoomAccess.mockRejectedValue(new Error('Order ini bukan milik Anda'));
      const mockClient = makeClient();

      const r = await gateway.handleJoinRoom(
        mockClient as Parameters<typeof gateway.handleJoinRoom>[0],
        { roomId },
      );

      expect(r.success).toBe(false);
      expect(r.error).toBe('Order ini bukan milik Anda');
      expect(mockValidateRoomAccess).toHaveBeenCalledTimes(1);
      expect(mockClient.join).not.toHaveBeenCalled();
      expect(mockClient.leave).not.toHaveBeenCalled();
    });

    test('cek pertama lolos, cek kedua ditolak: keluar dari room lalu balas gagal', async () => {
      mockValidateRoomAccess
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('Order ini bukan milik Anda'));
      const mockClient = makeClient();

      const r = await gateway.handleJoinRoom(
        mockClient as Parameters<typeof gateway.handleJoinRoom>[0],
        { roomId },
      );

      expect(r.success).toBe(false);
      expect(r.error).toBe('Order ini bukan milik Anda');
      expect(mockClient.join).toHaveBeenCalledWith(roomId);
      expect(mockClient.leave).toHaveBeenCalledTimes(1);
      expect(mockClient.leave).toHaveBeenCalledWith(roomId);

      // Urutannya: cek pertama, join, cek kedua, leave
      const cekPertama = mockValidateRoomAccess.mock.invocationCallOrder[0];
      const join = mockClient.join.mock.invocationCallOrder[0];
      const cekKedua = mockValidateRoomAccess.mock.invocationCallOrder[1];
      const leave = mockClient.leave.mock.invocationCallOrder[0];
      expect(cekPertama).toBeLessThan(join);
      expect(join).toBeLessThan(cekKedua);
      expect(cekKedua).toBeLessThan(leave);
    });
  });

  describe('keluarkanSelainCustomer', () => {
    test('in, except, dan socketsLeave dipanggil dengan nilai yang benar', () => {
      gateway.keluarkanSelainCustomer(orderId, customerId);

      expect(inMock).toHaveBeenCalledTimes(1);
      expect(inMock).toHaveBeenCalledWith(orderId);
      expect(exceptMock).toHaveBeenCalledTimes(1);
      expect(exceptMock).toHaveBeenCalledWith(`user:${customerId}`);
      expect(socketsLeaveMock).toHaveBeenCalledTimes(1);
      expect(socketsLeaveMock).toHaveBeenCalledWith(orderId);
    });
  });

  describe('handleSendMessage', () => {
    test('ack {success: false, error} saat chatService.send throw', async () => {
      mockSend.mockRejectedValue(new Error('Order ini bukan milik Anda'));

      const mockClient = { data: { userId }, join: jest.fn() };
      const r = await gateway.handleSendMessage(mockClient as Parameters<typeof gateway.handleSendMessage>[0], {
        id: '33333333-3333-4333-8333-333333333333', roomId: orderId, body: 'Halo',
      });

      expect(r.success).toBe(false);
      expect(r.error).toBe('Order ini bukan milik Anda');
    });

    test('ack {success: false, error: Not authenticated} bila userId kosong', async () => {
      const mockClient = { data: {}, join: jest.fn() };
      const r = await gateway.handleSendMessage(mockClient as Parameters<typeof gateway.handleSendMessage>[0], {
        id: '33333333-3333-4333-8333-333333333333', roomId: orderId, body: 'Halo',
      });

      expect(r.success).toBe(false);
      expect(r.error).toBe('Not authenticated');
      expect(mockSend).not.toHaveBeenCalled();
    });

    test('created true: emitNewMessage dipanggil, ack {success:true,message}', async () => {
      const sentMessage = {
        id: '33333333-3333-4333-8333-333333333333',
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

      mockSend.mockResolvedValue({ message: sentMessage, created: true });

      const mockClient = { data: { userId }, join: jest.fn() };
      const r = await gateway.handleSendMessage(mockClient as Parameters<typeof gateway.handleSendMessage>[0], {
        id: '33333333-3333-4333-8333-333333333333', roomId: orderId, body: 'Halo',
      });

      expect(r.success).toBe(true);
      expect(r.message).toBe(sentMessage);
      expect(emitNewMessageSpy).toHaveBeenCalledTimes(1);
      expect(emitNewMessageSpy).toHaveBeenCalledWith(sentMessage);
      // Verifikasi server.to(roomId).emit('new_message', message) dipanggil
      expect(toMock).toHaveBeenCalledWith(orderId);
      expect(emitMock).toHaveBeenCalledTimes(1);
      expect(emitMock).toHaveBeenCalledWith('new_message', sentMessage);
    });

    test('created false: emitNewMessage tidak dipanggil, ack {success:true,message}', async () => {
      const existingMessage = {
        id: '33333333-3333-4333-8333-333333333333',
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

      mockSend.mockResolvedValue({ message: existingMessage, created: false });

      const mockClient = { data: { userId }, join: jest.fn() };
      const r = await gateway.handleSendMessage(mockClient as Parameters<typeof gateway.handleSendMessage>[0], {
        id: '33333333-3333-4333-8333-333333333333', roomId: orderId, body: 'Halo',
      });

      expect(r.success).toBe(true);
      expect(r.message).toBe(existingMessage);
      expect(emitNewMessageSpy).not.toHaveBeenCalled();
      // created=false: emit tidak dipanggil
      expect(toMock).not.toHaveBeenCalled();
      expect(emitMock).not.toHaveBeenCalled();
    });

    test('ditolak dan chatService.send tidak dipanggil saat roomId bukan UUID', async () => {
      const mockClient = { data: { userId }, join: jest.fn() };
      const r = await gateway.handleSendMessage(mockClient as Parameters<typeof gateway.handleSendMessage>[0], {
        id: '33333333-3333-4333-8333-333333333333', roomId: 'not-a-uuid', body: 'Halo',
      });

      expect(r.success).toBe(false);
      expect(typeof r.error).toBe('string');
      expect(mockSend).not.toHaveBeenCalled();
    });

    test('ditolak dan chatService.send tidak dipanggil saat body kosong', async () => {
      const mockClient = { data: { userId }, join: jest.fn() };
      const r = await gateway.handleSendMessage(mockClient as Parameters<typeof gateway.handleSendMessage>[0], {
        id: '33333333-3333-4333-8333-333333333333', roomId: orderId, body: '',
      });

      expect(r.success).toBe(false);
      expect(typeof r.error).toBe('string');
      expect(mockSend).not.toHaveBeenCalled();
    });

    test('ditolak dan chatService.send tidak dipanggil saat ada field asing', async () => {
      const mockClient = { data: { userId }, join: jest.fn() };
      const r = await gateway.handleSendMessage(mockClient as Parameters<typeof gateway.handleSendMessage>[0], {
        id: '33333333-3333-4333-8333-333333333333',
        roomId: orderId,
        body: 'Halo',
        attackerField: 'oops',
      });

      expect(r.success).toBe(false);
      expect(typeof r.error).toBe('string');
      expect(mockSend).not.toHaveBeenCalled();
    });

    test('diterima saat payload persis dari app { id, roomId, body }', async () => {
      const sentMessage = {
        id: '33333333-3333-4333-8333-333333333333',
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

      mockSend.mockResolvedValue({ message: sentMessage, created: true });

      const mockClient = { data: { userId }, join: jest.fn() };
      const r = await gateway.handleSendMessage(mockClient as Parameters<typeof gateway.handleSendMessage>[0], {
        id: '33333333-3333-4333-8333-333333333333',
        roomId: orderId,
        body: 'Halo',
      });

      expect(r.success).toBe(true);
      expect(r.message).toBe(sentMessage);
      expect(mockSend).toHaveBeenCalledTimes(1);
    });
  });
});