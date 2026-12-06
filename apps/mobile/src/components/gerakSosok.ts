/**
 * Hitungan gerak sosok driver di dalam lembar konfirmasi.
 * Semua fungsi di berkas ini bisa dipanggil dari dalam worklet.
 */

export type AdeganDriver = 'hitungUang' | 'kesal' | 'hore' | 'lepasHelm';

export const KELUAR_BELUM = 0;
export const KELUAR_YA = 1;
export const KELUAR_TIDAK = 2;

/** Waktu mulai gerak setelah lembar dibuka, dalam milidetik. */
export const MULAI_GERAK = 660;

/**
 * Batas jam buka lembar. Jamnya berhenti sendiri sesudah sepuluh menit, jadi
 * tidak jalan terus.
 */
export const BATAS_WAKTU_BUKA = 600000;

/** Lama waktu animasi keluar, dalam milidetik. */
export const LAMA_WAKTU_KELUAR = 2000;

/** Jeda antar bagian animasi keluar untuk tiap adegan, dalam milidetik. */
export const JEDA_YA_ADEGAN: Record<AdeganDriver, { lembar: number; latar: number }> = {
  hitungUang: { lembar: 160, latar: 320 },
  kesal: { lembar: 300, latar: 460 },
  hore: { lembar: 1000, latar: 1160 },
  lepasHelm: { lembar: 300, latar: 460 },
};

/** Posisi pinggul tempat sosok berhenti sesudah Tidak dipilih. */
export const X_AKHIR_TIDAK = -40;

/** Kecepatan jalan, dalam satuan viewBox per milidetik. */
export const KECEPATAN_JALAN = 0.16;

/** Panjang satu langkah kaki, dalam satuan viewBox. */
export const PANJANG_LANGKAH = 48;

export interface Titik {
  x: number;
  y: number;
}

export interface KeadaanSamping {
  /** Seberapa terlihat sosok dari samping, 0 sampai 1. */
  tampak: number;
  /** Posisi pinggul, dalam satuan viewBox. */
  x: number;
  /** Naik turunnya badan, negatif berarti ke atas. */
  naik: number;
  /** Arah hadap, 1 ke kanan dan -1 ke kiri. */
  arah: number;
  /** Sudut langkah kaki, dalam derajat. */
  langkah: number;
  /** Pose menghitung uang, 0 sampai 1. */
  pose: number;
  /** Ukuran tumpukan uang, 0 sampai 1. */
  uang: number;
  /** Kemajuan satu jentikan tangan, 0 sampai 1. */
  jentik: number;
  /** Kenaikan lengan ke arah helm, 0 sampai 1. */
  angkat: number;
  /** Perpindahan helm dari kepala ke tangan, 0 sampai 1. */
  helm: number;
}

export interface KeadaanDepan {
  /** Seberapa terlihat sosok dari depan, 0 sampai 1. */
  tampak: number;
  /** Posisi tubuh, dalam satuan viewBox. */
  x: number;
  /** Naik turunnya badan, negatif berarti ke atas. */
  naik: number;
  /** Pose tangan, 0 sampai 1. */
  pose: number;
  /** Besar tanda kesal, 0 sampai 1. */
  urat: number;
  /** Kaki kanan terangkat, 0 sampai 1. */
  hentak: number;
  /** Seberapa terlihat debu, 0 sampai 1. */
  debu: number;
}

export interface KeadaanSosok {
  /** Seberapa terlihat pengendara yang masih duduk di motor, 0 sampai 1. */
  orang: number;
  /** Sudut tutup bagasi, 0 tertutup dan -75 terbuka. */
  tutup: number;
  /** Pergeseran ujung garis biru, dalam satuan viewBox. */
  geserGaris: number;
  /** Ayunan helm di tangan, dalam derajat. */
  ayun: number;
  samping: KeadaanSamping;
  depan: KeadaanDepan;
}

