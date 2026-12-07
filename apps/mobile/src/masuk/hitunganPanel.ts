/**
 * Hitungan panel dan jalur untuk layar Masuk.
 *
 * Semua fungsi di berkas ini murni dan tanpa React, jadi hasilnya bisa
 * dipakai di dalam worklet.
 */

/** Lebar layar papan desain. */
export const LEBAR_DESAIN = 360;
/** Tinggi panel desain per mode, tanpa inset atas. */
export const TINGGI_PANEL = { masuk: 384, daftar: 262 } as const;
/** Tinggi form desain per mode. Angka dari desain, bukan hasil ukur. */
export const TINGGI_FORM = { masuk: 406, daftar: 534 } as const;
/** Jarak atas logo di dalam panel. */
export const JARAK_ATAS_LOGO = 64;
/** Potongan panel paling banyak di layar yang pendek. */
export const POTONG_PANEL_MAKS = 40;
/** Tempat diam pengendara, diukur sepanjang jalur dari titik awal rute. */
export const JARAK_DIAM_LEWAT_AWAL = 18;
/** Jumlah titik sampel tiap kurva. */
export const SAMPEL_PER_KURVA = 32;

/** Mode panel layar Masuk. */
export type ModePanel = 'masuk' | 'daftar';

/** Titik di layar. */
export interface Titik {
  x: number;
  y: number;
}

/** Jalur untuk pengendara di panel Masuk. */
export interface JalurPanel {
  /** Data path rute terlihat: satu M lalu dua C. */
  dRute: string;
  /** Panjang rute terlihat, dari sampel. */
  panjangRute: number;
  titikAwal: Titik;
  titikAkhir: Titik;
  /** Sampel seluruh jalur pengendara, urut dari titik mulai. */
  xs: number[];
  ys: number[];
  /** Arah jalur di tiap sampel dalam derajat; y ke bawah, jadi menanjak bernilai negatif. */
  sudut: number[];
  /** Jarak tempuh kumulatif sampai tiap sampel. */
  jarak: number[];
  /** Jarak tempat pengendara diam. */
  jarakDiam: number;
  /** Jarak ujung jalur, pengemudi sudah lewat tepi kanan. */
  jarakAkhir: number;
}

/** Titik mulai jalur, di luar layar di sisi kiri. */
const TITIK_MULAI: Titik = { x: -100, y: 344 };

/** Titik awal rute yang terlihat. */
const TITIK_AWAL_PAPAN: Titik = { x: 28, y: 344 };

/**
 * Titik kendali tiga kurva jalur di koordinat papan.
 *
 * Kurva pertama dan kedua terlihat di layar, kurva ketiga keluar dari tepi
 * kanan dan cuma dilewati pengendara.
 */
const KURVA: Titik[][] = [
  [
    { x: 28, y: 344 },
    { x: 92, y: 344 },
    { x: 110, y: 304 },
    { x: 170, y: 314 },
  ],
  [
    { x: 170, y: 314 },
    { x: 230, y: 324 },
    { x: 262, y: 344 },
    { x: 332, y: 300 },
  ],
  [
    { x: 332, y: 300 },
    { x: 352, y: 288 },
    { x: 400, y: 270 },
    { x: 480, y: 262 },
  ],
];

/** Titik pada kurva kubik di posisi t, dari nol sampai satu. */
function titikKurva(kurva: Titik[], t: number): Titik {
  const sisa = 1 - t;
  const a = sisa * sisa * sisa;
  const b = 3 * sisa * sisa * t;
  const c = 3 * sisa * t * t;
  const d = t * t * t;
  return {
    x: a * kurva[0].x + b * kurva[1].x + c * kurva[2].x + d * kurva[3].x,
    y: a * kurva[0].y + b * kurva[1].y + c * kurva[2].y + d * kurva[3].y,
  };
}

/** Arah kurva di posisi t, dipakai untuk memutar gambar. */
function turunanKurva(kurva: Titik[], t: number): Titik {
  const sisa = 1 - t;
  return {
    x:
      3 * sisa * sisa * (kurva[1].x - kurva[0].x) +
      6 * sisa * t * (kurva[2].x - kurva[1].x) +
      3 * t * t * (kurva[3].x - kurva[2].x),
    y:
      3 * sisa * sisa * (kurva[1].y - kurva[0].y) +
      6 * sisa * t * (kurva[2].y - kurva[1].y) +
      3 * t * t * (kurva[3].y - kurva[2].y),
  };
}

/** Angka untuk data path, dibulatkan dua angka di belakang koma. */
function angkaPath(daftar: number[]): string {
  return daftar.map((nilai) => String(Number(nilai.toFixed(2)))).join(' ');
}

