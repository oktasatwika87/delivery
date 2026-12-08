/**
 * Jadwal gerak layar Masuk dan Daftar.
 *
 * Semua angka dalam milidetik. Jeda dihitung dari awal peristiwa, durasi
 * adalah lamanya gerak. Dipakai bersama supaya urutan gerak di layar masuk
 * dan layar daftar tidak berbeda lagi.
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
