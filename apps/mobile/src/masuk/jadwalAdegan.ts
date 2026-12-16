/**
 * Jadwal gerak adegan layar Masuk.
 *
 * Semua angka dalam milidetik. Jeda dihitung dari awal fase, dan titik waktu
 * dalam persen dari durasinya.
 */

import { Easing } from 'react-native-reanimated';

import type { TitikWaktu } from '../components/motion/presets';

/** Jeda dan durasi satu bagian gerak. */
export interface WaktuGerak {
  /** Jeda sebelum bagian ini jalan, dihitung dari awal fase. */
  jeda: number;
  /** Durasi bagian ini, dalam milidetik. */
  durasi: number;
}

/** Titik kurva cubic-bezier yang dipakai adegan layar Masuk. */
export const KURVA_ADEGAN = {
  pudar: [0, 0, 0.58, 1],
  rem: [0.15, 0.72, 0.3, 1],
  jatuh: [0.6, 0, 1, 0.6],
  lesat: [0.55, 0, 0.85, 0.35],
  redup: [0.42, 0, 1, 1],
  /** Kurva lampu di kejauhan: hampir diam, lalu mendadak dekat. */
  lampu: [0.75, 0, 0.95, 0.5],
} as const;

/** Kurva pudar: cepat di awal lalu melambat, untuk pudar masuk. */
export const kurvaPudar = Easing.bezier(...KURVA_ADEGAN.pudar);
/** Kurva rem: cepat di awal lalu melambat, untuk berhenti mendadak. */
export const kurvaRem = Easing.bezier(...KURVA_ADEGAN.rem);
/** Kurva jatuh: pelan di awal lalu makin cepat, seperti benda jatuh. */
export const kurvaJatuh = Easing.bezier(...KURVA_ADEGAN.jatuh);
/** Kurva lesat: makin lama makin cepat, untuk motor yang melesat. */
export const kurvaLesat = Easing.bezier(...KURVA_ADEGAN.lesat);
/** Kurva redup: pelan di awal, untuk meredupkan pemandangan. */
export const kurvaRedup = Easing.bezier(...KURVA_ADEGAN.redup);
/** Kurva lampu di kejauhan: hampir diam, lalu mendadak dekat. */
export const kurvaLampu = Easing.bezier(...KURVA_ADEGAN.lampu);

/** Jadwal gerak bagian dunia gerbang. */
export interface JadwalDunia {
  langit: WaktuGerak;
  bintang: WaktuGerak;
  gunung: WaktuGerak;
  palem: WaktuGerak;
  gerbang: WaktuGerak;
  pelita: WaktuGerak;
}

/** Jadwal gerak bagian jalan. */
export interface JadwalJalan {
  aspal: WaktuGerak;
  sinar: WaktuGerak;
  ujung: WaktuGerak;
}

/** Jadwal gerak bagian merek di tengah. */
export interface JadwalMerek {
  logo: WaktuGerak;
  gambarM: WaktuGerak;
  halo: WaktuGerak;
  nama: WaktuGerak;
  kalimat: WaktuGerak;
  /** Jeda helm jatuh dari awal fase. */
  helm: number;
}

/**
 * Jadwal lengkap satu layar Masuk.
 *
 * Dipakai oleh layar yang dibangun langsung dan oleh pembuka, jadi keduanya
 * memakai bentuk yang sama.
 */
export interface JadwalLayar
  extends JadwalDunia,
    JadwalJalan,
    JadwalMerek {
  penutup: WaktuGerak;
  lembar: WaktuGerak;
  motor: number;
  lambai: number;
}

/** Jadwal lengkap ketika layar Masuk dibuka langsung. */
export const MASUK_LANGSUNG = {
  penutup: { jeda: 0, durasi: 300 },
  langit: { jeda: 0, durasi: 700 },
  bintang: { jeda: 300, durasi: 700 },
  gunung: { jeda: 40, durasi: 700 },
  palem: { jeda: 180, durasi: 660 },
  gerbang: { jeda: 120, durasi: 720 },
  pelita: { jeda: 760, durasi: 500 },
  aspal: { jeda: 200, durasi: 500 },
  sinar: { jeda: 520, durasi: 400 },
  ujung: { jeda: 520, durasi: 400 },
  lembar: { jeda: 60, durasi: 620 },
  logo: { jeda: 200, durasi: 150 },
  gambarM: { jeda: 220, durasi: 450 },
  halo: { jeda: 370, durasi: 400 },
  nama: { jeda: 420, durasi: 420 },
  kalimat: { jeda: 560, durasi: 300 },
  motor: 150,
  helm: 370,
  lambai: 1800,
} as const satisfies JadwalLayar;