/**
 * Letak panel dan jarak logo di dalam panel.
 *
 * Kalau ruangnya kurang, jarak atas logo yang dikurangi dulu, paling banyak
 * POTONG_PANEL_MAKS, sisanya nanti digulir. Panel memanjang ke balik status
 * bar lewat inset atas.
 */
export function tataPanel(
  tinggiRuang: number,
  insetAtas: number,
  insetBawah: number,
  mode: ModePanel,
): { tinggi: number; jarakAtas: number } {
  const kurang =
    insetAtas + TINGGI_PANEL[mode] + TINGGI_FORM[mode] + insetBawah - tinggiRuang;
  const potong = Math.min(Math.max(kurang, 0), POTONG_PANEL_MAKS);
  const tinggi = insetAtas + TINGGI_PANEL[mode] - potong;
  const jarakAtas = insetAtas + JARAK_ATAS_LOGO - potong;
  return { tinggi, jarakAtas };
}

/**
 * Jalur pengendara di panel, sudah dikonversi ke ukuran layar.
 *
 * Titik papan dikonversi dulu, baru kurvanya dihitung, jadi hasilnya
 * langsung bisa dipakai untuk gambar.
 */
export function jalurPanel(lebar: number, tinggiPanelMasuk: number): JalurPanel {
  const skala = lebar / LEBAR_DESAIN;
  const geserY = tinggiPanelMasuk - TINGGI_PANEL.masuk;
  const keLayar = (titik: Titik): Titik => ({
    x: titik.x * skala,
    y: titik.y + geserY,
  });

  const mulai = keLayar(TITIK_MULAI);
  const awal = keLayar(TITIK_AWAL_PAPAN);
  const kurva = KURVA.map((satu) => satu.map(keLayar));

  const xs: number[] = [mulai.x, awal.x];
  const ys: number[] = [mulai.y, awal.y];
  const sudut: number[] = [0, 0];

  for (const satu of kurva) {
    for (let i = 1; i <= SAMPEL_PER_KURVA; i += 1) {
      const t = i / SAMPEL_PER_KURVA;
      const titik = titikKurva(satu, t);
      const turunan = turunanKurva(satu, t);
      xs.push(titik.x);
      ys.push(titik.y);
      sudut.push((Math.atan2(turunan.y, turunan.x) * 180) / Math.PI);
    }
  }

  const jarak: number[] = [0];
  for (let i = 1; i < xs.length; i += 1) {
    const dx = xs[i] - xs[i - 1];
    const dy = ys[i] - ys[i - 1];
    jarak.push(jarak[i - 1] + Math.sqrt(dx * dx + dy * dy));
  }

  const ujungRute = 1 + 2 * SAMPEL_PER_KURVA;

  return {
    dRute: [
      `M${angkaPath([awal.x, awal.y])}`,
      `C${angkaPath([
        kurva[0][1].x,
        kurva[0][1].y,
        kurva[0][2].x,
        kurva[0][2].y,
        kurva[0][3].x,
        kurva[0][3].y,
      ])}`,
      `C${angkaPath([
        kurva[1][1].x,
        kurva[1][1].y,
        kurva[1][2].x,
        kurva[1][2].y,
        kurva[1][3].x,
        kurva[1][3].y,
      ])}`,
    ].join(' '),
    panjangRute: jarak[ujungRute] - jarak[1],
    titikAwal: awal,
    titikAkhir: kurva[1][3],
    xs,
    ys,
    sudut,
    jarak,
    jarakDiam: jarak[1] + JARAK_DIAM_LEWAT_AWAL,
    jarakAkhir: jarak[jarak.length - 1],
  };
}

/**
 * Titik di jalur untuk jarak tertentu.
 *
 * Jaraknya dijepit ke ujung jalur, lalu posisi dan arahnya diinterpolasi
 * lurus di ruas antara dua sampel.
 */
export function titikDiJalur(
  jalur: JalurPanel,
  jarak: number,
): { x: number; y: number; sudut: number } {
  'worklet';
  const batas = Math.min(Math.max(jarak, 0), jalur.jarakAkhir);
  const banyak = jalur.jarak.length;
  let i = 0;
  for (let k = 0; k < banyak - 1; k += 1) {
    if (jalur.jarak[k] <= batas && batas <= jalur.jarak[k + 1]) {
      i = k;
      break;
    }
  }
  const awal = jalur.jarak[i];
  const akhir = jalur.jarak[i + 1];
  const bagian = akhir === awal ? 0 : (batas - awal) / (akhir - awal);
  return {
    x: jalur.xs[i] + bagian * (jalur.xs[i + 1] - jalur.xs[i]),
    y: jalur.ys[i] + bagian * (jalur.ys[i + 1] - jalur.ys[i]),
    sudut: jalur.sudut[i] + bagian * (jalur.sudut[i + 1] - jalur.sudut[i]),
  };
}
