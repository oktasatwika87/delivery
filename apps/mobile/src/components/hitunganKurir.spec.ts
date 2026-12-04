/**
 * Tes perhitungan gambar kurir bersandar.
 *
 * Yang diuji: sudut lengan dan tangan waktu tangannya di pinggang, lalu
 * geser dan opasitas kurir waktu masuk ke layar.
 */

import {
  DURASI_MASUK_KURIR,
  geserMasukKurir,
  JARAK_MASUK_KURIR,
  LEBIH_ATAS_KURIR,
  opasitasMasukKurir,
  SUDUT_LENGAN_PINGGANG,
  SUDUT_TANGAN_PINGGANG,
  sudutLenganKurir,
  sudutTanganKurir,
} from './hitunganKurir';

describe('hitungan kurir bersandar', () => {
  it('lengan yang sudah turun jadi lengan di pinggang', () => {
    expect(sudutLenganKurir(50)).toBe(-51);
    expect(sudutLenganKurir(50)).toBe(SUDUT_LENGAN_PINGGANG);
  });

  it('lengan yang terangkat tidak berputar', () => {
    // Nilainya nol, tandanya Minus nol karena dikali sudut yang negatif.
    expect(sudutLenganKurir(0)).toBeCloseTo(0, 5);
  });

  it('tangan di pinggang waktu lengan turun', () => {
    expect(sudutTanganKurir(50, 0)).toBeCloseTo(-150.2, 5);
    expect(sudutTanganKurir(50, 0)).toBe(SUDUT_TANGAN_PINGGANG);
  });

  it('tangan melambai seperti biasa waktu lengan terangkat', () => {
    expect(sudutTanganKurir(0, -24)).toBe(-24);
    expect(sudutTanganKurir(0, 14)).toBe(14);
  });

  it('kurir mulai di belakang lingkaran lalu ke tempatnya', () => {
    expect(geserMasukKurir(0)).toBe(JARAK_MASUK_KURIR);
    expect(geserMasukKurir(1)).toBe(0);
  });

  it('kurir tidak kelihatan sebelum masuk dan terlihat penuh setelahnya', () => {
    expect(opasitasMasukKurir(0)).toBe(0);
    expect(opasitasMasukKurir(0.2)).toBe(0.5);
    expect(opasitasMasukKurir(0.4)).toBe(1);
    expect(opasitasMasukKurir(1.1)).toBe(1);
  });

  it('ruang di atas lingkaran cukup buat kepala kurir', () => {
    expect(LEBIH_ATAS_KURIR).toBe(48);
    expect(DURASI_MASUK_KURIR).toBe(450);
  });
});
