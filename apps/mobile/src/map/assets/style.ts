/**
 * Konstanta gaya peta. Ubin OSM disajikan sendiri lewat tileserver-gl:
 *   - Style: ${TILE_BASE_URL}/styles/bali/style.json
 *   - Ubin: ${TILE_BASE_URL}/data/bali/{z}/{x}/{y}.pbf
 *
 * MapScreen memakai buildTileStyle, yang sumber ubinnya menunjuk TileJSON
 * (TILE_TILEJSON_URL). Paket offline diunduh offlineStorage dari style.json
 * server, yang menunjuk TileJSON yang sama, jadi peta dan paket offline memakai
 * URL ubin yang sama.
 *
 * Tulisan nama jalan dan nama tempat hanya ada di gaya ini, tidak di style.json
 * server. Datanya sudah ada di ubin yang sama, jadi paket yang sudah tersimpan
 * di HP ikut bertulisan.
 */

import Config from 'react-native-config';
import { Platform } from 'react-native';

import { palette } from '../../theme/tokens';
import { alamatHuruf, HURUF_PETA } from './hurufPeta';

/**
 * Warna ubin. Tetap terang di kedua tema, jadi konstanta di berkas ini,
 * bukan token tema.
 */
const WARNA_LATAR = palette.mist100;
const WARNA_AIR = '#CFE0F5';
const WARNA_TAMAN = '#DCEBD3';
const WARNA_JALAN = palette.white;
const WARNA_TEPI_JALAN = '#DCE0E8';
const WARNA_TEPI_JALAN_BESAR = '#AEB6C5';
const WARNA_TEPI_JALAN_SEDANG = '#C4CAD6';
const WARNA_TULISAN_JALAN_KECIL = '#4A4F60';

/** Kelas jalan yang digambar. Kelas lain memakai lebar service. */
const KELAS_JALAN = [
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'minor',
  'service',
];

/** Kelas jalan yang namanya digambar dengan huruf tebal. */
const KELAS_NAMA_BESAR = [
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
];

/** Kelas jalan kecil yang namanya digambar dengan huruf sedang. */
const KELAS_NAMA_KECIL = ['minor', 'service', 'path', 'track'];

/**
 * Teks nama jalan. Jalan jadi Jl. dan Gang jadi Gg., hanya di awal nama.
 */
