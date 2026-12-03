/**
 * Angka dan perhitungan adegan jalan di dasar lembar status.
 *
 * Semua fungsi di sini dipakai di jalur UI, jadi semuanya worklet dan tidak
 * bergantung pada React. Semua angka dalam dp.
 */

import { halus, jepit } from '../customer/gerakGulir';
import { ukuranRider } from './RiderArt';

/** Lebar gambar pengendara di adegan ini. */
export const LEBAR_RIDER = 80;
/** Jarak sisa gulir yang dipakai adegan ini masuk ke layar. */
export const JARAK_MASUK = 160;
/** Jarak titik awal dan rumah dari tepi layar. */
export const TEPI = 24;
/** Jarak tepi luar roda depan ke dinding rumah waktu motor sudah berhenti. */
export const JARAK_RUMAH = 10;
/** Lebar gambar rumah. */
export const LEBAR_RUMAH = 34;
/** Ruang kosong di atas gambar, biar tidak menabrak tepi atas. */
export const RUANG_ATAS = 8;

/** Ukuran gambar pengendara di adegan ini. */
export const UKURAN_RIDER_ADEGAN = ukuranRider(LEBAR_RIDER);

/** Tinggi baris tempat rel dan motor. */
export const TINGGI_BARIS = UKURAN_RIDER_ADEGAN.tinggi + RUANG_ATAS;

/**
 * Porsi jalan yang sudah dilalui untuk satu langkah.
 *
 * Langkah satu belum jalan sama sekali, jadi tidak ada porsi. Langkah dua
 * sampai empat naiknya sama besar.
 */
export function fraksiRider(langkah: number): number | null {
  'worklet';
  if (langkah === 2) return 1 / 3;
  if (langkah === 3) return 2 / 3;
  if (langkah === 4) return 1;
  return null;
}

/**
 * Posisi akhir gambar pengendara untuk satu langkah.
 *
 * Yang dihitung adalah posisi tengah roda depan. Tepi luar roda depan harus
 * berjarak JARAK_RUMAH dari dinding rumah, jadi posisi tengahnya digeser
 * sebesar jari-jari roda ke kirinya. Nilainya adalah nilai geser RiderArt,
 * jadi posisi tengah roda depan dikurangi ujung roda depan di dalam gambar.
 * Kalau langkahnya belum punya porsi jalan, posisinya dikembalikan paling
 * kiri. Kalau lebar adegannya belum diketahui, posisinya juga dikembalikan
 * paling kiri, jadi motornya masih di luar layar.
 */
export function geserTujuan(langkah: number, lebarAdegan: number): number {
  'worklet';
  const fraksi = fraksiRider(langkah);
  if (fraksi === null) return -LEBAR_RIDER;
  if (lebarAdegan <= 0) return -LEBAR_RIDER;
  const kiriRumah = lebarAdegan - TEPI - LEBAR_RUMAH;
  const posisiRodaDepan =
    TEPI +
    (kiriRumah - JARAK_RUMAH - UKURAN_RIDER_ADEGAN.jariJariRoda - TEPI) * fraksi;
  return posisiRodaDepan - UKURAN_RIDER_ADEGAN.ujungRodaDepanX;
}

/**
 * Kemajuan adegan ini masuk ke layar.
 *
 * Nilainya diikat ke sisa jarak gulir sampai ujung isi. Adegan ini selalu
 * jadi anak terakhir lembar, jadi adegan terlihat penuh tepat di ujung
 * gulir. Sisa 160 dp atau lebih berarti adegan belum terlihat, jadi
 * kemajuannya nol, dan sisa nol berarti adegan sudah terlihat penuh.
 *
 * Kalau geraknya dikurangi atau tingginya belum diketahui, adegan ini
 * dianggap sudah terlihat.
 */
export function kemajuanMasuk(
  gulir: number,
  tinggiGulir: number,
  tinggiIsi: number,
  kurangiGerak: boolean,
): number {
  'worklet';
  if (kurangiGerak || tinggiGulir <= 0 || tinggiIsi <= 0) return 1;
  const sisa = tinggiIsi - tinggiGulir - gulir;
  return halus(jepit(1 - sisa / JARAK_MASUK));
}

/**
 * Posisi gambar pengendara dari kemajuan dan tujuan.
 *
 * Kemajuan nol berarti gambar masih di luar layar, jadi posisinya tetap di
 * kiri paling luar.
 */
export function geserRider(p: number, tujuan: number): number {
  'worklet';
  return -LEBAR_RIDER + (tujuan + LEBAR_RIDER) * p;
}

/**
 * Panjang garis biru yang sudah dilalui.
 *
 * Garis biru dihitung dari roda depan, jadi panjangnya tidak pernah negatif.
 */
export function panjangGarisBiru(geser: number): number {
  'worklet';
  return Math.max(0, geser + UKURAN_RIDER_ADEGAN.ujungRodaDepanX - TEPI);
}
