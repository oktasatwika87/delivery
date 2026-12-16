/**
 * Tata letak adegan layar Masuk.
 *
 * Modul ini murni, tanpa React dan tanpa impor komponen. Semua angka dalam dp.
 *
 * Adegan digambar dalam koordinat sendiri: x nol di tepi kiri layar, dan y nol
 * di titik nol adegan yang letaknya di layar dihitung lewat tataAdegan.
 */

/** Mode layar Masuk: masuk dengan akun atau daftar akun baru. */
export type ModeAdegan = 'masuk' | 'daftar';

/** Lebar panggung desain, yaitu tempat angka gambar dibuat. */
export const LEBAR_PAPAN = 360;
/** Tinggi panggung adegan. */
export const TINGGI_ADEGAN = 440;
/** Letak atas langit, di atas titik nol adegan. */
export const ATAS_LANGIT = -200;
/** Letak atas lembar form dari titik nol adegan, tiap mode. */
export const ATAS_LEMBAR: Record<ModeAdegan, number> = { masuk: 384, daftar: 252 };
/** Jarak antara adegan dan lembar form. */
export const JARAK_ATAS_FORM = 8;
/** Tinggi lembar form, tiap mode. */
export const TINGGI_FORM: Record<ModeAdegan, number> = { masuk: 406, daftar: 534 };
/** Potongan paling banyak yang boleh diambil dari atas adegan. */
export const POTONG_MAKS = 40;
/** Lebar gambar motor di layar. */
export const LEBAR_MOTOR = 150;
/** Letak atas motor di layar. */
export const ATAS_MOTOR = 260;
/**
 * Titik bawah roda depan motor, yaitu 124 kali 150/160.
 *
 * Titik ini dipakai sebagai poros condong dan tukik motor.
 */
export const RODA_DEPAN_MOTOR = 116.25;
/** Geser tiap lapis dunia dan jalan saat mode Daftar. */
export const GESER_DAFTAR = {
  langit: -16,
  gunung: -40,
  palem: -52,
  depan: -64,
} as const;
/**
 * Seberapa jauh jalan, motor, dan merek lebih rendah selama pembuka.
 *
 * Dunia dan lembar form belum ada waktu itu, jadi motor dan merek diletakkan
 * lebih ke tengah layar, lalu naik ke tempatnya waktu dunia dibangun.
 */
export const TURUN_PEMBUKA = 150;
/** Letak titik hilang jalan di kejauhan, dari titik nol adegan. */
export const UFUK_JAUH = 330;

/** Letak semua bagian adegan di layar. */
export interface TataAdegan {
  /** Lebar layar yang dipakai. */
  lebar: number;
  /** Potongan yang diambil dari atas adegan. */
  potong: number;
  /** Titik nol adegan di layar. */
  nolAdegan: number;
  /** Titik nol merek di layar. */
  nolMerek: number;
  /** Letak kiri motor di layar. */
  kiriMotor: number;
  /** Letak titik bawah roda depan motor di layar. */
  rodaDepanX: number;
  /** Geser motor saat masih datang dari kanan. */
  geserDatang: number;
  /** Geser motor saat sudah pergi ke kanan. */
  geserPergi: number;
  /**
   * Geser motor saat melesat ke kanan.
   *
   * Garis laju menjulur sekitar 137 dp di belakang motor, jadi motor digeser
   * lebih jauh dari `geserPergi` supaya garisnya ikut keluar layar dan tidak
   * tertinggal diam di tepi kanan.
   */
  geserLesat: number;
  /** Letak atas lembar form, tiap mode. */
  atasLembar: Record<ModeAdegan, number>;
}

/**
 * Menghitung letak adegan di layar.
 *
 * Potongan diambil dari atas supaya lembar form muat di layar pendek. Satu
 * potong dipakai untuk dua mode, supaya adegan dan merek tidak ikut bergeser
 * saat ganti mode. Form Daftar 4 dp lebih pendek, jadi ikut muat.
 */
export function tataAdegan(
  lebar: number,
  tinggi: number,
  insetAtas: number,
  insetBawah: number,
): TataAdegan {
  const potong = Math.min(
    Math.max(
      insetAtas +
        ATAS_LEMBAR.masuk +
        JARAK_ATAS_FORM +
        TINGGI_FORM.masuk +
        insetBawah -
        tinggi,
      0,
    ),
    POTONG_MAKS,
  );
  const nolAdegan = insetAtas - potong;
  const nolMerek = insetAtas - potong / 2;
  const kiriMotor = (lebar - LEBAR_MOTOR) / 2;

  return {
    lebar,
    potong,
    nolAdegan,
    nolMerek,
    kiriMotor,
    rodaDepanX: kiriMotor + RODA_DEPAN_MOTOR,
    geserDatang: -(kiriMotor + 375),
    geserPergi: lebar - kiriMotor + 32,
    geserLesat: lebar - kiriMotor + 150,
    atasLembar: {
      masuk: nolAdegan + ATAS_LEMBAR.masuk,
      daftar: nolAdegan + ATAS_LEMBAR.daftar,
    },
  };
}

/** Angka jalur yang digeser, ditulis dengan pembulatan dua desimal. */
function geser(lebar: number, nilai: number): string {
  return String(Number((nilai + (lebar - LEBAR_PAPAN) / 2).toFixed(2)));
}