export interface TitikSamping {
  pinggul: Titik;
  bahu: Titik;
  kakiDekat: Titik;
  kakiJauh: Titik;
  sikuDekat: Titik;
  tanganDekat: Titik;
  sikuJauh: Titik;
  tanganJauh: Titik;
  uang: number[];
  gantung: Titik;
  kepala: Titik;
  putarHelm: number;
  tampak: number;
  arah: number;
  skalaUang: number;
  tampakKepala: number;
  tampakTali: number;
}

export interface TitikDepan {
  pinggul: Titik;
  leher: Titik;
  bahu: Titik;
  kakiKiri: Titik;
  kakiKanan: Titik;
  sikuKiri: Titik;
  tanganKiri: Titik;
  sikuKanan: Titik;
  tanganKanan: Titik;
  helm: Titik;
  urat: Titik;
  debu: Titik;
  tampak: number;
  skalaUrat: number;
  tampakDebu: number;
}

export interface TitikSosok {
  samping: TitikSamping;
  depan: TitikDepan;
}

type Kurva = 'masuk' | 'keluar' | 'lurus';

function nilaiKurva(kurva: Kurva, u: number): number {
  'worklet';
  if (kurva === 'lurus') {
    return u;
  }
  if (kurva === 'keluar') {
    return u * u * u;
  }
  const s = 1 - u;
  return 1 - s * s * s;
}

function antara(a: number, b: number, p: number): number {
  'worklet';
  return a + (b - a) * p;
}

function antaraTitik(a: Titik, b: Titik, p: number): Titik {
  'worklet';
  return { x: antara(a.x, b.x, p), y: antara(a.y, b.y, p) };
}

/** Geseran dari titik bahu, sudut dalam derajat. */
function rel(panjang: number, sudut: number): Titik {
  'worklet';
  const rad = (sudut * Math.PI) / 180;
  return { x: -panjang * Math.sin(rad), y: panjang * Math.cos(rad) };
}

/** Titik di ujung ruas dari titik p, sudut dalam derajat. */
function ruas(p: Titik, panjang: number, sudut: number): Titik {
  'worklet';
  const rad = (sudut * Math.PI) / 180;
  return { x: p.x - panjang * Math.sin(rad), y: p.y + panjang * Math.cos(rad) };
}

/** Nilai antara dua titik waktu, kurva ditentukan lewat nama. */
function menuju(
  t: number,
  mulai: number,
  lama: number,
  dari: number,
  ke: number,
  kurva: Kurva,
): number {
  'worklet';
  if (t <= mulai) {
    return dari;
  }
  if (lama <= 0) {
    return ke;
  }
  if (t >= mulai + lama) {
    return ke;
  }
  return dari + (ke - dari) * nilaiKurva(kurva, (t - mulai) / lama);
}

/** Kemajuan satu jentikan tangan, berulang tiap 2400 milidetik. */
function fraksiJentik(u: number): number {
  'worklet';
  if (u <= 0) {
    return 0;
  }
  const r = u % 2400;
  const k = Math.floor(r / 200);
  if (k >= 4) {
    return 0;
  }
  return Math.min(1, (r - 200 * k) / 160);
}

/** Keadaan awal saat lembar baru dibuka. */
export function keadaanAwal(): KeadaanSosok {
  'worklet';
  return {
    orang: 1,
    tutup: 0,
    geserGaris: 0,
    ayun: 0,
    samping: {
      tampak: 0,
      x: 72,
      naik: 0,
      arah: 1,
      langkah: 0,
      pose: 0,
      uang: 0,
      jentik: 0,
      angkat: 0,
      helm: 0,
    },
    depan: {
      tampak: 0,
      x: 72,
      naik: 0,
      pose: 0,
      urat: 0,
      hentak: 0,
      debu: 0,
    },
  };
}

