/**
 * Unit tests untuk style.ts, vector source url harus TileJSON, bukan style JSON.
 */

import {
  buildTileStyle,
  LAPISAN_TULISAN_TERBAWAH,
  TILE_STYLE_URL,
  TILE_TILEJSON_URL,
} from './style';
import { alamatHuruf, HURUF_PETA } from './hurufPeta';
import { palette } from '../../theme/tokens';

// Mock react-native-config
jest.mock('react-native-config', () => ({
  __esModule: true,
  default: {
    API_BASE_URL: 'http://10.0.2.2:3000',
    TILE_BASE_URL: 'http://10.0.2.2:8080',
  },
}));

/** Kelas jalan yang digambar, kelas lain pakai lebar service. */
const KELAS_JALAN = [
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'minor',
  'service',
];

/** Lebar isi jalan per kelas di zoom 10 dan 16. */
const LEBAR_ISI_ZOOM_10: Record<string, number> = {
  motorway: 1.5,
  trunk: 1.5,
  primary: 1.2,
  secondary: 1,
  tertiary: 1,
  minor: 0.5,
  service: 0.3,
};

const LEBAR_ISI_ZOOM_16: Record<string, number> = {
  motorway: 12,
  trunk: 12,
  primary: 10,
  secondary: 8,
  tertiary: 8,
  minor: 6,
  service: 3,
};

/** Nilai ini larik. */
function adalahLarik(nilai: unknown): nilai is unknown[] {
  return Array.isArray(nilai);
}

/**
 * Baca lebar per kelas dari ekspresi match.
 * Bentuknya ['match', ['get','class'], 'motorway', 1.5, ..., nilaiBawaan].
 */
function bacaLebarKelas(ekspresi: unknown): Map<string, number> {
  const hasil = new Map<string, number>();
  const bagian = adalahLarik(ekspresi) ? ekspresi : [];
  let indeks = 2;
  while (indeks + 1 < bagian.length) {
    const label = bagian[indeks];
    const nilai = bagian[indeks + 1];
    if (typeof label === 'string' && typeof nilai === 'number') {
      hasil.set(label, nilai);
    }
    indeks += 2;
  }
  return hasil;
}

/** Ambil ekspresi match untuk zoom tertentu dari interpolate. */
function matchPerZoom(lebar: unknown, indeksZoom: number): Map<string, number> {
  const bagian = adalahLarik(lebar) ? lebar : [];
  return bacaLebarKelas(bagian[indeksZoom]);
}

/** Ambil nilai properti apa adanya, untuk properti yang belum ada di tipe layer. */
function ambilProperti(obj: unknown, kunci: string): unknown {
  if (typeof obj !== 'object' || obj === null) return undefined;
  const deskripsi = Object.getOwnPropertyDescriptor(obj, kunci);
  if (!deskripsi) return undefined;
  return deskripsi.value;
}

/**
 * Baca warna per kelas dari ekspresi match.
 *
 * Bentuknya ['match', ['get','class'], 'motorway', '#AEB6C5', ..., nilaiBawaan].
 */
function bacaWarnaKelas(ekspresi: unknown): Map<string, string> {
  const hasil = new Map<string, string>();
  const bagian = adalahLarik(ekspresi) ? ekspresi : [];
  let indeks = 2;
  while (indeks + 1 < bagian.length) {
    const label = bagian[indeks];
    const nilai = bagian[indeks + 1];
    if (typeof label === 'string' && typeof nilai === 'string') {
      hasil.set(label, nilai);
    }
    indeks += 2;
  }
  return hasil;
}

/**
 * Ambil lebar pada zoom tertentu dari ekspresi interpolate linear.
 *
 * Bentuknya ['interpolate', ['linear'], ['zoom'], 14, nilai14, 16, nilai16],
 * jadi nilai tiap zoom ada di indeks 4 dan 6.
 */
function lebarPerZoom(lebar: unknown, indeksNilai: number): number | undefined {
  const bagian = adalahLarik(lebar) ? lebar : [];
  const nilai = bagian[indeksNilai];
  return typeof nilai === 'number' ? nilai : undefined;
}

/**
 * Baca daftar kelas dari filter match.
 * Bentuknya ['match', ['get','class'], [kelas, ...], true, false].
 */
function bacaKelas(filter: unknown): Set<string> {
  const hasil = new Set<string>();
  const bagian = adalahLarik(filter) ? filter : [];
  const daftar = adalahLarik(bagian[2]) ? bagian[2] : [];
  for (const kelas of daftar) {
    if (typeof kelas === 'string') hasil.add(kelas);
  }
  return hasil;
}

