/**
 * Gerak layar status yang mengikuti guliran.
 *
 * Semua fungsi di sini dipakai di UI thread, jadi semuanya worklet dan tidak
 * bergantung pada React. Angka yang dipakai ditulis sebagai konstanta, supaya
 * mudah diubah.
 */

/** Gulir sebelum badge judul mulai muncul. */
const AMBANG_PIL = 70;
/** Jarak gulir yang dipakai badge judul, dari ambang sampai penuh. */
const JARAK_PIL = 50;
/** Gulir sebelum judul lama mulai pudar. */
const AMBANG_JUDUL = 110;
/** Pengali jarak geser judul lama. */
const PENGALI_JUDUL = 0.45;
/** Gulir sebelum badge motor mulai tampil. */
const AMBANG_MOTOR = 0.5;
/** Pengali susut badge motor, jadi makin kecil saat garis penuh. */
const SUSUT_MOTOR = 1 / 3;
/** Skala badge motor saat gerakan dikurangi. */
const SKALA_MOTOR_KURANGI = 2 / 3;
/** Jarak rel bilah dari tepi kiri dan kanan. */
const PADDING_BILAH = 16;
/** Lebar area bilah yang dipakai badge motor. */
const LEBAR_BILAH = 32;

/** Ketinggian pusat garis di AppBar, diukur dari tepi atas area gulir. */
export const Y_BILAH = -3.5;

/**
 * Jarak gulir sampai keadaan ciut, waktu garis bilah jadi penuh.
 *
 * Keadaan ini dipakai sebagai titik jepit gulir, jadi harus selalu bisa
 * dicapai walau isinya pendek. Nilainya cuma dipakai sebelum tinggi lembar
 * status terukur.
 */
export const JARAK_CIUT = 200;

/**
 * Posisi rute yang dipakai garis, sebelum posisi rute terukur.
 *
 * Angkanya sama dengan ambang garis yang dipakai sebelumnya, jadi garisnya
 * tumbuh sama seperti sebelum posisi rute diketahui.
 */
export const RUTE_AWAL = 100;

/** Nilai yang dipakai layar dari satu keadaan gulir. */
export interface NilaiGulir {
  /** Kemajuan badge judul, nol sampai satu. */
  pil: number;
  /** Kemajuan garis bilah, nol sampai satu. */
  garis: number;
  /** Jarak judul lama digeser ke atas, dalam dp. */
  judulGeser: number;
  /** Opasitas judul lama. */
  judulOpasitas: number;
  /** Opasitas badge motor, nol atau satu. */
  motorBilah: number;
}

/** Nilai motor di layar, dalam px lokal. */
export interface PosisiMotor {
  /** Posisi mendatar. */
  x: number;
  /** Posisi vertikal. */
  y: number;
  /** Skala badge motor. */
  skala: number;
}

/** Dijepit ke rentang nol sampai satu. */
export function jepit(v: number): number {
  'worklet';
  return Math.min(1, Math.max(0, v));
}

/** Haluskan nilai, jadi perlambannya terasa di awal dan akhir. */
export function halus(v: number): number {
  'worklet';
  return v * v * (3 - 2 * v);
}

/**
 * Keadaan layar dari satu nilai gulir.
 *
 * Garisnya tumbuh dari posisi rute sampai titik ciut, jadi motor di bar app
 * pindah ke garis bar app tepat waktu rute masuk ke bawah bar app.
 *
 * Kalau gerakan dikurangi, garis langsung penuh begitu digulir jauh dan
 * judul lama tetap di tempatnya.
 */
export function nilaiGulir(
  s: number,
  kurangiGerak: boolean,
  ruteY: number = RUTE_AWAL,
  ciut: number = JARAK_CIUT,
): NilaiGulir {
  'worklet';
  // Sebelum posisi rute terukur, dipakai angka bawaan, supaya garisnya
  // tumbuh sama seperti sebelumnya.
  const rute = ruteY > 0 ? ruteY : RUTE_AWAL;
  if (kurangiGerak) {
    const garis = s > rute ? 1 : 0;
    return {
      pil: garis,
      garis,
      judulGeser: 0,
      judulOpasitas: 1,
      motorBilah: garis,
    };
  }
  return {
    pil: jepit((s - AMBANG_PIL) / JARAK_PIL),
    garis: halus(jepit((s - rute) / Math.max(1, ciut - rute))),
    judulGeser: Math.max(0, s) * PENGALI_JUDUL,
    judulOpasitas: 1 - jepit(s / AMBANG_JUDUL),
    motorBilah: s > AMBANG_MOTOR ? 1 : 0,
  };
}

/** Porsi langkah yang sudah ditempuh, nol sampai satu. */
export function fraksiLangkah(langkah: number | null): number | null {
  'worklet';
  if (langkah === null) return null;
  return (langkah - 1) / 3;
}

/** Posisi mendatar badge motor di bilah. */
export function xBilah(lebar: number, fraksi: number): number {
  'worklet';
  return PADDING_BILAH + (lebar - LEBAR_BILAH) * fraksi;
}

/**
 * Posisi badge motor.
 *
 * Badge-nya pindah dari rute ke bilah seiring garis tumbuh, jadi selama garis
 * belum penuh badge masih di rute.
 */
export function posisiMotorBilah(
  rute: { x: number; y: number },
  bilah: { x: number; y: number },
  garis: number,
  kurangiGerak: boolean,
): PosisiMotor {
  'worklet';
  if (kurangiGerak) {
    return { x: bilah.x, y: bilah.y, skala: SKALA_MOTOR_KURANGI };
  }
  return {
    x: rute.x * (1 - garis) + bilah.x * garis,
    y: rute.y * (1 - garis) + bilah.y * garis,
    skala: 1 - garis * SUSUT_MOTOR,
  };
}