/**
 * Jadwal lengkap waktu pembuka di layar Masuk.
 *
 * Motor dan merek jalan dulu di layar gelap, jadi dunia dan lembar baru
 * dibangun sesudah pergantian di 3000.
 */
export const PEMBUKA = {
  /** Penutup status bar pudar masuk waktu pergantian. */
  penutup: { jeda: 3000, durasi: 300 },
  /** Langit mulai terlihat sesudah pergantian. */
  langit: { jeda: 3000, durasi: 700 },
  /** Bintang mulai terlihat sedikit setelah langit. */
  bintang: { jeda: 3300, durasi: 700 },
  /** Gunung dibangun sesudah pergantian. */
  gunung: { jeda: 3040, durasi: 700 },
  /** Pohon kelapa dibangun belakangan. */
  palem: { jeda: 3180, durasi: 660 },
  /** Gerbang dibangun sesudah pergantian. */
  gerbang: { jeda: 3120, durasi: 720 },
  /** Cahaya pelita menyala paling akhir. */
  pelita: { jeda: 3760, durasi: 500 },
  /** Aspal jalan dibangun sesudah pergantian. */
  aspal: { jeda: 3200, durasi: 500 },
  /** Sinar jalan menyala lebih dulu, waktu motor rem. */
  sinar: { jeda: 1620, durasi: 320 },
  /** Ujung rute dibangun belakangan. */
  ujung: { jeda: 3520, durasi: 400 },
  /** Lembar form naik sesudah pergantian. */
  lembar: { jeda: 3060, durasi: 620 },
  /** Logo muncul sesaat sesudah motor rem. */
  logo: { jeda: 1700, durasi: 150 },
  /** Huruf M digambar sedikit setelah logo. */
  gambarM: { jeda: 1720, durasi: 450 },
  /** Halo meledak waktu helm menghantam logo. */
  halo: { jeda: 2155, durasi: 1000 },
  /** Nama naik setelah logo selesai. */
  nama: { jeda: 2200, durasi: 420 },
  /** Kalimat muncul paling akhir dari bagian merek. */
  kalimat: { jeda: 2670, durasi: 300 },
  /** Jeda motor datang, dihitung dari awal pembuka. */
  motor: 920,
  /** Jeda helm jatuh ke logo. */
  helm: 1870,
  /** Jeda lambai, jauh setelah pembuka. */
  lambai: 4600,
} as const satisfies JadwalLayar;

/**
 * Momen-momen dalam pembuka yang tidak ada di jadwal layar biasa.
 *
 * Semuanya dihitung dari awal pembuka.
 */
export const MOMEN_PEMBUKA = {
  /** Getar waktu motor lewat kamera. */
  getarLewat: 760,
  /** Getar waktu motor rem keras. */
  getarRem: 1610,
  /** Guncangan layar waktu motor rem keras. */
  guncang: { jeda: 1610, durasi: 340 },
  /** Gelombang cahaya merambat dari roda depan. */
  gelombang: { jeda: 1620, durasi: 560 },
  /**
   * Getaran mesin motor.
   *
   * Jumlah ulangannya genap supaya motor berhenti tepat di tempatnya.
   */
  mesin: { jeda: 2120, durasi: 90, kali: 10, naik: -0.7 },
  /** Asap di belakang motor, mengepul dua kali. */
  asap: { jeda: 2170, durasi: 800, kali: 2 },
  /** Dua cincin cahaya yang meledak di tempat helm. */
  cincin: [
    { jeda: 2155, durasi: 650 },
    { jeda: 2235, durasi: 650 },
  ],
  /** Percikan cahaya yang meledak di tempat helm. */
  pijar: { jeda: 2155, durasi: 420 },
  /** Jeda kilau nama. */
  kilau: 2570,
  /**
   * Saat pembuka selesai.
   *
   * Sedikit sebelum pergantian, supaya gerak berulang dunia sudah jalan
   * waktu dunianya mulai terlihat.
   */
  selesai: 2900,
  /** Jalan, motor, dan merek naik ke tempatnya. */
  naik: { jeda: 3000, durasi: 720 },
  /** Jeda anak form muncul. */
  form: 3380,
} as const;

