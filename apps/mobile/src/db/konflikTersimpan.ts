import type { OrderModel } from './models/OrderModel';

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