function salinKeadaan(k: KeadaanSosok): KeadaanSosok {
  'worklet';
  return {
    orang: k.orang,
    tutup: k.tutup,
    geserGaris: k.geserGaris,
    ayun: k.ayun,
    samping: {
      tampak: k.samping.tampak,
      x: k.samping.x,
      naik: k.samping.naik,
      arah: k.samping.arah,
      langkah: k.samping.langkah,
      pose: k.samping.pose,
      uang: k.samping.uang,
      jentik: k.samping.jentik,
      angkat: k.samping.angkat,
      helm: k.samping.helm,
    },
    depan: {
      tampak: k.depan.tampak,
      x: k.depan.x,
      naik: k.depan.naik,
      pose: k.depan.pose,
      urat: k.depan.urat,
      hentak: k.depan.hentak,
      debu: k.depan.debu,
    },
  };
}

/** Keadaan sosok pada waktu t milidetik sejak lembar dibuka. */
export function keadaanBuka(adegan: AdeganDriver, t: number): KeadaanSosok {
  'worklet';
  const k = keadaanAwal();
  if (adegan === 'hore') {
    k.tutup = menuju(t, MULAI_GERAK, 160, 0, -75, 'masuk');
    return k;
  }
  k.orang = menuju(t, MULAI_GERAK, 140, 1, 0, 'masuk');
  k.samping.tampak = menuju(t, MULAI_GERAK, 140, 0, 1, 'masuk');
  const j = menuju(t, MULAI_GERAK + 100, 420, 0, 1, 'lurus');
  const sn = Math.sin(2 * Math.PI * j);
  k.samping.x = 72 + 88 * j;
  k.samping.langkah = 24 * sn;
  k.samping.naik = 0 - 1.5 * Math.abs(sn);
  if (adegan === 'hitungUang') {
    k.samping.pose = menuju(t, MULAI_GERAK + 520, 160, 0, 1, 'masuk');
    k.samping.uang = menuju(t, MULAI_GERAK + 600, 160, 0, 1, 'masuk');
    k.samping.jentik = fraksiJentik(t - (MULAI_GERAK + 800));
  } else if (adegan === 'kesal') {
    const c = menuju(t, MULAI_GERAK + 520, 120, 0, 1, 'masuk');
    k.depan.tampak = c;
    k.samping.tampak = k.samping.tampak * (1 - c);
    k.depan.x = k.samping.x;
    k.depan.pose = menuju(t, MULAI_GERAK + 560, 180, 0, 1, 'masuk');
    const u = t - (MULAI_GERAK + 760);
    if (u <= 0) {
      k.depan.urat = 0;
    } else if (u < 140) {
      k.depan.urat = menuju(u, 0, 140, 0, 1.25, 'masuk');
    } else if (u < 240) {
      k.depan.urat = menuju(u, 140, 100, 1.25, 1, 'masuk');
    } else {
      k.depan.urat = 1;
    }
    if (u >= 300) {
      const r = (u - 300) % 2400;
      if (r < 720) {
        const v = (r % 240) / 240;
        if (v < 0.5) {
          k.depan.hentak = nilaiKurva('masuk', v / 0.5);
        } else if (v < 0.62) {
          k.depan.hentak = 1 - (v - 0.5) / 0.12;
        } else {
          k.depan.hentak = 0;
        }
        const imp = v >= 0.62 ? Math.sin((Math.PI * (v - 0.62)) / 0.38) : 0;
        k.depan.urat += 0.2 * imp;
        k.depan.debu = imp;
        k.depan.naik = 0.8 * imp;
      }
    }
  } else if (adegan === 'lepasHelm') {
    k.samping.angkat = menuju(t, MULAI_GERAK + 560, 200, 0, 1, 'masuk');
    k.samping.helm = menuju(t, MULAI_GERAK + 780, 320, 0, 1, 'masuk');
    k.ayun = 14 * Math.sin((2 * Math.PI * t) / 1400);
  }
  return k;
}