/** Ambil nilai angka untuk satu label dari ekspresi match. */
function nilaiKelas(ekspresi: unknown, label: string): number | undefined {
  const bagian = adalahLarik(ekspresi) ? ekspresi : [];
  let indeks = 2;
  while (indeks + 1 < bagian.length) {
    const kunci = bagian[indeks];
    const nilai = bagian[indeks + 1];
    if (kunci === label && typeof nilai === 'number') return nilai;
    indeks += 2;
  }
  return undefined;
}

/** Ambil nilai bawaan dari ekspresi match, yaitu bagian terakhir. */
function nilaiBawaan(ekspresi: unknown): unknown {
  const bagian = adalahLarik(ekspresi) ? ekspresi : [];
  return bagian[bagian.length - 1];
}

/** Teks nama jalan, Jalan jadi Jl. dan Gang jadi Gg. */
const TEKS_NAMA_JALAN = [
  'let',
  'nama',
  ['coalesce', ['get', 'name:latin'], ['get', 'name']],
  [
    'case',
    ['==', ['index-of', 'Jalan ', ['var', 'nama']], 0],
    ['concat', 'Jl. ', ['slice', ['var', 'nama'], 6]],
    ['==', ['index-of', 'Gang ', ['var', 'nama']], 0],
    ['concat', 'Gg. ', ['slice', ['var', 'nama'], 5]],
    ['var', 'nama'],
  ],
];

