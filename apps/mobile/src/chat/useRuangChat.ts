/**
 * Data chat untuk satu ruang.
 *
 * Hook ini mengurus semua sisi data chat: membaca pesan dari basis data
 * lokal, menjaga sambungan socket, dan mengirim pesan. Layar cuma memakainya.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Q } from '@nozbe/watermelondb';
import type { Database } from '@nozbe/watermelondb';
import reactNativeUUID from 'react-native-uuid';
import type { ChatMessage } from '@delivery/shared';

import { type ChatMessageModel } from '../db/models/ChatMessageModel';
import { type OrderModel } from '../db/models/OrderModel';
import { getCurrentUserId } from '../sync/session';
import { sendChatMessage } from '../sync/client';
import { chatSocket } from '../sync/socket';
import { syncCoordinator } from '../sync';
import { keadaanPesan } from './barisChat';
import type { KeadaanPesan, PesanChat } from './barisChat';

/**
 * Batas menunggu ack 'send_message'.
 *
 * Kalau ack tidak datang dalam batas ini, pesan dikirim lewat cadangan
 * dengan id yang sama, jadi server tidak mencatatnya dua kali.
 */
const BATAS_ACK_MS = 8000;

/** Isi ruang chat yang dikembalikan hook. */
export interface RuangChat {
  /** Pesan urut lama ke baru, atau null kalau datanya belum ada. */
  pesan: PesanChat[] | null;
  /** True kalau socket sedang tersambung. */
  tersambung: boolean;
  /** Kirim pesan ke ruang ini. */
  kirim: (isi: string) => Promise<void>;
}

/**
 * Bentuk pesan yang disimpan di state.
 *
 * Disalin dari baris basis data, bukan memakai modelnya langsung. Model
 * diubah di tempat, jadi daftar tidak tahu isinya berganti kalau yang
 * disimpan modelnya.
 */
interface BarisPesan {
  id: string;
  isi: string;
  senderId: string;
  keadaan: KeadaanPesan;
  waktuMs: number;
}

/**
 * Baca id customer order ini dari basis data lokal.
 *
 * Hasilnya null kalau baris ordernya tidak ada di HP ini, atau customernya
 * belum terisi.
 */
async function bacaCustomerId(
  database: Database,
  orderId: string,
): Promise<string | null> {
  try {
    const order = await database.get<OrderModel>('orders').find(orderId);
    return order.customerId || null;
  } catch {
    return null;
  }
}