/** Lompatan kecil untuk adegan hore, posisi relatif dari titik awal. */
function loncat(u: number): Titik {
  'worklet';
  if (u <= 0) {
    return { x: 72, y: 0 };
  }
  if (u < 680) {
    const i = Math.floor(u / 340);
    const v = (u - 340 * i) / 340;
    return { x: 72 + 44 * (i + v), y: -12 * Math.sin(Math.PI * v) };
  }
  if (u < 980) {
    return { x: 160, y: -10 * Math.sin((Math.PI * (u - 680)) / 300) };
  }
  return { x: 160, y: 0 };
}

/**
 * Keadaan sosok saat lembar ditutup, dengan waktu keluar yang dihitung dari
 * waktu tombol keluar ditekan.
 */
export function keadaanSosok(
  adegan: AdeganDriver,
  waktuBuka: number,
  waktuKeluar: number,
  jenisKeluar: number,
): KeadaanSosok {
  'worklet';
  const k0 = keadaanBuka(adegan, waktuBuka);
  if (jenisKeluar === KELUAR_BELUM) {
    return k0;
  }
  const k = salinKeadaan(k0);
  const t = waktuKeluar;
  if (jenisKeluar === KELUAR_YA) {
    if (adegan === 'hore') {
      k.tutup = menuju(t, 0, 140, k0.tutup, 0, 'masuk');
      k.orang = menuju(t, 100, 120, k0.orang, 0, 'masuk');
      k.depan.tampak = menuju(t, 100, 120, 0, 1, 'masuk');
      k.depan.pose = menuju(t, 100, 160, 0, 1, 'masuk');
      const lompat = loncat(t - 140);
      k.depan.x = lompat.x;
      k.depan.naik = lompat.y;
    } else {
      if (k0.orang > 0 && k0.orang < 1) {
        k.orang = menuju(t, 0, 140, k0.orang, 0, 'masuk');
        k.samping.tampak = menuju(t, 0, 140, k0.samping.tampak, 1, 'masuk');
      }
      if (adegan === 'hitungUang') {
        k.samping.uang = menuju(t, 0, 140, k0.samping.uang, 0, 'masuk');
        k.samping.pose = menuju(t, 0, 160, k0.samping.pose, 0, 'masuk');
        k.samping.jentik = menuju(t, 0, 100, k0.samping.jentik, 0, 'masuk');
        k.samping.langkah = menuju(t, 0, 140, k0.samping.langkah, 0, 'masuk');
        k.samping.naik = menuju(t, 0, 140, k0.samping.naik, 0, 'masuk');
      }
      if (adegan === 'kesal') {
        if (k0.depan.tampak > 0 && k0.depan.tampak < 1) {
          k.depan.tampak = menuju(t, 0, 120, k0.depan.tampak, 1, 'masuk');
          k.samping.tampak = menuju(t, 0, 120, k0.samping.tampak, 0, 'masuk');
        }
        k.depan.hentak =
          t < 100
            ? menuju(t, 0, 100, k0.depan.hentak, 1, 'masuk')
            : menuju(t, 100, 40, 1, 0, 'keluar');
        const hantakan = t > 140 && t < 300 ? Math.sin((Math.PI * (t - 140)) / 160) : 0;
        k.depan.debu = hantakan;
        k.depan.naik = hantakan;
        if (t < 140) {
          k.depan.urat = k0.depan.urat;
        } else if (t < 260) {
          k.depan.urat = menuju(t, 140, 120, k0.depan.urat, 1.45, 'masuk');
        } else {
          k.depan.urat = menuju(t, 260, 120, 1.45, 1, 'masuk');
        }
      }
      if (adegan === 'lepasHelm' && k0.orang < 1) {
        k.samping.angkat = menuju(t, 0, 140, k0.samping.angkat, 0, 'masuk');
        k.samping.helm = menuju(t, 0, 200, k0.samping.helm, 1, 'masuk');
        const j = menuju(t, 60, 1860, 0, 1, 'lurus');
        const sn = Math.sin(6 * Math.PI * j);
        k.samping.x = k0.samping.x + 320 * j;
        k.samping.langkah = 24 * sn;
        k.samping.naik = 0 - 1.5 * Math.abs(sn);
      }
    }
  } else {
    k.samping.uang = menuju(t, 0, 140, k0.samping.uang, 0, 'masuk');
    k.samping.pose = menuju(t, 0, 160, k0.samping.pose, 0, 'masuk');
    k.samping.jentik = menuju(t, 0, 100, k0.samping.jentik, 0, 'masuk');
    k.samping.angkat = menuju(t, 0, 140, k0.samping.angkat, 0, 'masuk');
    k.samping.helm = menuju(t, 0, 160, k0.samping.helm, 0, 'masuk');
    k.depan.urat = menuju(t, 0, 120, k0.depan.urat, 0, 'masuk');
    k.depan.debu = 0;
    k.depan.naik = 0;
    k.depan.hentak = menuju(t, 0, 100, k0.depan.hentak, 0, 'masuk');
    k.depan.pose = menuju(t, 0, 120, k0.depan.pose, 0, 'masuk');
    k.depan.tampak = menuju(t, 0, 120, k0.depan.tampak, 0, 'masuk');
    k.orang = menuju(t, 0, 140, k0.orang, 0, 'masuk');
    k.samping.tampak = menuju(t, 0, 140, k0.samping.tampak, 1, 'masuk');
    k.tutup = menuju(t, 0, 140, k0.tutup, 0, 'masuk');
    k.samping.arah = k0.samping.tampak > 0 && t < 120 ? k0.samping.arah : -1;
    const x0 = k0.samping.x;
    const jarak = Math.max(0, x0 - X_AKHIR_TIDAK);
    const lama = jarak / KECEPATAN_JALAN;
    const jumlah = Math.max(1, Math.round(jarak / PANJANG_LANGKAH));
    const j = lama > 0 ? menuju(t, 100, lama, 0, 1, 'lurus') : 1;
    const sn = Math.sin(jumlah * Math.PI * j);
    k.samping.x = x0 - jarak * j;
    k.samping.langkah = 24 * sn;
    k.samping.naik = 0 - 1.5 * Math.abs(sn);
    k.geserGaris = k.samping.x - x0;
  }
  if (adegan === 'lepasHelm') {
    k.ayun = 14 * Math.sin((2 * Math.PI * (waktuBuka + waktuKeluar)) / 1400);
  }
  return k;
}