describe('style', () => {
  describe('TILE_TILEJSON_URL', () => {
    test('menunjuk ke endpoint /data/bali.json', () => {
      expect(TILE_TILEJSON_URL).toBe('http://10.0.2.2:8080/data/bali.json');
    });
  });

  describe('TILE_STYLE_URL', () => {
    test('menunjuk ke endpoint /styles/bali/style.json', () => {
      expect(TILE_STYLE_URL).toBe('http://10.0.2.2:8080/styles/bali/style.json');
    });
  });

  describe('buildTileStyle', () => {
    test('id sumber vektor memuat generation', () => {
      expect(Object.keys(buildTileStyle(0).sources)).toContain('tiles-0');
      expect(Object.keys(buildTileStyle(7).sources)).toContain('tiles-7');
    });

    test('layer tile_roads menunjuk id sumber yang sama', () => {
      const style = buildTileStyle(3);
      const tileRoads = style.layers.find((l) => l.id === 'tile_roads');
      expect(tileRoads).toBeDefined();
      expect(tileRoads?.source).toBe('tiles-3');
    });

    test('url TileJSON tetap sama antar generation', () => {
      expect(buildTileStyle(0).sources['tiles-0'].url).toBe(
        'http://10.0.2.2:8080/data/bali.json',
      );
      expect(buildTileStyle(9).sources['tiles-9'].url).toBe(
        'http://10.0.2.2:8080/data/bali.json',
      );
    });

    test('dua generation berbeda menghasilkan id sumber berbeda', () => {
      const first = buildTileStyle(0);
      const second = buildTileStyle(1);
      expect(Object.keys(first.sources)).not.toEqual(Object.keys(second.sources));
    });

    test('layer tile_roads tetap pakai transportation dan warna putih', () => {
      const style = buildTileStyle(1);
      const tileRoads = style.layers.find((l) => l.id === 'tile_roads');
      expect(tileRoads?.['source-layer']).toBe('transportation');
      expect(tileRoads?.paint?.['line-color']).toBe(palette.white);
    });

    test('urutan layer dari latar sampai tulisan', () => {
      const style = buildTileStyle(2);
      expect(style.layers.map((layer) => layer.id)).toEqual([
        'background',
        'water',
        'park',
        'roads',
        'tile_gang_casing',
        'tile_gang',
        'tile_roads_casing',
        'tile_roads',
        'nama_tempat',
        'nama_jalan_kecil',
        'nama_jalan_besar',
      ]);
    });

    test('layer air dan taman memakai sumber ubin generation itu', () => {
      const style = buildTileStyle(5);
      const air = style.layers.find((l) => l.id === 'water');
      const taman = style.layers.find((l) => l.id === 'park');

      expect(air?.source).toBe('tiles-5');
      expect(air?.['source-layer']).toBe('water');
      expect(taman?.source).toBe('tiles-5');
      expect(taman?.['source-layer']).toBe('park');
    });

    test('dua layer jalan memakai filter kelas jalan', () => {
      const style = buildTileStyle(2);
      const casing = style.layers.find((l) => l.id === 'tile_roads_casing');
      const isi = style.layers.find((l) => l.id === 'tile_roads');
      const filterHarapan = ['match', ['get', 'class'], KELAS_JALAN, true, false];

      expect(ambilProperti(casing, 'filter')).toEqual(filterHarapan);
      expect(ambilProperti(isi, 'filter')).toEqual(filterHarapan);
    });

    test('lebar isi jalan per kelas di zoom 10 dan 16', () => {
      const style = buildTileStyle(2);
      const isi = style.layers.find((l) => l.id === 'tile_roads');

      const isi10 = matchPerZoom(isi?.paint?.['line-width'], 4);
      const isi16 = matchPerZoom(isi?.paint?.['line-width'], 6);

      for (const kelas of KELAS_JALAN) {
        expect(isi10.get(kelas)).toBe(LEBAR_ISI_ZOOM_10[kelas]);
        expect(isi16.get(kelas)).toBe(LEBAR_ISI_ZOOM_16[kelas]);
      }
    });

    test('lebar tepi jalan lebih besar dari isi di tiap kelas', () => {
      const style = buildTileStyle(2);
      const casing = style.layers.find((l) => l.id === 'tile_roads_casing');
      const isi = style.layers.find((l) => l.id === 'tile_roads');

      const isi10 = matchPerZoom(isi?.paint?.['line-width'], 4);
      const isi16 = matchPerZoom(isi?.paint?.['line-width'], 6);
      const tepi10 = matchPerZoom(casing?.paint?.['line-width'], 4);
      const tepi16 = matchPerZoom(casing?.paint?.['line-width'], 6);

      for (const kelas of KELAS_JALAN) {
        expect((tepi10.get(kelas) ?? 0) - (isi10.get(kelas) ?? 0)).toBeCloseTo(1);
        expect((tepi16.get(kelas) ?? 0) - (isi16.get(kelas) ?? 0)).toBeCloseTo(2);
      }
    });

    test('kelas jalan lain memakai lebar service sebagai nilai bawaan', () => {
      const style = buildTileStyle(2);
      const isi = style.layers.find((l) => l.id === 'tile_roads');
      const lebar = isi?.paint?.['line-width'];
      const bagian = adalahLarik(lebar) ? lebar : [];
      const match10 = adalahLarik(bagian[4]) ? bagian[4] : [];

      expect(match10[match10.length - 1]).toBe(LEBAR_ISI_ZOOM_10.service);
    });

    test('warna layer tetap terang', () => {
      const style = buildTileStyle(2);
      const latar = style.layers.find((l) => l.id === 'background');
      const air = style.layers.find((l) => l.id === 'water');
      const taman = style.layers.find((l) => l.id === 'park');
      const gang = style.layers.find((l) => l.id === 'tile_gang');
      const isi = style.layers.find((l) => l.id === 'tile_roads');

      expect(latar?.paint?.['background-color']).toBe(palette.mist100);
      expect(air?.paint?.['fill-color']).toBe('#CFE0F5');
      expect(taman?.paint?.['fill-color']).toBe('#DCEBD3');
      expect(gang?.paint?.['line-color']).toBe(palette.white);
      expect(isi?.paint?.['line-color']).toBe(palette.white);
    });

    test('warna tepi jalan berbeda per kelas', () => {
      const style = buildTileStyle(2);
      const casing = style.layers.find((l) => l.id === 'tile_roads_casing');
      const warna = bacaWarnaKelas(casing?.paint?.['line-color']);

      expect(warna.get('motorway')).toBe('#AEB6C5');
      expect(warna.get('trunk')).toBe('#AEB6C5');
      expect(warna.get('primary')).toBe('#AEB6C5');
      expect(warna.get('secondary')).toBe('#C4CAD6');
      expect(warna.get('tertiary')).toBe('#C4CAD6');
    });

    test('warna bawaan tepi jalan sama dengan warna tanpa kelas', () => {
      const style = buildTileStyle(2);
      const casing = style.layers.find((l) => l.id === 'tile_roads_casing');
      const bagian = adalahLarik(casing?.paint?.['line-color'])
        ? (casing?.paint?.['line-color'] as unknown[])
        : [];

      expect(bagian[bagian.length - 1]).toBe('#DCE0E8');
    });

    test('dua layer gang memakai sumber ubin dan transportation', () => {
      const style = buildTileStyle(4);
      const casingGang = style.layers.find((l) => l.id === 'tile_gang_casing');
      const gang = style.layers.find((l) => l.id === 'tile_gang');

      expect(casingGang?.source).toBe('tiles-4');
      expect(casingGang?.['source-layer']).toBe('transportation');
      expect(gang?.source).toBe('tiles-4');
      expect(gang?.['source-layer']).toBe('transportation');
    });

    test('layer gang hanya digambar dari zoom 14', () => {
      const style = buildTileStyle(2);
      const casingGang = style.layers.find((l) => l.id === 'tile_gang_casing');
      const gang = style.layers.find((l) => l.id === 'tile_gang');

      expect(ambilProperti(casingGang, 'minzoom')).toBe(14);
      expect(ambilProperti(gang, 'minzoom')).toBe(14);
    });

    test('layer gang hanya memuat kelas path dan track', () => {
      const style = buildTileStyle(2);
      const casingGang = style.layers.find((l) => l.id === 'tile_gang_casing');
      const gang = style.layers.find((l) => l.id === 'tile_gang');
      const filterHarapan = ['match', ['get', 'class'], ['path', 'track'], true, false];

      expect(ambilProperti(casingGang, 'filter')).toEqual(filterHarapan);
      expect(ambilProperti(gang, 'filter')).toEqual(filterHarapan);
    });

    test('layer gang memakai ujung dan sambungan bulat', () => {
      const style = buildTileStyle(2);
      const casingGang = style.layers.find((l) => l.id === 'tile_gang_casing');
      const gang = style.layers.find((l) => l.id === 'tile_gang');

      expect(casingGang?.layout?.['line-cap']).toBe('round');
      expect(casingGang?.layout?.['line-join']).toBe('round');
      expect(gang?.layout?.['line-cap']).toBe('round');
      expect(gang?.layout?.['line-join']).toBe('round');
    });

    test('lebar tepi gang lebih besar dari isi gang di zoom 14 dan 16', () => {
      const style = buildTileStyle(2);
      const casingGang = style.layers.find((l) => l.id === 'tile_gang_casing');
      const gang = style.layers.find((l) => l.id === 'tile_gang');

      const isi14 = lebarPerZoom(gang?.paint?.['line-width'], 4);
      const isi16 = lebarPerZoom(gang?.paint?.['line-width'], 6);
      const tepi14 = lebarPerZoom(casingGang?.paint?.['line-width'], 4);
      const tepi16 = lebarPerZoom(casingGang?.paint?.['line-width'], 6);

      expect(isi14).toBe(1);
      expect(isi16).toBe(2.5);
      expect(tepi14).toBe(2);
      expect(tepi16).toBe(4);
      expect((tepi14 ?? 0) - (isi14 ?? 0)).toBeGreaterThan(0);
      expect((tepi16 ?? 0) - (isi16 ?? 0)).toBeGreaterThan(0);
    });

    test('warna tepi gang sama dengan warna tepi jalan biasa', () => {
      const style = buildTileStyle(2);
      const casingGang = style.layers.find((l) => l.id === 'tile_gang_casing');

      expect(casingGang?.paint?.['line-color']).toBe('#DCE0E8');
    });

    test('kelas path dan track tidak masuk kelas jalan yang digambar', () => {
      const style = buildTileStyle(2);
      const isi = style.layers.find((l) => l.id === 'tile_roads');
      const bagian = adalahLarik(isi?.paint?.['line-width']) ? isi?.paint?.['line-width'] : [];
      const larik = adalahLarik(bagian) ? bagian : [];

      expect(larik).not.toContain('path');
      expect(larik).not.toContain('track');
    });

    test('dua layer jalan memakai ujung dan sambungan bulat', () => {
      const style = buildTileStyle(2);
      const casing = style.layers.find((l) => l.id === 'tile_roads_casing');
      const isi = style.layers.find((l) => l.id === 'tile_roads');

      expect(casing?.layout?.['line-cap']).toBe('round');
      expect(casing?.layout?.['line-join']).toBe('round');
      expect(isi?.layout?.['line-cap']).toBe('round');
      expect(isi?.layout?.['line-join']).toBe('round');

      // Ujung dan sambungan bukan properti cat, jadi tidak boleh ada di sana.
      expect(casing?.paint?.['line-cap']).toBeUndefined();
      expect(casing?.paint?.['line-join']).toBeUndefined();
      expect(isi?.paint?.['line-cap']).toBeUndefined();
      expect(isi?.paint?.['line-join']).toBeUndefined();
    });
  });

  describe('lapisan tulisan', () => {
    /** Ambil layer tulisan dengan id tertentu. */
    function layer(style: ReturnType<typeof buildTileStyle>, id: string) {
      return style.layers.find((l) => l.id === id);
    }

    /** Ambil tiga layer tulisan, dari yang paling bawah. */
    function layerTulisan(style: ReturnType<typeof buildTileStyle>) {
      const awal = style.layers.findIndex((l) => l.id === LAPISAN_TULISAN_TERBAWAH);
      return style.layers.slice(awal);
    }

    test('gaya memakai alamat huruf yang benar', () => {
      expect(buildTileStyle(1).glyphs).toBe(alamatHuruf('android'));
    });

    test('tiga layer tulisan memakai sumber ubin generation itu', () => {
      const style = buildTileStyle(6);
      const tempat = layer(style, 'nama_tempat');
      const kecil = layer(style, 'nama_jalan_kecil');
      const besar = layer(style, 'nama_jalan_besar');

      expect(tempat?.source).toBe('tiles-6');
      expect(kecil?.source).toBe('tiles-6');
      expect(besar?.source).toBe('tiles-6');
      expect(tempat?.['source-layer']).toBe('place');
      expect(kecil?.['source-layer']).toBe('transportation_name');
      expect(besar?.['source-layer']).toBe('transportation_name');
    });

    test('layer tulisan terendah dan semua layer sesudahnya bertipe symbol', () => {
      const style = buildTileStyle(2);
      expect(LAPISAN_TULISAN_TERBAWAH).toBe('nama_tempat');

      const tulisan = layerTulisan(style);
      expect(tulisan.length).toBe(3);
      for (const satu of tulisan) {
        expect(satu.type).toBe('symbol');
      }
    });

    test('tiap layer tulisan memakai satu huruf yang ada di daftar huruf', () => {
      const style = buildTileStyle(2);
      for (const satu of layerTulisan(style)) {
        const huruf = satu.layout?.['text-font'];
        expect(adalahLarik(huruf)).toBe(true);
        if (!adalahLarik(huruf)) continue;
        expect(huruf).toHaveLength(1);
        expect(Object.values(HURUF_PETA)).toContain(huruf[0]);
      }
    });

    test('tiap kelas jalan yang digambar punya tepat satu layer nama', () => {
      const style = buildTileStyle(2);
      const besar = bacaKelas(layer(style, 'nama_jalan_besar')?.filter);
      const kecil = bacaKelas(layer(style, 'nama_jalan_kecil')?.filter);
      const digambar = [...KELAS_JALAN, 'path', 'track'];

      for (const kelas of digambar) {
        const jumlah = (besar.has(kelas) ? 1 : 0) + (kecil.has(kelas) ? 1 : 0);
        expect(jumlah).toBe(1);
      }
      expect(besar.size + kecil.size).toBe(digambar.length);
    });

    test('nama jalan besar digambar dari zoom 12 dengan huruf tebal', () => {
      const style = buildTileStyle(2);
      const besar = layer(style, 'nama_jalan_besar');

      expect(ambilProperti(besar, 'minzoom')).toBe(12);
      expect(besar?.layout?.['text-font']).toEqual([HURUF_PETA.tebal]);
      expect(besar?.paint?.['text-color']).toBe(palette.charcoal750);
      expect(besar?.paint?.['text-halo-color']).toBe(palette.white);
      expect(besar?.paint?.['text-halo-width']).toBe(1.75);
      expect(lebarPerZoom(besar?.layout?.['text-size'], 4)).toBe(11);
      expect(lebarPerZoom(besar?.layout?.['text-size'], 6)).toBe(12.5);
      expect(lebarPerZoom(besar?.layout?.['text-size'], 8)).toBe(15);
      expect(bacaKelas(besar?.filter)).toEqual(
        new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']),
      );
    });

    test('nama jalan kecil digambar dari zoom 15 dengan huruf sedang', () => {
      const style = buildTileStyle(2);
      const kecil = layer(style, 'nama_jalan_kecil');

      expect(ambilProperti(kecil, 'minzoom')).toBe(15);
      expect(kecil?.layout?.['text-font']).toEqual([HURUF_PETA.sedang]);
      expect(kecil?.paint?.['text-color']).toBe('#4A4F60');
      expect(kecil?.paint?.['text-halo-color']).toBe(palette.white);
      expect(kecil?.paint?.['text-halo-width']).toBe(1.5);
      expect(lebarPerZoom(kecil?.layout?.['text-size'], 4)).toBe(11);
      expect(lebarPerZoom(kecil?.layout?.['text-size'], 6)).toBe(13);
      expect(bacaKelas(kecil?.filter)).toEqual(
        new Set(['minor', 'service', 'path', 'track']),
      );
    });

    test('kedua layer nama jalan menata hurufnya di garis jalan', () => {
      const style = buildTileStyle(2);
      for (const id of ['nama_jalan_kecil', 'nama_jalan_besar']) {
        const satu = layer(style, id);
        expect(satu?.layout?.['symbol-placement']).toBe('line');
        expect(satu?.layout?.['symbol-spacing']).toBe(250);
        expect(satu?.layout?.['text-letter-spacing']).toBe(0.01);
        expect(satu?.layout?.['text-rotation-alignment']).toBe('map');
      }
    });

    test('nama tempat digambar sampai zoom 15', () => {
      const style = buildTileStyle(2);
      const tempat = layer(style, 'nama_tempat');

      expect(ambilProperti(tempat, 'maxzoom')).toBe(15);
      expect(tempat?.layout?.['text-font']).toEqual([HURUF_PETA.tebal]);
      expect(tempat?.layout?.['text-field']).toEqual([
        'coalesce',
        ['get', 'name:latin'],
        ['get', 'name'],
      ]);
      expect(tempat?.layout?.['symbol-sort-key']).toEqual(['get', 'rank']);
      expect(tempat?.layout?.['text-max-width']).toBe(7);
      expect(tempat?.layout?.['text-padding']).toBe(6);
      expect(tempat?.paint?.['text-color']).toBe(palette.slate600);
      expect(tempat?.paint?.['text-halo-color']).toBe(palette.white);
      expect(tempat?.paint?.['text-halo-width']).toBe(1.75);
    });

    test('ukuran tulisan nama tempat beda antara kota dan sisanya', () => {
      const style = buildTileStyle(2);
      const ukuran = layer(style, 'nama_tempat')?.layout?.['text-size'];
      const bagian = adalahLarik(ukuran) ? ukuran : [];

      expect(nilaiKelas(bagian[4], 'city')).toBe(15);
      expect(nilaiBawaan(bagian[4])).toBe(12);
      expect(nilaiKelas(bagian[6], 'city')).toBe(18);
      expect(nilaiBawaan(bagian[6])).toBe(13);
    });

    test('filter nama tempat tiga tahap zoom', () => {
      const style = buildTileStyle(2);
      const filter = layer(style, 'nama_tempat')?.filter;
      const bagian = adalahLarik(filter) ? filter : [];

      expect(bagian[0]).toBe('step');
      expect(bagian[1]).toEqual(['zoom']);
      expect(bacaKelas(bagian[2])).toEqual(new Set(['city', 'town']));
      expect(bagian[3]).toBe(12);
      expect(bacaKelas(bagian[4])).toEqual(new Set(['city', 'town', 'suburb']));
      expect(bagian[5]).toBe(13);
      expect(bacaKelas(bagian[6])).toEqual(new Set(['village', 'suburb']));
    });

    test('teks nama jalan sama di kedua layer nama jalan', () => {
      const style = buildTileStyle(2);
      const kecil = layer(style, 'nama_jalan_kecil');
      const besar = layer(style, 'nama_jalan_besar');

      expect(kecil?.layout?.['text-field']).toEqual(TEKS_NAMA_JALAN);
      expect(besar?.layout?.['text-field']).toEqual(TEKS_NAMA_JALAN);
    });

    test('properti tata letak tulisan tidak ada di paint', () => {
      const gaya = [
        'text-font',
        'text-field',
        'text-size',
        'text-max-width',
        'text-padding',
        'text-letter-spacing',
        'text-rotation-alignment',
        'symbol-placement',
        'symbol-spacing',
        'symbol-sort-key',
      ];
      const cat = ['text-color', 'text-halo-color', 'text-halo-width'];
      const style = buildTileStyle(2);

      for (const satu of layerTulisan(style)) {
        for (const kunci of gaya) {
          expect(satu.paint?.[kunci]).toBeUndefined();
        }
        for (const kunci of cat) {
          expect(satu.layout?.[kunci]).toBeUndefined();
        }
      }
    });
  });
});
