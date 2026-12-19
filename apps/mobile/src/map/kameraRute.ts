/**
 * Hitungan kotak dan tepi kamera rute.
 *
 * Kotak rute dipakai waktu kamera menampilkan seluruh garis, tepi rute
 * dipakai buat menjauhkan garis dari kartu dan pil di layar.
 */

import { size, space } from '../theme/tokens';

/** Titik rute dalam urutan lng lalu lat. */
export type TitikRute = [number, number];

/** Sudut kotak yang membungkus seluruh garis rute. */
export interface KotakRute {
  /** Sudut paling timur dan paling utara. */
  ne: TitikRute;
  /** Sudut paling barat dan paling selatan. */
  sw: TitikRute;
}

/** Ukuran kartu rute di layar, buat menghitung tepi kamera. */
export interface UkuranKartu {
  /** Tinggi kartu rute. */
  tinggiKartu: number;
  /** Jarak kartu rute dari bawah layar. */
  jarakKartu: number;
}

/** Tinggi pin tujuan, dipakai buat menyisakan ruang di tepi atas. */
const TINGGI_PIN = 44;

/**
 * Kotak yang membungkus seluruh titik garis rute.
 *
 * Kalau titiknya kurang dari dua, tidak ada kotak yang bisa dibentuk.
 */
export function kotakRute(geometri: readonly TitikRute[]): KotakRute | null {
  if (geometri.length < 2) return null;

  let minLng = Number.POSITIVE_INFINITY;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;

  for (const [lng, lat] of geometri) {
    if (lng < minLng) minLng = lng;
    if (lat < minLat) minLat = lat;
    if (lng > maxLng) maxLng = lng;
    if (lat > maxLat) maxLat = lat;
  }

  return { ne: [maxLng, maxLat], sw: [minLng, minLat] };
}

/**
 * Tepi kamera terhadap isi layar, urut atas, kanan, bawah, kiri.
 *
 * Atas menyisakan ruang buat pil status dan tinggi pin, bawah menjauhkan
 * garis dari kartu rute. Fungsi ini dipakai lagi oleh tombol lihat
 * seluruh rute.
 */
export function tepiRute({
  tinggiKartu,
  jarakKartu,
}: UkuranKartu): [number, number, number, number] {
  return [
    space[3] + size.status + space[3] + TINGGI_PIN,
    space[8] + space[4],
    jarakKartu + tinggiKartu + space[6],
    space[8] + space[4],
  ];
}

/**
 * Sudut dinormalkan ke rentang -180 sampai 180 derajat.
 *
 * Sudut peta bisa lebih besar dari 360 karena peta berputar, jadi nilainya
 * dulu dibungkus ke satu putaran penuh.
 */
function normalkanSudut(sudut: number): number {
  const satuPutaran = 360;
  const dibungkus = ((sudut + 180) % satuPutaran + satuPutaran) % satuPutaran;
  return dibungkus - 180;
}

/**
 * Peta sudah menghadap utara kalau sudutnya dekat nol.
 *
 * Satu derajat sudah dianggap tidak menghadap utara, karena jarum kompas
 * baru tegak waktu sudutnya benar-benar nol.
 */
export function menghadapUtara(heading: number): boolean {
  return Math.abs(normalkanSudut(heading)) < 1;
}

/**
 * Sudut tujuan yang paling dekat dengan sudut sekarang.
 *
 * Sudut yang beda kelipatan 360 dianggap sama saja, jadi jarum kompas
 * tidak berputar jauh waktu peta berputar dari 359 ke 1 derajat.
 */
export function sudutTerdekat(sekarang: number, tujuan: number): number {
  const satuPutaran = 360;
  const putaran = Math.round((sekarang - tujuan) / satuPutaran);
  return tujuan + putaran * satuPutaran;
}

/**
 * Jarak tombol bundar ke-urutan dari bawah layar.
 *
 * Urutan nol paling bawah, jadi tombol lain tidak bergeser waktu satu
 * tombol hilang.
 */
export function tombolKe(urutan: number, {
  tinggiKartu,
  jarakKartu,
}: UkuranKartu): number {
  return (
    jarakKartu +
    tinggiKartu +
    space[3] +
    urutan * (size.touch + space[3])
  );
}
