/**
 * Tes hitungan kotak dan tepi kamera rute.
 *
 * Kotak rute dipakai waktu kamera menampilkan seluruh garis, tepi rute
 * dipakai buat menjauhkan garis dari kartu dan pil.
 */

import { kotakRute, tepiRute, type TitikRute } from './kameraRute';
import { size, space } from '../theme/tokens';

describe('kotakRute', () => {
  it('garis melengkung menghasilkan kotak dari titik paling ujung', () => {
    const geometri: TitikRute[] = [
      [106.8, -6.2],
      [106.9, -6.15],
      [107.0, -6.1],
    ];

    expect(kotakRute(geometri)).toEqual({
      ne: [107.0, -6.1],
      sw: [106.8, -6.2],
    });
  });

  it('kotak diambil dari lng dan lat terbesar', () => {
    const geometri: TitikRute[] = [
      [106.8, -6.1],
      [106.9, -6.25],
      [106.7, -6.3],
    ];

    expect(kotakRute(geometri)).toEqual({
      ne: [106.9, -6.1],
      sw: [106.7, -6.3],
    });
  });

  it('garis dengan kurang dari dua titik tidak punya kotak', () => {
    expect(kotakRute([])).toBeNull();
    expect(kotakRute([[106.8, -6.2]])).toBeNull();
  });
});

describe('tepiRute', () => {
  it('tepi atas memperhitungkan pil dan tinggi pin', () => {
    const [atas] = tepiRute({ tinggiKartu: 80, jarakKartu: 120 });

    expect(atas).toBe(space[3] + size.status + space[3] + 44);
  });

  it('tepi kiri dan kanan sama-sama lebar', () => {
    const [, kanan, , kiri] = tepiRute({ tinggiKartu: 80, jarakKartu: 120 });

    expect(kanan).toBe(space[8] + space[4]);
    expect(kiri).toBe(space[8] + space[4]);
  });

  it('tepi bawah menjauhkan garis dari kartu', () => {
    const [, , bawah] = tepiRute({ tinggiKartu: 80, jarakKartu: 120 });

    expect(bawah).toBe(120 + 80 + space[6]);
  });
});
