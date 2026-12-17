/**
 * Tes data wilayah peta offline.
 */

import { WILAYAH_PETA, formatUkuran } from './wilayahPeta';

describe('data wilayah peta', () => {
  test('tiga wilayah dengan nama paket lama', () => {
    expect(WILAYAH_PETA.map((wilayah) => wilayah.nama)).toEqual([
      'denpasar',
      'kuta-badung',
      'ubud',
    ]);
  });

  test('nama yang tampil di layar', () => {
    expect(WILAYAH_PETA.map((wilayah) => wilayah.label)).toEqual([
      'Denpasar',
      'Kuta',
      'Ubud',
    ]);
  });

  test('batas wilayah disalin apa adanya', () => {
    expect(WILAYAH_PETA[0].bounds).toEqual([
      [115.22, -8.63],
      [115.18, -8.67],
    ]);
    expect(WILAYAH_PETA[1].bounds).toEqual([
      [115.22, -8.69],
      [115.12, -8.75],
    ]);
    expect(WILAYAH_PETA[2].bounds).toEqual([
      [115.31, -8.46],
      [115.21, -8.54],
    ]);
  });
});

describe('formatUkuran()', () => {
  test('byte ditulis apa adanya', () => {
    expect(formatUkuran(512)).toBe('512 B');
  });

  test('kilobyte dibulatkan', () => {
    expect(formatUkuran(812 * 1024)).toBe('812 KB');
  });

  test('megabyte satu angka di belakang koma', () => {
    expect(formatUkuran(2.9 * 1024 * 1024)).toBe('2,9 MB');
  });
});
