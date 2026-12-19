/**
 * Unit tests untuk style.ts, vector source url harus TileJSON, bukan style JSON.
 */

import { buildTileStyle, TILE_STYLE_URL, TILE_TILEJSON_URL } from './style';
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

    test('urutan layer dari latar sampai dua layer jalan ubin', () => {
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
});
