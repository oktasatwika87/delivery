/**
 * Jadwal gerak pembuka, layar Masuk, dan Daftar.
 *
 * Semua angka dalam milidetik. Jeda dihitung dari awal peristiwa, durasi
 * adalah lamanya gerak. Dipakai bersama supaya urutan gerak di pembuka,
 * layar masuk, dan layar daftar tidak berbeda lagi.
 */

import { motion } from '../theme/tokens';

/** Jeda dari awal peristiwa dan lamanya gerak. */
export interface WaktuGerak {
  jeda: number;
  durasi: number;
}

/** Layar Masuk dipasang, dihitung dari saat ruang layar terukur. */
export const JADWAL_MASUK_PERTAMA = {
  panel: { jeda: 0, durasi: motion.duration.panelTurun },
  logo: { jeda: 260, durasi: 260 },
  helm: 320,
  nama: { jeda: 340, durasi: motion.duration.enter },
  kalimat: { jeda: 440, durasi: motion.duration.pudarPelan },
  rute: { jeda: 250, durasi: motion.duration.gambarRute },
  cahaya: { jeda: 650, durasi: motion.duration.pudarPelan },
  pengendara: { jeda: 700, durasi: motion.duration.motorStep },
  angguk: 1600,
  lambai: 2100,
  form: 420,
} as const;

/** Pindah dari Masuk ke Daftar. */
export const JADWAL_KE_DAFTAR = {
  tinggi: { jeda: 0, durasi: 380 },
  pudar: { jeda: 0, durasi: motion.duration.fadeOut },
  pengendara: { jeda: 0, durasi: 380 },
  form: 150,
} as const;

/** Kembali dari Daftar ke Masuk. */
export const JADWAL_KE_MASUK = {
  tinggi: { jeda: 0, durasi: 380 },
  kalimat: { jeda: 0, durasi: motion.duration.fadeIn },
  rute: { jeda: 120, durasi: motion.duration.gambarRute },
  cahaya: { jeda: 450, durasi: motion.duration.pudarPelan },
  pengendara: { jeda: 150, durasi: motion.duration.motorStep },
  angguk: 1050,
  lambai: 1500,
  form: 150,
} as const;

/** Masuk berhasil. `selesai` = saat app diberi tahu. */
export const JADWAL_SUKSES_MASUK = {
  pengendara: { jeda: 700, durasi: 700 },
  form: { jeda: 1000, durasi: motion.duration.exit },
  selesai: 1400,
} as const;

/** Daftar berhasil. */
export const JADWAL_SUKSES_DAFTAR = {
  form: { jeda: 700, durasi: motion.duration.exit },
  selesai: 960,
} as const;

/**
 * Pembuka penuh, dipakai kalau belum ada sesi.
 *
 * Jadwalnya dihitung dari ukuran layar pertama. Garis biru ikut jadwal
 * pengendara, jadi panjangnya sampai bawah roda depan. `pergantian` = saat
 * pengendara mulai pergi.
 */
export const JADWAL_PEMBUKA_PENUH = {
  pengendara: { jeda: 200, durasi: motion.duration.motorStep },
  angguk: 1100,
  nama: { jeda: 1000, durasi: motion.duration.enter },
  kalimat: { jeda: 1250, durasi: motion.duration.pudarPelan },
  pergantian: 2000,
} as const;

/**
 * Pergantian pembuka ke layar berikutnya.
 *
 * Dihitung dari awal pergantian. `selesai` = saat LayarMasuk dipasang.
 */
export const JADWAL_PERGANTIAN = {
  pengendara: { jeda: 0, durasi: motion.duration.motorPergi },
  teks: { jeda: 0, durasi: motion.duration.exit },
  garis: { jeda: 200, durasi: motion.duration.exit },
  selesai: 680,
} as const;

/**
 * Pembuka pendek, dipakai kalau sesi sudah ada.
 *
 * `selesai` = saat beranda dipasang.
 */
export const JADWAL_PEMBUKA_PENDEK = {
  muncul: { jeda: 0, durasi: motion.duration.fadeIn },
  hilang: { jeda: 480, durasi: motion.duration.fadeOut },
  selesai: 600,
} as const;

/**
 * Lama logo dan nama diam saat gerakan dikurangi, per mode pembuka.
 */
export const LAMA_PEMBUKA_DIAM = {
  penuh: 1200,
  pendek: 600,
} as const;