const TEKS_NAMA_JALAN: unknown[] = [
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

/**
 * Alamat style.json di tileserver-gl. Dipakai offlineStorage sebagai styleURL offline pack;
 * MapView tidak memakainya langsung.
 */
export const TILE_STYLE_URL = `${Config.TILE_BASE_URL}/styles/bali/style.json`;

/**
 * TileJSON endpoint dari tileserver-gl.
 * style.json di server mereferensikan ini sebagai vector source, jadi style object
 * yang dipakai MapView harus menunjuk ke sini, bukan ke style.json.
 */
export const TILE_TILEJSON_URL = `${Config.TILE_BASE_URL}/data/bali.json`;

/**
 * Layer tulisan yang paling bawah. Semua layer tulisan ada di atasnya, jadi
 * garis rute bisa digambar di bawah tulisan tapi di atas jalan.
 */
export const LAPISAN_TULISAN_TERBAWAH = 'nama_tempat';

/** Bentuk objek gaya untuk MapView.mapStyle. */
export type TileStyle = {
  version: number;
  name: string;
  glyphs?: string;
  sources: Record<string, { type: string; url?: string; data?: unknown }>;
  layers: Array<{
    id: string;
    type: string;
    source?: string;
    'source-layer'?: string;
    minzoom?: number;
    maxzoom?: number;
    paint?: Record<string, unknown>;
    filter?: unknown[];
    layout?: Record<string, unknown>;
  }>;
};

/** Tambah jumlah ke lebar semua kelas jalan. */
function tambahLebar(nilai: Record<string, number>, jumlah: number): Record<string, number> {
  const hasil: Record<string, number> = {};
  for (const kelas of KELAS_JALAN) {
    hasil[kelas] = nilai[kelas] + jumlah;
  }
  return hasil;
}

/** Bentuk ekspresi match, lebar per kelas jalan dengan nilai bawaan service. */
function matchLebar(nilai: Record<string, number>): unknown[] {
  const bagian: unknown[] = ['match', ['get', 'class']];
  for (const kelas of KELAS_JALAN) {
    bagian.push(kelas, nilai[kelas]);
  }
  bagian.push(nilai.service);
  return bagian;
}

/** Lebar isi jalan, interpolate antara zoom 10 dan 16. */
function lebarIsiJalan(): unknown[] {
  return [
    'interpolate',
    ['exponential', 1.5],
    ['zoom'],
    10,
    matchLebar(LEBAR_ISI_ZOOM_10),
    16,
    matchLebar(LEBAR_ISI_ZOOM_16),
  ];
}

/** Lebar tepi jalan, isi ditambah 1 di zoom 10 dan 2 di zoom 16. */
function lebarTepiJalan(): unknown[] {
  return [
    'interpolate',
    ['exponential', 1.5],
    ['zoom'],
    10,
    matchLebar(tambahLebar(LEBAR_ISI_ZOOM_10, 1)),
    16,
    matchLebar(tambahLebar(LEBAR_ISI_ZOOM_16, 2)),
  ];
}

/** Filter layer jalan, cuma kelas jalan yang digambar. */
function filterJalan(): unknown[] {
  return ['match', ['get', 'class'], KELAS_JALAN, true, false];
}

/** Filter layer gang, cuma jalur kecil dan jalan setapak. */
function filterGang(): unknown[] {
  return ['match', ['get', 'class'], ['path', 'track'], true, false];
}

/** Filter kelas, cuma kelas yang disebut yang lolos. */
function filterKelas(kelas: string[]): unknown[] {
  return ['match', ['get', 'class'], kelas, true, false];
}

/**
 * Filter nama tempat, tiga tahap zoom. Di zoom jauh yang tampil kota dan
 * kecamatan, di zoom sedang ditambah bagian kota, di zoom dekat tinggal desa
 * dan bagian kota.
 */
function filterTempat(): unknown[] {
  return [
    'step',
    ['zoom'],
    filterKelas(['city', 'town']),
    12,
    filterKelas(['city', 'town', 'suburb']),
    13,
    filterKelas(['village', 'suburb']),
  ];
}

/**
 * Warna tepi jalan per kelas.
 *
 * Jalan besar tepinya lebih gelap, jadi jelas beda dari jalan kecil waktu
 * zoom jauh. Kelas lain memakai warna tepi biasa.
 */
function warnaTepiJalan(): unknown[] {
  return [
    'match',
    ['get', 'class'],
    'motorway',
    WARNA_TEPI_JALAN_BESAR,
    'trunk',
    WARNA_TEPI_JALAN_BESAR,
    'primary',
    WARNA_TEPI_JALAN_BESAR,
    'secondary',
    WARNA_TEPI_JALAN_SEDANG,
    'tertiary',
    WARNA_TEPI_JALAN_SEDANG,
    WARNA_TEPI_JALAN,
  ];
}

/** Lebar gang, interpolate linear antara zoom 14 dan 16. */
function lebarGang(lebar14: number, lebar16: number): unknown[] {
  return ['interpolate', ['linear'], ['zoom'], 14, lebar14, 16, lebar16];
}

/**
 * Gaya untuk MapScreen.mapStyle. Layer roads memakai GeoJSON kosong
 * (local_roads) sebagai cadangan; tile_roads menggambar jalan dari
 * tileserver-gl, atau dari cache saat offline.
 *
 * Ubin punya lapisan air, taman, dan jalan. Jalan digambar dua lapis,
 * tepi lebih lebar dari isi, dan lebar tiap kelas jalan beda sendiri.
 * Gang dan jalan setapak digambar sendiri, baru dari zoom 14, karena
 * di zoom jauh jumlah gangnya terlalu banyak untuk digambar.
 *
 * Id sumber ubin memakai generation. MapLibre tidak pernah meminta ulang ubin
 * yang gagal dimuat, jadi id diganti supaya ubin diminta lagi setelah koneksi
 * pulih.
 *
 * Tulisan digambar di atas layer jalan: nama tempat, nama jalan kecil, lalu
 * nama jalan besar paling atas. MapLibre memberi tempat lebih dulu ke layer
 * paling atas, jadi waktu berebut tempat nama jalan besar yang menang.
 */
export function buildTileStyle(generation: number): TileStyle {
  const tileSourceId = `tiles-${generation}`;
  return {
    version: 8,
    name: 'Offline Tile Style',
    glyphs: alamatHuruf(Platform.OS),
    sources: {
      local_roads: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      [tileSourceId]: {
        type: 'vector',
        url: TILE_TILEJSON_URL,
      },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': WARNA_LATAR } },
      {
        id: 'water',
        type: 'fill',
        source: tileSourceId,
        'source-layer': 'water',
        paint: { 'fill-color': WARNA_AIR },
      },
      {
        id: 'park',
        type: 'fill',
        source: tileSourceId,
        'source-layer': 'park',
        paint: { 'fill-color': WARNA_TAMAN },
      },
      {
        id: 'roads',
        type: 'line',
        source: 'local_roads',
        paint: { 'line-color': '#c8beb4', 'line-width': 2 },
      },
      {
        id: 'tile_gang_casing',
        type: 'line',
        source: tileSourceId,
        'source-layer': 'transportation',
        minzoom: 14,
        filter: filterGang(),
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': WARNA_TEPI_JALAN,
          'line-width': lebarGang(2, 4),
        },
      },
      {
        id: 'tile_gang',
        type: 'line',
        source: tileSourceId,
        'source-layer': 'transportation',
        minzoom: 14,
        filter: filterGang(),
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': WARNA_JALAN,
          'line-width': lebarGang(1, 2.5),
        },
      },
      {
        id: 'tile_roads_casing',
        type: 'line',
        source: tileSourceId,
        'source-layer': 'transportation',
        filter: filterJalan(),
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': warnaTepiJalan(),
          'line-width': lebarTepiJalan(),
        },
      },
      {
        id: 'tile_roads',
        type: 'line',
        source: tileSourceId,
        'source-layer': 'transportation',
        filter: filterJalan(),
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': WARNA_JALAN,
          'line-width': lebarIsiJalan(),
        },
      },
      {
        id: LAPISAN_TULISAN_TERBAWAH,
        type: 'symbol',
        source: tileSourceId,
        'source-layer': 'place',
        maxzoom: 15,
        filter: filterTempat(),
        layout: {
          'symbol-sort-key': ['get', 'rank'],
          'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
          'text-font': [HURUF_PETA.tebal],
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            10,
            ['match', ['get', 'class'], 'city', 15, 12],
            14,
            ['match', ['get', 'class'], 'city', 18, 13],
          ],
          'text-max-width': 7,
          'text-padding': 6,
        },
        paint: {
          'text-color': palette.slate600,
          'text-halo-color': palette.white,
          'text-halo-width': 1.75,
        },
      },
      {
        id: 'nama_jalan_kecil',
        type: 'symbol',
        source: tileSourceId,
        'source-layer': 'transportation_name',
        minzoom: 15,
        filter: filterKelas(KELAS_NAMA_KECIL),
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 250,
          'text-letter-spacing': 0.01,
          'text-rotation-alignment': 'map',
          'text-field': TEKS_NAMA_JALAN,
          'text-font': [HURUF_PETA.sedang],
          'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 16, 13],
        },
        paint: {
          'text-color': WARNA_TULISAN_JALAN_KECIL,
          'text-halo-color': palette.white,
          'text-halo-width': 1.5,
        },
      },
      {
        id: 'nama_jalan_besar',
        type: 'symbol',
        source: tileSourceId,
        'source-layer': 'transportation_name',
        minzoom: 12,
        filter: filterKelas(KELAS_NAMA_BESAR),
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': 250,
          'text-letter-spacing': 0.01,
          'text-rotation-alignment': 'map',
          'text-field': TEKS_NAMA_JALAN,
          'text-font': [HURUF_PETA.tebal],
          'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 14, 12.5, 16, 15],
        },
        paint: {
          'text-color': palette.charcoal750,
          'text-halo-color': palette.white,
          'text-halo-width': 1.75,
        },
      },
    ],
  };
}