/**
 * Jadwal adegan motor yang datang dari kejauhan.
 *
 * Semua dihitung dari awal adegan jauh.
 */
export const ADEGAN_JAUH = {
  /** Motor sudah lewat kamera. */
  habis: 850,
  /** Lampu membesar dari titik hilang. */
  lampu: { jeda: 20, durasi: 830 },
  /** Lama lampu pudar masuk. */
  lampuTampak: 125,
  /** Siklus garis tengah jalan. */
  garis: { siklus: 620, selisih: 124 },
  /** Siklus tiap kelompok lorong. */
  lorong: { siklus: 700, awal: [0, 350, 200] },
  /** Kilat menyala waktu motor lewat kamera. */
  kilat: { jeda: 640, durasi: 520 },
} as const;

/** Jadwal gerak waktu daftar berhasil. */
export const SUKSES_DAFTAR = {
  /** Form pudar. */
  form: { jeda: 700, durasi: 260 },
  /** Saat app diberi tahu. */
  selesai: 960,
} as const;

/** Jadwal gerak pembuka pendek, dipakai kalau sesi masih ada. */
export const PEMBUKA_PENDEK = {
  /** Logo dan nama pudar masuk. */
  muncul: { jeda: 0, durasi: 180 },
  /** Logo dan nama pudar keluar. */
  hilang: { jeda: 480, durasi: 120 },
  /** Saat layar berikutnya dipasang. */
  selesai: 600,
} as const;

/** Jarak yang ditempuh tiap bagian adegan saat dibangun. */
export const JARAK_BANGUN = {
  gunung: 190,
  palem: 200,
  gerbangX: 90,
  gerbangY: 150,
  lembar: 440,
  kalimat: 8,
} as const;

/** Jeda anak form saat layar Masuk dibuka dan saat mode berganti. */
export const JADWAL_FORM = {
  muncul: 380,
  // Form baru menunggu form lama hilang dulu, supaya dua judul tidak bertumpuk.
  keDaftar: 200,
  keMasuk: 200,
} as const;

/** Jadwal gerak waktu mode berganti antara Masuk dan Daftar. */
export const GANTI_MODE = {
  /** Lama lapisan dan ruang adegan bergeser ke mode baru. */
  lapisan: 380,
  /** Lama motor pergi ke kanan. */
  motorPergi: 380,
  /** Lama sisa gerak motor datang dihilangkan. */
  motorTenang: 120,
  /** Jeda motor datang lagi, dihitung dari awal pindah ke Masuk. */
  motorDatang: 150,
  /** Lama kalimat pudar waktu pindah ke Daftar. */
  kalimatHilang: 120,
  /** Lama kalimat muncul waktu kembali ke Masuk. */
  kalimatMuncul: 180,
  /** Jeda lambai, dihitung dari awal pindah ke Masuk. */
  lambai: 1800,
} as const;

/**
 * Jadwal gerak waktu masuk berhasil.
 *
 * Semua jeda dihitung dari saat masuk berhasil. Yang pertama dipakai untuk
 * centang di tombol, jadi centangnya sempat terlihat sebelum geraknya jalan.
 */
export const SUKSES_MASUK = {
  /** Jeda menggulir isi ke atas. */
  gulir: 450,
  /** Garis jalan mengalir, diulang beberapa kali. */
  strip: { jeda: 450, durasi: 220, kali: 8 },
  /** Sorot lampu depan memanjang. */
  sorot: { jeda: 450, durasi: 500, skala: 1.6 },
  /** Ban depan terangkat. */
  angkat: { jeda: 450, durasi: 760 },
  /** Asap di belakang motor. */
  asap: { jeda: 530, durasi: 520 },
  /** Jejak cahaya di belakang motor. */
  jejak: { jeda: 570, durasi: 900 },
  /** Motor melesat ke kanan. */
  motor: { jeda: 590, durasi: 720 },
  /** Lembar form turun keluar layar. */
  lembar: { jeda: 650, durasi: 420 },
  /** Roda berputar cepat dan jari-jari roda hilang. */
  laju: { jeda: 690, durasi: 180 },
  /** Merek dan kalimatnya pudar. */
  merek: { jeda: 700, durasi: 300 },
  /** Pemandangan meredup, tirai sama warnanya dengan latar. */
  redup: { jeda: 1100, durasi: 520, tirai: 0.82 },
  /** Saat app diberi tahu. */
  selesai: 1650,
} as const;

