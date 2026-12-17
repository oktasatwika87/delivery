/**
 * Data wilayah peta offline.
 *
 * Tiga wilayah kerja kurir di Bali. Namanya dipakai sebagai nama paket di
 * HP, jadi paket yang sudah ada dari versi lama tetap dikenali.
 */

import type { Bounds } from './offlineStorage';

export interface WilayahPeta {
  /** Nama paket, sama dengan yang dipakai paket lama di HP. */
  nama: string;
  /** Nama yang tampil di layar. */
  label: string;
  /** Batas wilayah, urut sudut NE lalu SW. */
  bounds: Bounds;
}

export const WILAYAH_PETA: WilayahPeta[] = [
  {
    nama: 'denpasar',
    label: 'Denpasar',
    bounds: [
      [115.22, -8.63],
      [115.18, -8.67],
    ],
  },
  {
    nama: 'kuta-badung',
    label: 'Kuta',
    bounds: [
      [115.22, -8.69],
      [115.12, -8.75],
    ],
  },
  {
    nama: 'ubud',
    label: 'Ubud',
    bounds: [
      [115.31, -8.46],
      [115.21, -8.54],
    ],
  },
];

/**
 * Ubah ukuran berkas jadi teks yang enak dibaca.
 *
 * Kilobyte dibulatkan supaya tidak banyak angka di belakang koma, megabyte
 * pakai satu angka di belakang koma dengan tanda koma, supaya gaya teksnya
 * sama dengan bahasa sehari-hari.
 */
export function formatUkuran(byte: number): string {
  if (byte < 1024) return `${byte} B`;
  if (byte < 1024 * 1024) return `${Math.round(byte / 1024)} KB`;
  const megabyte = (byte / (1024 * 1024)).toFixed(1).replace('.', ',');
  return `${megabyte} MB`;
}