/** Jalur jalan di kejauhan yang menyempit ke titik hilang. */
export function jalanJauh(
  lebar: number,
  tinggi: number,
  ufuk: number,
): { aspal: string; tepi: string } {
  const tengah = lebar / 2;
  // Kemiringannya tetap di layar yang lebih tinggi, jadi kaki jalannya yang melebar.
  const kaki = Number(((365 * (tinggi - ufuk)) / 470).toFixed(2));
  const kiri = Number((tengah - 8).toFixed(2));
  const kanan = Number((tengah + 8).toFixed(2));
  const kakiKiri = Number((kiri - kaki).toFixed(2));
  const kakiKanan = Number((kanan + kaki).toFixed(2));

  return {
    aspal: `M${kiri} ${ufuk} L${kakiKiri} ${tinggi} H${kakiKanan} L${kanan} ${ufuk} Z`,
    tepi: `M${kiri} ${ufuk} L${kakiKiri} ${tinggi} M${kanan} ${ufuk} L${kakiKanan} ${tinggi}`,
  };
}

/** Jalur gunung, punggung gunung, dan bukit di belakang adegan. */
export function jalurGunung(lebar: number): {
  gunung: string;
  punggung: string;
  bukit: string;
} {
  const x = (nilai: number): string => geser(lebar, nilai);
  const tepiKanan = String(lebar + 200);

  const gunung =
    `M-200 360 H${x(-10)} L${x(28)} 342 ` +
    `C${x(70)} 318 ${x(112)} 280 ${x(150)} 250 ` +
    `C${x(160)} 242 ${x(166)} 236 ${x(172)} 233 ` +
    `L${x(188)} 233 ` +
    `C${x(194)} 236 ${x(200)} 242 ${x(210)} 250 ` +
    `C${x(248)} 280 ${x(290)} 318 ${x(332)} 342 ` +
    `L${x(370)} 360 H${tepiKanan} V440 H-200 Z`;

  const punggung =
    `M${x(28)} 342 ` +
    `C${x(70)} 318 ${x(112)} 280 ${x(150)} 250 ` +
    `C${x(160)} 242 ${x(166)} 236 ${x(172)} 233 ` +
    `L${x(188)} 233 ` +
    `C${x(194)} 236 ${x(200)} 242 ${x(210)} 250 ` +
    `C${x(248)} 280 ${x(290)} 318 ${x(332)} 342`;

  const bukit =
    `M-200 364 H${x(-10)} ` +
    `C${x(40)} 346 ${x(80)} 342 ${x(120)} 350 ` +
    `C${x(150)} 356 ${x(170)} 352 ${x(190)} 348 ` +
    `C${x(230)} 340 ${x(280)} 338 ${x(320)} 348 ` +
    `C${x(340)} 353 ${x(355)} 356 ${x(370)} 356 ` +
    `H${tepiKanan} V440 H-200 Z`;

  return { gunung, punggung, bukit };
}

/** Satu bintang di langit. */
export interface Bintang {
  /** Letak mendatar bintang, mengikuti lebar layar. */
  x: number;
  /** Letak vertikal bintang. */
  y: number;
  /** Jari-jari bintang. */
  r: number;
  /** Kelompok berkelip, satu sampai lima, atau nol kalau diam. */
  kelompok: number;
  /** Opasitas tetap untuk bintang yang diam. */
  opasitas: number;
}

/** Bintang desain, kelompok dan opasitas diamnya sudah ditentukan. */
const BINTANG_DESAIN: Bintang[] = [
  { x: 24, y: 30, r: 1.2, kelompok: 1, opasitas: 1 },
  { x: 58, y: 74, r: 0.9, kelompok: 2, opasitas: 1 },
  { x: 92, y: 20, r: 1.3, kelompok: 0, opasitas: 0.6 },
  { x: 30, y: 140, r: 1, kelompok: 3, opasitas: 1 },
  { x: 66, y: 196, r: 0.8, kelompok: 0, opasitas: 0.5 },
  { x: 140, y: 14, r: 0.9, kelompok: 4, opasitas: 1 },
  { x: 226, y: 20, r: 1.1, kelompok: 0, opasitas: 0.6 },
  { x: 272, y: 60, r: 1.4, kelompok: 5, opasitas: 1 },
  { x: 318, y: 26, r: 0.9, kelompok: 1, opasitas: 1 },
  { x: 342, y: 98, r: 1.2, kelompok: 2, opasitas: 1 },
  { x: 302, y: 150, r: 0.8, kelompok: 0, opasitas: 0.5 },
  { x: 16, y: 236, r: 0.7, kelompok: 3, opasitas: 1 },
  { x: 346, y: 226, r: 0.8, kelompok: 4, opasitas: 1 },
  { x: 198, y: 8, r: 0.8, kelompok: 0, opasitas: 0.5 },
  { x: 110, y: 104, r: 0.7, kelompok: 5, opasitas: 1 },
  { x: 250, y: 96, r: 0.8, kelompok: 0, opasitas: 0.5 },
];

/** Semua bintang di langit, letaknya mengikuti lebar layar. */
export function bintangAdegan(lebar: number): Bintang[] {
  const skala = lebar / LEBAR_PAPAN;
  return BINTANG_DESAIN.map((bintang) => ({
    ...bintang,
    x: bintang.x * skala,
  }));
}

/** Letak kepala bintang jatuh di langit. */
export function letakBintangJatuh(lebar: number): { x: number; y: number } {
  return { x: (300 * lebar) / LEBAR_PAPAN, y: 40 };
}

/** Letak mendatar tiap garis putus di jalan. */
export function garisPutusX(lebar: number): number[] {
  const hasil: number[] = [];
  // Satu garis disiapkan di luar tepi kanan, karena garisnya bisa digeser
  // ke kiri sejauh satu jarak.
  for (let x = -40; x < lebar + 40; x += 40) {
    hasil.push(x);
  }
  return hasil;
}