/** Titik gambar untuk keadaan sosok, dalam satuan viewBox. */
export function titikSosok(adegan: AdeganDriver, k: KeadaanSosok): TitikSosok {
  'worklet';
  const d = k.samping.arah;
  const a = k.samping.langkah;
  const p = k.samping.pose;
  const r = k.samping.angkat;
  const q = k.samping.helm;
  const n = k.samping.naik;
  const pinggul = { x: k.samping.x, y: 50 + n };
  const bahu = { x: k.samping.x + 2 * d, y: 24 + n };
  const kakiDekat = ruas(pinggul, 38, d * antara(a, -14, p));
  const kakiJauh = ruas(pinggul, 38, d * antara(-a, 14, p));

  const sikuDekatRel = antaraTitik(
    antaraTitik(antaraTitik(rel(12, -0.8 * a), { x: 10, y: 8 }, p), { x: 11, y: -1 }, r),
    { x: 5, y: 11 },
    q,
  );
  const tanganDekatRel = antaraTitik(
    antaraTitik(antaraTitik(rel(24, -0.8 * a), { x: 22, y: 12 }, p), { x: 9, y: -15 }, r),
    { x: 12, y: 20 },
    q,
  );
  const sikuDekat = { x: bahu.x + d * sikuDekatRel.x, y: bahu.y + sikuDekatRel.y };
  const tanganDekat = { x: bahu.x + d * tanganDekatRel.x, y: bahu.y + tanganDekatRel.y };

  const ph = -28 * Math.sin(Math.PI * k.samping.jentik);
  const rad = (ph * Math.PI) / 180;
  const sikuJauhRel = antaraTitik(rel(12, 0.8 * a), { x: 3, y: 13 }, p);
  const tanganJauhRel = antaraTitik(
    rel(24, 0.8 * a),
    { x: 3 + 13 * Math.cos(rad), y: 13 + 13 * Math.sin(rad) },
    p,
  );
  const sikuJauh = { x: bahu.x + d * sikuJauhRel.x, y: bahu.y + sikuJauhRel.y };
  const tanganJauh = { x: bahu.x + d * tanganJauhRel.x, y: bahu.y + tanganJauhRel.y };

  const e = k.samping.jentik > 0 ? nilaiKurva('masuk', k.samping.jentik) : 0;
  const uang: number[] = [];
  for (let i = 0; i < 3; i += 1) {
    const g = 15 + 20 * i + 20 * e;
    uang.push(d * (45 + (g - 45) * k.samping.uang));
  }
  const gAtas = 75 - 60 * e;
  uang.push(d * (45 + (gAtas - 45) * k.samping.uang));

  const puncak = { x: k.samping.x + 1.7 * d, y: n - 4.2 };
  const diTangan = { x: tanganDekat.x, y: tanganDekat.y + 5 };
  const c = antaraTitik(puncak, diTangan, q);
  const gantung = { x: c.x, y: c.y - 5 };
  const kepala = { x: k.samping.x + 3 * d, y: 15 + n };

  const X = k.depan.x;
  const b = k.depan.naik;
  const dp = k.depan.pose;
  const st = k.depan.hentak;
  const hore = adegan === 'hore';
  const pinggulDepan = { x: X, y: 50 + b };
  const leher = { x: X, y: 26 + b };
  const bahuDepan = { x: X, y: 28 + b };
  const fy = hore ? 87 + b : 87;
  const kakiKiri = { x: X - 4 - 6 * dp, y: fy };
  const kakiKanan = { x: X + 4 + 6 * dp + 4 * st, y: fy - 11 * st };
  const sikuKiriRel = antaraTitik(
    { x: -5, y: 40 },
    hore ? { x: -9, y: 17 } : { x: -12, y: 37 },
    dp,
  );
  const tanganKiriRel = antaraTitik(
    { x: -6, y: 51 },
    hore ? { x: -14, y: 5 } : { x: -4, y: 45 },
    dp,
  );
  const sikuKiri = { x: X + sikuKiriRel.x, y: b + sikuKiriRel.y };
  const tanganKiri = { x: X + tanganKiriRel.x, y: b + tanganKiriRel.y };
  const sikuKanan = { x: X - sikuKiriRel.x, y: b + sikuKiriRel.y };
  const tanganKanan = { x: X - tanganKiriRel.x, y: b + tanganKiriRel.y };
  const helm = { x: X, y: b };
  const urat = { x: X - 17, y: -3 + b };
  const debu = { x: X + 4 + 6 * dp, y: 86 };

  return {
    samping: {
      pinggul,
      bahu,
      kakiDekat,
      kakiJauh,
      sikuDekat,
      tanganDekat,
      sikuJauh,
      tanganJauh,
      uang,
      gantung,
      kepala,
      putarHelm: d * k.ayun * q,
      tampak: k.samping.tampak,
      arah: d,
      skalaUang: k.samping.uang,
      tampakKepala: q,
      tampakTali: q > 0.4 ? 1 : 0,
    },
    depan: {
      pinggul: pinggulDepan,
      leher,
      bahu: bahuDepan,
      kakiKiri,
      kakiKanan,
      sikuKiri,
      tanganKiri,
      sikuKanan,
      tanganKanan,
      helm,
      urat,
      debu,
      tampak: k.depan.tampak,
      skalaUrat: k.depan.urat,
      tampakDebu: k.depan.debu,
    },
  };
}