/** Jadwal gerak motor yang datang ngebut lalu rem keras. */
export const MOTOR_DATANG = {
  durasi: 700,
  bagianLaju: 0.55,
  geserLaju: -70,
  sorot: 900,
  kepala: 1260,
  rem: { jeda: 400, durasi: 900 },
  tukik: { jeda: 450, durasi: 800 },
  percik: { jeda: 690, durasi: 480 },
  debuGanjil: { jeda: 670, durasi: 700 },
  debuGenap: { jeda: 720, durasi: 700 },
} as const;

/** Titik waktu jari-jari roda yang ikut bergerak. */
export const TITIK_JARI: TitikWaktu[] = [
  { persen: 0, nilai: 0.15 },
  { persen: 50, nilai: 0.15 },
  { persen: 85, nilai: 1 },
  { persen: 100, nilai: 1 },
];

/** Titik waktu garis laju di belakang motor. */
export const TITIK_LAJU: TitikWaktu[] = [
  { persen: 0, nilai: 1 },
  { persen: 50, nilai: 1 },
  { persen: 85, nilai: 0 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu skala sorot lampu depan. */
export const TITIK_SOROT_SKALA: TitikWaktu[] = [
  { persen: 0, nilai: 1.9 },
  { persen: 50, nilai: 1.9 },
  { persen: 80, nilai: 0.95 },
  { persen: 100, nilai: 1 },
];

/** Titik waktu opasitas sorot lampu depan. */
export const TITIK_SOROT_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 1 },
  { persen: 80, nilai: 1 },
  { persen: 85, nilai: 0.5 },
  { persen: 90, nilai: 1 },
  { persen: 100, nilai: 1 },
];

/** Titik waktu lampu rem. */
export const TITIK_REM: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 6, nilai: 1 },
  { persen: 70, nilai: 1 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu tukik motor. */
export const TITIK_TUKIK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 35, nilai: 8 },
  { persen: 58, nilai: -3 },
  { persen: 76, nilai: 1.2 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu kepala helm yang berputar. */
export const TITIK_KEPALA: TitikWaktu[] = [
  { persen: 0, nilai: 6 },
  { persen: 26, nilai: 6 },
  { persen: 58, nilai: 18 },
  { persen: 67, nilai: -6 },
  { persen: 77, nilai: 2 },
  { persen: 90, nilai: 0 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu opasitas percikan di bawah roda. */
export const TITIK_PERCIK_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 15, nilai: 1 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu skala percikan di bawah roda. */
export const TITIK_PERCIK_SKALA: TitikWaktu[] = [
  { persen: 0, nilai: 0.3 },
  { persen: 15, nilai: 1 },
  { persen: 100, nilai: 2.6 },
];

/** Titik waktu opasitas debu. */
export const TITIK_DEBU_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 4, nilai: 0.8 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu sebaran debu. */
export const TITIK_DEBU_SEBAR: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 4, nilai: 0 },
  { persen: 100, nilai: 1 },
];

/** Titik waktu sudut ban depan yang terangkat, dalam derajat. */
export const TITIK_ANGKAT: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 22, nilai: -6 },
  { persen: 55, nilai: -3 },
  { persen: 100, nilai: -1 },
];

/** Titik waktu opasitas asap di belakang motor. */
export const TITIK_ASAP_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 6, nilai: 0.5 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu sebaran asap di belakang motor. */
export const TITIK_ASAP_SEBAR: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 6, nilai: 0 },
  { persen: 100, nilai: 1 },
];

/** Titik waktu opasitas jejak cahaya di belakang motor. */
export const TITIK_JEJAK_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 20, nilai: 1 },
  { persen: 60, nilai: 1 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu lebar jejak cahaya, dari tengah ke penuh. */
export const TITIK_JEJAK_LEBAR: TitikWaktu[] = [
  { persen: 0, nilai: 0.5 },
  { persen: 60, nilai: 1 },
  { persen: 100, nilai: 1 },
];

/** Titik waktu skala cahaya pelita. */
export const TITIK_PELITA_SKALA: TitikWaktu[] = [
  { persen: 0, nilai: 1 },
  { persen: 30, nilai: 1.08 },
  { persen: 55, nilai: 0.94 },
  { persen: 80, nilai: 1.03 },
  { persen: 100, nilai: 1 },
];

/** Titik waktu opasitas cahaya pelita. */
export const TITIK_PELITA_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0.85 },
  { persen: 30, nilai: 1 },
  { persen: 55, nilai: 0.7 },
  { persen: 80, nilai: 0.95 },
  { persen: 100, nilai: 0.85 },
];

