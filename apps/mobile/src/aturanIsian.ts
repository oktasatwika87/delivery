/**
 * Aturan isian formulir.
 *
 * Semua fungsi di sini murni, jadi bisa dipakai layar, tes, dan dipakai lagi
 * di tempat lain tanpa berubah perilakunya. Pesan galat memakai bahasa yang
 * sama dengan pesan galat backend.
 */

import { PANJANG_MINIMAL_KATA_SANDI, POLA_NOMOR_HP } from '@delivery/shared';

/** Pesan galat nomor HP. */
const HP_WAJIB = 'Nomor HP wajib diisi';
const HP_POLANYA = 'Nomor HP diawali 08, 10 sampai 13 angka';
/** Pesan galat kata sandi. */
const SANDI_WAJIB = 'Kata sandi wajib diisi';
const SANDI_MINIMAL = 'Kata sandi minimal 8 karakter';

/** Buang spasi dan tanda hubung dari nomor HP. */
export function bersihkanNomorHp(teks: string): string {
  return teks.replace(/[\s-]/g, '');
}

/**
 * Periksa nomor HP.
 *
 * Kembalikan pesan galat, atau null kalau nomornya benar.
 */
export function cekNomorHp(teks: string): string | null {
  if (teks.trim() === '') {
    return HP_WAJIB;
  }
  if (!POLA_NOMOR_HP.test(bersihkanNomorHp(teks))) {
    return HP_POLANYA;
  }
  return null;
}

/**
 * Periksa kata sandi.
 *
 * Panjang dihitung apa adanya, spasi ikut dihitung, sama dengan aturan
 * backend.
 */
export function cekKataSandi(teks: string): string | null {
  if (teks.length === 0) {
    return SANDI_WAJIB;
  }
  if (teks.length < PANJANG_MINIMAL_KATA_SANDI) {
    return SANDI_MINIMAL;
  }
  return null;
}

/** Periksa kolom yang wajib diisi. Kosong setelah trim dianggap kosong. */
export function cekWajibIsi(teks: string, pesan: string): string | null {
  return teks.trim() === '' ? pesan : null;
}

export interface TampilanKolomParams {
  /** Pesan galat kolom, null kalau kolomnya benar. */
  pesan: string | null;
  /** Isi kolom apa adanya, tanpa dipangkas. */
  isi: string;
  /** Kolom pernah ditinggalkan pengguna. */
  disentuh: boolean;
  /** Formulir sudah dikirim dan gagal. */
  dikirim: boolean;
  /** Isi kolom memenuhi aturan, jadi tandanya benar ditampilkan. */
  adaTandaBenar: boolean;
}

export interface TampilanKolom {
  /** Pesan galat yang perlu ditampilkan, kalau ada. */
  galat?: string;
  /** Tanda benar perlu ditampilkan. */
  benar: boolean;
}

/**
 * Tentukan apa yang tampil di sebuah kolom.
 *
 * Galat baru tampil setelah kolom ditinggalkan dengan isi, atau setelah
 * formulir dikirim. Tanda benar hanya tampil kalau kolomnya tidak bermasalah.
 */
export function tampilanKolom({
  pesan,
  isi,
  disentuh,
  dikirim,
  adaTandaBenar,
}: TampilanKolomParams): TampilanKolom {
  const tampilGalat = pesan !== null && ((disentuh && isi.length > 0) || dikirim);
  return {
    galat: tampilGalat ? pesan : undefined,
    benar: pesan === null && adaTandaBenar,
  };
}
