/**
 * Buat baris pool baru untuk prepareCreateFromDirtyRaw.
 *
 * Isi baris (snake_case sesuai skema):
 *   id, _status, _changed, status, total_cents, currency, server_version,
 *   items_json, address_json, customer_id, driver_id, created_at, updated_at
 *
 * address_json hanya berisi kota dari server. Alamat lengkap dan daftar
 * barang baru datang dari respons Terima.
 *
 * Tidak mengakses database dan tidak memanggil Date.now(). Waktu sekarang
 * (nowMs) diberikan dari luar oleh fetchPool.
 */

import { type OrderModel } from '../db/models/OrderModel';
import { tandaiTersinkron } from '../db/tersinkron';

/**
 * Ubah teks ISO jadi milidetik. Hasilnya null kalau teksnya tidak valid.
 */
function parseIsoMsOrNull(value: unknown): number | null {
  if (typeof value === 'string' && value.length > 0) {
    const ms = Date.parse(value);
    if (!isNaN(ms)) return ms;
  }
  return null;
}

export interface PoolItem {
  orderId: string;
  totalCents: number;
  currency: string;
  city?: string;
  createdAt: string;
  version: number;
}

/**
 * Susun address_json untuk baris pool. Baris pool hanya boleh menyimpan
 * kota dari server, bukan alamat lengkap dan bukan barang. Kalau kota tidak
 * ada atau isinya cuma spasi, address_json jadi objek kosong.
 */
export function poolAddressJson(city: string | undefined): string {
  if (typeof city === 'string' && city.trim().length > 0) {
    return JSON.stringify({ city });
  }
  return '{}';
}

export function buildPoolRow(item: PoolItem, nowMs: number): Record<string, unknown> {
  const createdAtMs = parseIsoMsOrNull(item.createdAt) ?? nowMs;
  return {
    id: item.orderId,
    _status: 'synced',
    _changed: '',
    status: 'ASSIGNED',
    total_cents: item.totalCents,
    currency: item.currency,
    server_version: item.version,
    items_json: '[]',
    address_json: poolAddressJson(item.city),
    customer_id: '',
    driver_id: null,
    created_at: createdAtMs,
    updated_at: nowMs,
  };
}

/**
 * Perbarui baris yang sudah ada jadi baris pool dengan data server, dipanggil
 * di dalam prepareUpdate.
 *
 * Statusnya selalu ASSIGNED, karena daftar dari server hanya berisi order pool
 * dan tidak mengirim status. updated_at diisi WatermelonDB dengan waktu
 * sekarang. created_at dan customer_id tidak diubah.
 * last_conflict_* juga tidak, supaya banner dan kotak pemberitahuan tidak
 * hilang gara-gara daftar disegarkan.
 */
export function tulisKolomPool(baris: OrderModel, item: PoolItem): void {
  baris._setRaw('server_version', item.version);
  baris._setRaw('total_cents', item.totalCents);
  baris._setRaw('currency', item.currency);
  baris._setRaw('status', 'ASSIGNED');
  baris._setRaw('address_json', poolAddressJson(item.city));
  baris._setRaw('items_json', '[]');
  tandaiTersinkron(baris);
}