/** Jadwal helm yang jatuh dari atas lalu berayun. */
export const HELM_JATUH = {
  durasi: 1200,
  turunAwal: -90,
  sudutAwal: -30,
  ayun: [
    { persen: 24, nilai: 18 },
    { persen: 44, nilai: -10 },
    { persen: 62, nilai: 6 },
    { persen: 80, nilai: -2 },
    { persen: 100, nilai: 0 },
  ] as TitikWaktu[],
} as const;

/** Jadwal kelip bintang di langit. */
export const KELIP_BINTANG = {
  terang: 0.9,
  redup: 0.22,
  kelompok: [
    { durasi: 3200, jeda: 0 },
    { durasi: 2600, jeda: 800 },
    { durasi: 4100, jeda: 1500 },
    { durasi: 3600, jeda: 300 },
    { durasi: 2900, jeda: 2100 },
  ],
} as const;

/** Jadwal bintang jatuh yang melintas di langit. */
export const BINTANG_JATUH = {
  jeda: 2600,
  siklus: 9000,
  mulai: 0.86,
  penuh: 0.88,
  habis: 0.95,
  geserX: -84,
  geserY: 52,
} as const;

/** Jadwal ayunan pohon kelapa. */
export const AYUN_PALEM = {
  kiri: -1,
  kanan: 1.2,
  pohon: [
    { durasi: 5500, jeda: 0 },
    { durasi: 6200, jeda: 900 },
  ],
} as const;

/** Jadwal kedip cahaya pelita di gerbang. */
export const KEDIP_PELITA = {
  pelita: [
    { durasi: 1900, jeda: 0 },
    { durasi: 2300, jeda: 400 },
  ],
} as const;

/** Durasi satu kali kilau nama. */
export const KILAU_NAMA = {
  durasi: 800,
} as const;

/** Titik waktu guncangan layar ke arah mendatar. */
export const TITIK_GUNCANG_X: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 20, nilai: 6 },
  { persen: 45, nilai: -4 },
  { persen: 70, nilai: 2 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu guncangan layar ke arah tegak. */
export const TITIK_GUNCANG_Y: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 20, nilai: -2 },
  { persen: 45, nilai: 2 },
  { persen: 70, nilai: -1 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu opasitas gelombang cahaya dari roda depan. */
export const TITIK_GELOMBANG_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 1 },
  { persen: 60, nilai: 1 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu opasitas halo waktu helm menghantam logo. */
export const TITIK_HALO_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 18, nilai: 1 },
  { persen: 100, nilai: 0.35 },
];

/** Titik waktu skala halo waktu helm menghantam logo. */
export const TITIK_HALO_SKALA: TitikWaktu[] = [
  { persen: 0, nilai: 0.5 },
  { persen: 18, nilai: 1.1 },
  { persen: 100, nilai: 1 },
];

/** Titik waktu opasitas cincin cahaya di tempat helm. */
export const TITIK_CINCIN_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 3, nilai: 1 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu skala cincin cahaya di tempat helm. */
export const TITIK_CINCIN_SKALA: TitikWaktu[] = [
  { persen: 0, nilai: 0.3 },
  { persen: 3, nilai: 0.4 },
  { persen: 100, nilai: 6 },
];

/** Titik waktu opasitas percikan cahaya di tempat helm. */
export const TITIK_PIJAR_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 4, nilai: 1 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu skala percikan cahaya di tempat helm. */
export const TITIK_PIJAR_SKALA: TitikWaktu[] = [
  { persen: 0, nilai: 0.4 },
  { persen: 4, nilai: 0.5 },
  { persen: 100, nilai: 1.8 },
];

/** Titik waktu opasitas kilat waktu motor lewat kamera. */
export const TITIK_KILAT_TAMPAK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 38, nilai: 1 },
  { persen: 55, nilai: 0.85 },
  { persen: 100, nilai: 0 },
];

/** Titik waktu skala kilat waktu motor lewat kamera. */
export const TITIK_KILAT_SKALA: TitikWaktu[] = [
  { persen: 0, nilai: 0.4 },
  { persen: 38, nilai: 1.15 },
  { persen: 100, nilai: 1.6 },
];
