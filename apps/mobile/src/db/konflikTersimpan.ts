import type { Database } from '@nozbe/watermelondb';

import type { OrderModel } from './models/OrderModel';
import { tandaiTersinkron } from './tersinkron';

/** Alasan konflik yang dicatat ke baris order. */
export type AlasanKonflik =
  | 'released'
  | 'reassigned'
  | 'cancelled-by-server'
  | 'cancel-cod-captured'
  | 'cod-already-captured';

/**
 * Siapkan pencatatan konflik ke satu order, lalu tutup barisnya sebagai
 * tersinkron supaya kolom yang cuma ada di HP ini tidak ikut dikirim.
 *
 * 'released' dan 'reassigned' berarti order bukan milik driver lagi, jadi
 * driver_id dikosongkan supaya baris keluar dari Order Saya dan tombolnya
 * hilang. Kolom lain, termasuk updated_at, tidak berubah: jam itu dibaca
 * ringkasan hari ini sebagai jam order selesai, dan konflik bisa datang
 * sesudah ordernya selesai.
 */
export function siapkanCatatKonflik(order: OrderModel, alasan: AlasanKonflik): OrderModel {
  const updatedAt = order._getRaw('updated_at');
  return order.prepareUpdate((r) => {
    r._setRaw('last_conflict_reason', alasan);
    r._setRaw('last_conflict_at', Date.now());
    if (alasan === 'released' || alasan === 'reassigned') {
      r._setRaw('driver_id', null);
    }
    r._setRaw('updated_at', updatedAt);
    tandaiTersinkron(r);
  });
}

/**
 * Siapkan pengosongan last_conflict_reason dan last_conflict_at satu order.
 *
 * Hanya dua kolom itu yang berubah. prepareUpdate mengisi updated_at dengan
 * jam sekarang, padahal ringkasan hari ini membacanya sebagai jam order
 * selesai, jadi nilainya dikembalikan. Tanda sinkron juga dikembalikan,
 * karena kedua kolom ini cuma ada di HP.
 */
export function siapkanTutupKonflik(order: OrderModel): OrderModel {
  const { _status, _changed } = order._raw;
  const updatedAt = order._getRaw('updated_at');
  return order.prepareUpdate((r) => {
    r._setRaw('last_conflict_reason', null);
    r._setRaw('last_conflict_at', null);
    r._setRaw('updated_at', updatedAt);
    // Paling akhir, karena _setRaw menandai baris kotor.
    r._raw._status = _status;
    r._raw._changed = _changed;
  });
}

/**
 * Simpan bahwa konflik sebuah order sudah ditutup driver.
 *
 * waktuKonflik adalah last_conflict_at dari banner yang ditutup. Kalau di
 * baris sudah ada konflik yang lebih baru, konflik itu dibiarkan karena belum
 * dibaca.
 */
export async function tutupKonflikTersimpan(
  database: Database,
  orderId: string,
  waktuKonflik: number,
): Promise<void> {
  await database.write(async () => {
    const order = await database
      .get<OrderModel>('orders')
      .find(orderId)
      .catch(() => null);
    if (!order || order._getRaw('last_conflict_at') !== waktuKonflik) return;
    await database.batch(siapkanTutupKonflik(order));
  });
}
