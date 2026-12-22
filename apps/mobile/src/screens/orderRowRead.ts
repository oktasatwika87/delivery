/**
 * Pembaca kolom baris order.
 *
 * Kolom dibaca lewat _getRaw, jadi pembaca ini bisa dipakai di mana saja
 * tanpa dekorator WatermelonDB aktif.
 */

import { OrderStatus } from '@delivery/shared';

import { type OrderModel } from '../db/models/OrderModel';

const ORDER_STATUS_VALUES: readonly string[] = Object.values(OrderStatus);

export function isOrderStatus(value: string): value is OrderStatus {
  return ORDER_STATUS_VALUES.includes(value);
}

export function readOrderStatus(row: OrderModel): OrderStatus {
  const raw = row._getRaw('status');
  if (typeof raw === 'string' && isOrderStatus(raw)) return raw;
  return OrderStatus.PENDING;
}

export function readTotalCents(row: OrderModel): number {
  const raw = row._getRaw('total_cents');
  return typeof raw === 'number' ? raw : 0;
}

export function readCurrency(row: OrderModel): string {
  const raw = row._getRaw('currency');
  return typeof raw === 'string' ? raw : '';
}

export function readWaktu(row: OrderModel, column: 'created_at' | 'updated_at'): number {
  const raw = row._getRaw(column);
  return typeof raw === 'number' ? raw : 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Bagian alamat order yang bisa ditampilkan di kartu. */
export interface AlamatBaris {
  street: string | null;
  city: string | null;
  postalCode: string | null;
}

// Alamat diambil dari address_json. JSON rusak dianggap objek kosong, jadi
// layar tetap bisa menampilkan kartu.
export function readAlamat(row: OrderModel): AlamatBaris {
  const raw = row._getRaw('address_json');
  if (typeof raw !== 'string' || raw.length === 0) {
    return { street: null, city: null, postalCode: null };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { street: null, city: null, postalCode: null };
  }
  if (!isRecord(parsed)) {
    return { street: null, city: null, postalCode: null };
  }
  const street = parsed.street;
  const city = parsed.city;
  const postalCode = parsed.postalCode;
  return {
    street: typeof street === 'string' && street.length > 0 ? street : null,
    city: typeof city === 'string' && city.length > 0 ? city : null,
    postalCode:
      typeof postalCode === 'string' && postalCode.length > 0 ? postalCode : null,
  };
}

/** Titik peta dari koordinat alamat. */
export interface TitikAlamat {
  lng: number;
  lat: number;
}

// Koordinat hanya dipakai kalau benar-benar dua angka, jadi alamat tanpa
// koordinat atau json rusak tidak bikin pin meleset.
export function readTitik(row: OrderModel): TitikAlamat | null {
  const raw = row._getRaw('address_json');
  if (typeof raw !== 'string' || raw.length === 0) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) {
    return null;
  }
  const koordinat = parsed.coordinates;
  if (!Array.isArray(koordinat) || koordinat.length !== 2) {
    return null;
  }
  const lng = koordinat[0];
  const lat = koordinat[1];
  if (typeof lng !== 'number' || typeof lat !== 'number') {
    return null;
  }
  return { lng, lat };
}
