/**
 * Susunan beranda customer.
 *
 * Modul ini cuma menghitung kelompok order dari data order, tanpa efek
 * samping dan tanpa membaca jam sendiri, jadi aturannya bisa diuji langsung.
 *
 * Yang dihitung:
 *   - kartu utama beranda
 *   - kelompok order aktif selain kartu utama
 *   - kelompok order sebelumnya
 */

import { OrderStatus } from '@delivery/shared';

/**
 * Batas waktu order yang baru selesai masih jadi kartu utama.
 *
 * Order yang baru saja selesai masih layak jadi kartu utama karena status
 * akhirnya sempat terlihat, jadi penggunanya sempat tahu order itu sudah
 * beres.
 */
export const BATAS_BARU_SELESAI_MS = 15 * 60 * 1000;

/** Baris order yang dipakai untuk menyusun beranda. */
export interface BarisBeranda {
  id: string;
  status: OrderStatus;
  /** created_at dalam ms. */
  dibuatMs: number;
  /** updated_at dalam ms. */
  diubahMs: number;
}

/** Susunan beranda customer. */
export interface SusunanBeranda<T extends BarisBeranda> {
  aktif: T | null;
  aktifLain: T[];
  sebelumnya: T[];
}

/**
 * Order selesai berarti ordernya sudah beres.
 *
 * Order yang dibatalkan juga selesai, karena tidak ada lagi yang menunggu.
 */
export function orderSelesai(status: OrderStatus): boolean {
  return status === OrderStatus.DELIVERED || status === OrderStatus.CANCELLED;
}

/**
 * Urutan baris: dibuat paling baru dulu, seri diputus id naik.
 *
 * Aturan ini sama dengan urutan daftar order di layar driver, jadi kartu
 * beranda dan kartu daftar tidak memakai aturan berbeda.
 */
function bandingkanBaris(a: BarisBeranda, b: BarisBeranda): number {
  const selisihWaktu = b.dibuatMs - a.dibuatMs;
  if (selisihWaktu !== 0) return selisihWaktu;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/**
 * Susunan beranda dari daftar order.
 *
 * Order aktif didahulukan karena order yang selesai tidak boleh menutupi
 * order yang masih ditunggu, jadi kartu utamanya selalu order yang masih
 * jalan kalau ada.
 *
 * Kalau tidak ada order aktif, order yang baru selesai jadi kartu utama,
 * supaya status akhirnya sempat terlihat.
 */
export function susunBeranda<T extends BarisBeranda>(
  daftar: readonly T[],
  sekarangMs: number,
): SusunanBeranda<T> {
  const urut = [...daftar].sort(bandingkanBaris);

  const aktif = urut.find((row) => !orderSelesai(row.status)) ?? null;
  const baruSelesai =
    aktif === null
      ? (urut.find(
          (row) =>
            orderSelesai(row.status) && sekarangMs - row.diubahMs <= BATAS_BARU_SELESAI_MS,
        ) ?? null)
      : null;
  const utama = aktif ?? baruSelesai;

  const aktifLain: T[] = [];
  const sebelumnya: T[] = [];
  for (const row of urut) {
    if (row === utama) continue;
    if (!orderSelesai(row.status)) {
      aktifLain.push(row);
    } else {
      sebelumnya.push(row);
    }
  }

  return { aktif: utama, aktifLain, sebelumnya };
}