export function useRuangChat(database: Database, roomId: string): RuangChat {
  const [baris, setBaris] = useState<BarisPesan[]>([]);
  const [sudahAdaData, setSudahAdaData] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  // Null selama belum dibaca, jadi pesan tidak sempat tampil dengan nama
  // pengirim yang salah.
  const [order, setOrder] = useState<{ customerId: string | null } | null>(null);
  const [tersambung, setTersambung] = useState(() => chatSocket.isConnected);

  useEffect(() => {
    getCurrentUserId().then(setUserId);
  }, []);

  // Id ruang chat sama dengan id ordernya. Customer order tidak pernah
  // berganti, jadi cukup dibaca sekali.
  useEffect(() => {
    let cancelled = false;
    void bacaCustomerId(database, roomId).then((customerId) => {
      if (!cancelled) setOrder({ customerId });
    });
    return () => {
      cancelled = true;
    };
  }, [database, roomId]);

  // Baca pesan dari basis data lokal.
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | null = null;

    const subscribe = async () => {
      try {
        const collection = database.get<ChatMessageModel>('chat_messages');
        // observeWithColumns status supaya perubahan status pesan (misal
        // PENDING_SEND jadi SENT) langsung digambar ulang.
        subscription = collection
          .query(Q.where('room_id', roomId), Q.sortBy('client_created_at', Q.asc))
          .observeWithColumns(['status'])
          .subscribe({
            next: (records) => {
              setBaris(
                records.map((record) => ({
                  id: record.id,
                  isi: record.body,
                  senderId: record.senderId,
                  keadaan: keadaanPesan(record.status),
                  waktuMs: record.clientCreatedAt,
                })),
              );
              setSudahAdaData(true);
            },
            error: (err) => {
              console.error('[Chat] observe error:', err);
              setSudahAdaData(true);
            },
          });
      } catch (err) {
        console.error('[Chat] setup error:', err);
        setSudahAdaData(true);
      }
    };

    subscribe();

    return () => {
      subscription?.unsubscribe();
    };
  }, [database, roomId]);

  // Sambungan socket: dengar statusnya, masuk ke ruang, dan terima pesan baru.
  useEffect(() => {
    let unsubNewMessage: (() => void) | null = null;
    let unsubConnect: (() => void) | null = null;
    let unsubDisconnect: (() => void) | null = null;
    let unsubConnectError: (() => void) | null = null;
    // Satu permintaan join_room per sambungan. Penandanya dikosongkan saat
    // socket putus, jadi sambungan berikutnya boleh meminta lagi.
    let sudahMintaJoin = false;
    let sudahMasukRoom = false;
    // Penjaga layar ditutup: kalau layar ditutup sebelum join_room selesai,
    // semua langkah setelah titik itu dilewati supaya tidak emit join_room
    // atau menarik data yang tidak lagi relevan.
    let cancelled = false;

    const mintaJoinRoom = async (): Promise<void> => {
      if (cancelled || sudahMintaJoin) return;
      sudahMintaJoin = true;

      try {
        const ack = await new Promise<{ success: boolean; error?: string }>((resolve) => {
          chatSocket.emitToServer(
            'join_room',
            { roomId },
            (response: { success: boolean; error?: string }) => {
              resolve(response);
            },
          );
        });

        if (cancelled) return;

        if (!ack.success) {
          console.warn('[Chat] join_room failed:', ack.error);
          return;
        }

        sudahMasukRoom = true;

        // Pesan yang datang selagi layar ditutup atau socket putus langsung
        // diambil, tidak menunggu sinkron berkala.
        try {
          await syncCoordinator.pullNow();
        } catch {
          // Tarikan gagal tidak apa-apa, sinkron berkala akan mencoba lagi.
        }
      } catch (err) {
        console.warn('[Chat] join_room error:', err);
      }
    };

    unsubConnect = chatSocket.on('connect', () => {
      setTersambung(true);
      // Sambungan baru, jadi ruang ini diminta sekali lagi.
      void mintaJoinRoom();
    });

    unsubDisconnect = chatSocket.on('disconnect', () => {
      setTersambung(false);
      // Sambungan berikutnya boleh meminta ruang ini lagi.
      sudahMintaJoin = false;
    });

    unsubConnectError = chatSocket.on('connect_error', () => {
      setTersambung(false);
    });

    // Pendengar pesan baru dipasang lebih dulu, jadi pesan tetap diterima
    // walau sambungan belum berhasil.
    unsubNewMessage = chatSocket.on<ChatMessage>('new_message', async (message) => {
      // Pesan dari ruang lain tidak boleh masuk ke ruang ini.
      if (message.roomId !== roomId) return;

      try {
        // Pencarian baris dan penulisannya berada di dalam satu write,
        // jadi tidak bertabrakan dengan tarikan sinkron yang menulis
        // pesan yang sama.
        await database.write(async () => {
          const collection = database.get<ChatMessageModel>('chat_messages');
          const ada = await collection.find(message.id).catch(() => null);

          if (ada) {
            // Pesan sudah ada di lokal, jadi statusnya saja yang diperbarui.
            const op = ada.prepareUpdate((r) => {
              r.status = 'SENT';
              // Setter di atas menandai baris jadi kotor, jadi _status dan
              // _changed ditulis paling akhir supaya sinkron tidak
              // mengirim ulang pesan ini.
              r._raw._status = 'synced';
              r._raw._changed = '';
            });
            await database.batch(op);
            return;
          }

          const waktu = new Date(message.clientCreatedAt).getTime();
          const prepared = collection.prepareCreateFromDirtyRaw({
            id: message.id,
            _status: 'synced',
            _changed: '',
            room_id: message.roomId,
            sender_id: message.senderId,
            body: message.body,
            attachment_json: null,
            status: 'SENT',
            client_created_at: waktu,
            server_created_at: message.serverCreatedAt
              ? new Date(message.serverCreatedAt).getTime()
              : null,
            server_version: message.version,
            deleted_at: null,
            failed_sync_attempts: 0,
            created_at: waktu,
            updated_at: waktu,
          });
          await database.batch(prepared);
        });
      } catch (err) {
        console.error('[Chat] new_message error:', err);
      }
    });

    // Socket bisa sudah tersambung sejak sesi dimulai, jadi event `connect`
    // tidak datang lagi untuk layar ini.
    setTersambung(chatSocket.isConnected);

    const mulaiSambungan = async (): Promise<void> => {
      if (chatSocket.isConnected) {
        await mintaJoinRoom();
        return;
      }

      try {
        await chatSocket.connect();
      } catch (err) {
        // Gagalnya sambungan cukup dicatat. Sambungan berikutnya mencoba
        // lagi lewat event connect.
        console.warn('[Chat] socket connect failed:', err);
        return;
      }

      // Layar sudah ditutup selagi menunggu connect, jadi emit join_room
      // setelah titik ini tidak dijalankan.
      if (cancelled) return;

      await mintaJoinRoom();
    };

    void mulaiSambungan();

    // Pembersihan: keluar dari room dan lepas semua pendengar.
    return () => {
      cancelled = true;
      unsubNewMessage?.();
      unsubConnect?.();
      unsubDisconnect?.();
      unsubConnectError?.();

      if (sudahMasukRoom) {
        chatSocket.emitToServer('leave_room', { roomId });
      }
    };
  }, [database, roomId]);

  /** Tandai pesan sudah terkirim di server. */
  const tandaiTerkirim = useCallback(
    async (idPesan: string, versi: number): Promise<void> => {
      try {
        const collection = database.get<ChatMessageModel>('chat_messages');
        const barisPesan = await collection.find(idPesan);
        await database.write(async () => {
          const op = barisPesan.prepareUpdate((r) => {
            r.status = 'SENT';
            r.serverVersion = versi;
            // Setter di atas menandai baris jadi kotor, jadi _status dan
            // _changed ditulis paling akhir supaya sinkron tidak
            // mengirim ulang pesan ini.
            r._raw._status = 'synced';
            r._raw._changed = '';
          });
          await database.batch(op);
        });
      } catch (err) {
        console.warn('[Chat] tandai terkirim gagal:', err);
      }
    },
    [database],
  );

  /** Kirim pesan: simpan lokal dulu, lalu coba socket, lalu cadangan REST. */
  const kirim = useCallback(
    async (isi: string): Promise<void> => {
      const teks = isi.trim();
      if (!teks || userId === null) return;

      const idPesan = reactNativeUUID.v4();
      const clientCreatedAt = Date.now();

      try {
        await database.write(async () => {
          const prepared = database
            .get<ChatMessageModel>('chat_messages')
            .prepareCreateFromDirtyRaw({
              id: idPesan,
              _status: 'created',
              _changed: '',
              room_id: roomId,
              sender_id: userId,
              body: teks,
              attachment_json: null,
              status: 'PENDING_SEND',
              client_created_at: clientCreatedAt,
              server_created_at: null,
              server_version: 0,
              deleted_at: null,
              failed_sync_attempts: 0,
              created_at: clientCreatedAt,
              updated_at: clientCreatedAt,
            });
          await database.batch(prepared);
        });
      } catch (err) {
        console.error('[Chat] simpan pesan gagal:', err);
        return;
      }

      if (chatSocket.isConnected) {
        try {
          const ack = await new Promise<{
            success: boolean;
            message?: ChatMessage;
            error?: string;
          }>((resolve) => {
            let selesai = false;
            const timer = setTimeout(() => {
              // Ack tidak datang dalam batas waktu, jadi jalurnya pindah ke
              // pengiriman cadangan.
              if (selesai) return;
              selesai = true;
              resolve({ success: false, error: 'ack lewat waktu' });
            }, BATAS_ACK_MS);

            chatSocket.emitToServer(
              'send_message',
              { id: idPesan, roomId, body: teks },
              (response: {
                success: boolean;
                message?: ChatMessage;
                error?: string;
              }) => {
                // Ack yang datang telat diabaikan, jalurnya sudah ke cadangan.
                if (selesai) return;
                selesai = true;
                clearTimeout(timer);
                resolve(response);
              },
            );
          });

          if (ack.success && ack.message) {
            await tandaiTerkirim(idPesan, ack.message.version);
            return;
          }
          console.warn('[Chat] ack kirim gagal:', ack.error);
        } catch (err) {
          console.warn('[Chat] kirim lewat socket gagal:', err);
        }
      } else {
        console.warn('[Chat] socket tidak tersambung, kirim lewat cadangan');
      }

      try {
        const response = await sendChatMessage({
          id: idPesan,
          roomId,
          body: teks,
          clientCreatedAt: new Date(clientCreatedAt).toISOString(),
        });
        await tandaiTerkirim(idPesan, response.version);
      } catch (err) {
        console.warn('[Chat] kirim lewat cadangan gagal:', err);
      }
    },
    [database, roomId, tandaiTerkirim, userId],
  );

  const pesan = useMemo<PesanChat[] | null>(() => {
    if (!sudahAdaData || userId === null || order === null) return null;
    const { customerId } = order;
    // Di HP customer semua pesan lawan memang dari driver, jadi tidak dipilah.
    const pilahDriver = customerId !== null && customerId !== userId;
    return baris.map((item) => ({
      id: item.id,
      isi: item.isi,
      milikSendiri: item.senderId === userId,
      dariDriverSebelumnya:
        pilahDriver && item.senderId !== userId && item.senderId !== customerId,
      keadaan: item.keadaan,
      waktuMs: item.waktuMs,
    }));
  }, [baris, order, sudahAdaData, userId]);

  return { pesan, tersambung, kirim };
}
