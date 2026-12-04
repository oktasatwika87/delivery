/**
 * Angka dan perhitungan gambar kurir bersandar.
 *
 * Semua fungsi di sini dipakai di jalur UI, jadi semuanya worklet dan tidak
 * bergantung pada React. Semua angka dalam dp.
 *
 * Semua koordinat gambar dihitung dari kotak lingkaran, jadi kotak lingkaran
 * jadi titik nolnya dan kurir berdiri di kirinya.
 */

import { jepit } from '../customer/gerakGulir';
import { SUDUT_LENGAN_TURUN } from './RiderArt';

/** Kiri area gambar kurir dalam satuan viewBox. */
export const KIRI_KURIR = -50;
/** Atas area gambar kurir dalam satuan viewBox. */
export const ATAS_KURIR = -48;
/** Lebar gambar kurir. */
export const LEBAR_KURIR = 96;
/** Tinggi gambar kurir. */
export const TINGGI_KURIR = 156;
/** Area gambar kurir dalam satuan viewBox. */
export const VIEW_BOX_KURIR = '-50 -48 96 156';
/** Tebal garis gambar kurir. */
export const TEBAL_GARIS_KURIR = 6;
/** Sisi kotak gambar lengan, cukup buat lengan dan setengah tebal garis. */
export const SISI_LENGAN_KURIR = 64;

/** Titik putar lengan atas, yaitu bahu kurir. */
export const POROS_BAHU_KURIR = { x: -3, y: 2 };
/** Titik putar lengan bawah, yaitu siku kurir. */
export const POROS_SIKU_KURIR = { x: -31.5, y: -1 };

/** Kaki kurir yang bersilang. */
export const JALUR_KAKI_KURIR = 'M-12 44 L-18 104 M-12 44 C-15 68 -30 83 -33 104';
/** Badan kurir, dari pinggul ke bahu. */
export const JALUR_BADAN_KURIR = 'M-12 44 L-3 2';
/** Lengan kurir yang bertumpu di atas lingkaran. */
export const JALUR_LENGAN_DEPAN_KURIR = 'M-3 2 L18 9.2 C25 4.1 32 0.5 39 -1.8';
/** Lengan atas kurir, dari bahu ke siku. */
export const JALUR_LENGAN_ATAS_KURIR = 'M-3 2 L-31.5 -1';
/** Lengan bawah kurir, dari siku ke tangan. */
export const JALUR_LENGAN_BAWAH_KURIR = 'M-31.5 -1 L-34.5 -28';

/** Ruang kosong di atas lingkaran buat kepala kurir. */
export const LEBIH_ATAS_KURIR = 48;
/** Jarak kurir masih di belakang lingkaran waktu baru masuk. */
export const JARAK_MASUK_KURIR = 44;
/** Lama kurir masuk ke layar. */
export const DURASI_MASUK_KURIR = 450;
/** Sudut lengan kurir waktu tangannya di pinggang. */
export const SUDUT_LENGAN_PINGGANG = -51;
/** Sudut tangan kurir waktu tangannya di pinggang. */
export const SUDUT_TANGAN_PINGGANG = -150.2;

/**
 * Porsi waktu masuk sampai kurir kelihatan penuh.
 *
 * Empat puluh persen waktu masuk dipakai buat memunculkan kurir, sisanya
 * tinggal menggesernya ke tempatnya.
 */
const BAGIAN_TAMPIL = 0.4;

/**
 * Sudut lengan kurir.
 *
 * Lengan yang sudah turun dipakai buat pose tangan di pinggang. Lengan yang
 * terangkat tidak berputar, jadi tangannya melambai seperti biasa.
 */
export function sudutLenganKurir(lengan: number): number {
  'worklet';
  return (lengan / SUDUT_LENGAN_TURUN) * SUDUT_LENGAN_PINGGANG;
}

/**
 * Sudut tangan kurir.
 *
 * Lengan yang sudah turun memakai pose tangan di pinggang. Lengan yang
 * terangkat memakai sudut tangan yang diberikan, jadi tangannya melambai.
 */
export function sudutTanganKurir(lengan: number, tangan: number): number {
  'worklet';
  return tangan + (lengan / SUDUT_LENGAN_TURUN) * SUDUT_TANGAN_PINGGANG;
}

/**
 * Geser kurir dari belakang lingkaran ke tempatnya.
 *
 * Kemajuan nol berarti kurir masih di belakang lingkaran, jadi gesernya
 * sebesar jarak masuk. Kemajuan satu berarti kurir sudah di tempatnya.
 */
export function geserMasukKurir(masuk: number): number {
  'worklet';
  return (1 - masuk) * JARAK_MASUK_KURIR;
}

/** Seberapa terlihat kurir waktu masuk ke layar. */
export function opasitasMasukKurir(masuk: number): number {
  'worklet';
  return jepit(masuk / BAGIAN_TAMPIL);
}
