/**
 * Huruf untuk tulisan nama jalan dan nama tempat di peta.
 *
 * Hurufnya ikut di app, bukan diambil dari server peta. MapLibre hanya
 * menggambar ubin kalau semua huruf yang dibutuhkannya sudah ada, jadi kalau
 * hurufnya di server dan gagal dimuat, jalannya ikut tidak tampil. Dengan huruf
 * ikut di app, nama jalan tetap terbaca tanpa sinyal.
 *
 * Alamat hurufnya sengaja tidak menyebut rentang huruf. MapLibre meminta huruf
 * per rentang dan membuang huruf di luar rentang itu, jadi satu berkas berisi
 * semua huruf dipakai untuk semua rentang.
 */

import { type Platform } from 'react-native';

/** Nama berkas huruf yang dipakai peta. */
export const HURUF_PETA = {
  sedang: 'PlusJakartaSans-Medium',
  tebal: 'PlusJakartaSans-SemiBold',
} as const;

/** Alamat berkas huruf, beda antara android dan ios. */
export function alamatHuruf(os: typeof Platform.OS): string {
  if (os === 'ios') return 'asset://{fontstack}.pbf';
  return 'asset://custom/{fontstack}.pbf';
}
