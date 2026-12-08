/**
 * Tes jadwal gerak layar Masuk dan Daftar.
 *
 * Jadwal dipakai bersama oleh layar masuk dan layar daftar, jadi nilainya
 * dikunci di sini supaya tidak berubah diam-diam.
 */

import {
  JADWAL_KE_DAFTAR,
  JADWAL_KE_MASUK,
  JADWAL_MASUK_PERTAMA,
  JADWAL_SUKSES_DAFTAR,
  JADWAL_SUKSES_MASUK,
} from './jadwalMasuk';

describe('jadwal gerak masuk', () => {
  it('jadwal pemasangan layar masuk', () => {
    expect(JADWAL_MASUK_PERTAMA).toEqual({
      panel: { jeda: 0, durasi: 560 },
      logo: { jeda: 260, durasi: 260 },
      helm: 320,
      nama: { jeda: 340, durasi: 380 },
      kalimat: { jeda: 440, durasi: 300 },
      rute: { jeda: 250, durasi: 600 },
      cahaya: { jeda: 650, durasi: 300 },
      pengendara: { jeda: 700, durasi: 900 },
      angguk: 1600,
      lambai: 2100,
      form: 420,
    });
  });

  it('jadwal pindah dari masuk ke daftar', () => {
    expect(JADWAL_KE_DAFTAR).toEqual({
      tinggi: { jeda: 0, durasi: 380 },
      pudar: { jeda: 0, durasi: 120 },
      pengendara: { jeda: 0, durasi: 380 },
      form: 150,
    });
  });

  it('jadwal pindah dari daftar ke masuk', () => {
    expect(JADWAL_KE_MASUK).toEqual({
      tinggi: { jeda: 0, durasi: 380 },
      kalimat: { jeda: 0, durasi: 180 },
      rute: { jeda: 120, durasi: 600 },
      cahaya: { jeda: 450, durasi: 300 },
      pengendara: { jeda: 150, durasi: 900 },
      angguk: 1050,
      lambai: 1500,
      form: 150,
    });
  });

  it('jadwal masuk berhasil', () => {
    expect(JADWAL_SUKSES_MASUK).toEqual({
      pengendara: { jeda: 700, durasi: 700 },
      form: { jeda: 1000, durasi: 260 },
      selesai: 1400,
    });
  });

  it('jadwal daftar berhasil', () => {
    expect(JADWAL_SUKSES_DAFTAR).toEqual({
      form: { jeda: 700, durasi: 260 },
      selesai: 960,
    });
  });
});
