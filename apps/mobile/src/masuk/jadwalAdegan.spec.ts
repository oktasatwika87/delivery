/**
 * Tes jadwal gerak adegan layar Masuk.
 *
 * Yang diuji: titik waktu tiap gerakan, dan angka jeda serta durasi di
 * jadwal masuk langsung.
 */

import type { TitikWaktu } from '../components/motion/presets';

import {
  GANTI_MODE,
  HELM_JATUH,
  JADWAL_FORM,
  MASUK_LANGSUNG,
  MOTOR_DATANG,
  SUKSES_MASUK,
  TITIK_ANGKAT,
  TITIK_ASAP_SEBAR,
  TITIK_ASAP_TAMPAK,
  TITIK_DEBU_SEBAR,
  TITIK_DEBU_TAMPAK,
  TITIK_JARI,
  TITIK_JEJAK_LEBAR,
  TITIK_JEJAK_TAMPAK,
  TITIK_KEPALA,
  TITIK_LAJU,
  TITIK_PELITA_SKALA,
  TITIK_PELITA_TAMPAK,
  TITIK_PERCIK_SKALA,
  TITIK_PERCIK_TAMPAK,
  TITIK_REM,
  TITIK_SOROT_SKALA,
  TITIK_SOROT_TAMPAK,
  TITIK_TUKIK,
} from './jadwalAdegan';

const SEMUA_TITIK: { nama: string; titik: TitikWaktu[] }[] = [
  { nama: 'jari', titik: TITIK_JARI },
  { nama: 'laju', titik: TITIK_LAJU },
  { nama: 'sorot skala', titik: TITIK_SOROT_SKALA },
  { nama: 'sorot tampak', titik: TITIK_SOROT_TAMPAK },
  { nama: 'rem', titik: TITIK_REM },
  { nama: 'tukik', titik: TITIK_TUKIK },
  { nama: 'kepala', titik: TITIK_KEPALA },
  { nama: 'percik tampak', titik: TITIK_PERCIK_TAMPAK },
  { nama: 'percik skala', titik: TITIK_PERCIK_SKALA },
  { nama: 'debu tampak', titik: TITIK_DEBU_TAMPAK },
  { nama: 'debu sebar', titik: TITIK_DEBU_SEBAR },
  { nama: 'pelita skala', titik: TITIK_PELITA_SKALA },
  { nama: 'pelita tampak', titik: TITIK_PELITA_TAMPAK },
  { nama: 'angkat', titik: TITIK_ANGKAT },
  { nama: 'asap tampak', titik: TITIK_ASAP_TAMPAK },
  { nama: 'asap sebar', titik: TITIK_ASAP_SEBAR },
  { nama: 'jejak tampak', titik: TITIK_JEJAK_TAMPAK },
  { nama: 'jejak lebar', titik: TITIK_JEJAK_LEBAR },
];

describe('titik waktu', () => {
  it('titik waktu mulai di 0, berakhir di 100, dan persennya naik', () => {
    for (const satu of SEMUA_TITIK) {
      expect(satu.titik[0].persen).toBe(0);
      expect(satu.titik[satu.titik.length - 1].persen).toBe(100);
      for (let index = 1; index < satu.titik.length; index += 1) {
        expect(satu.titik[index].persen).toBeGreaterThan(satu.titik[index - 1].persen);
      }
    }
  });

  it('ayun helm berakhir di 100 dengan persen naik', () => {
    const ayun = HELM_JATUH.ayun;

    expect(ayun[0].persen).toBe(24);
    expect(ayun[ayun.length - 1].persen).toBe(100);
    for (let index = 1; index < ayun.length; index += 1) {
      expect(ayun[index].persen).toBeGreaterThan(ayun[index - 1].persen);
    }
  });
});

describe('jadwal adegan', () => {
  it('motor datang: laju tetap 385 lalu rem 315', () => {
    const laju = Math.round(MOTOR_DATANG.durasi * MOTOR_DATANG.bagianLaju);

    expect(laju).toBe(385);
    expect(MOTOR_DATANG.durasi - laju).toBe(315);
  });

  it('jadwal masuk langsung', () => {
    expect(MASUK_LANGSUNG.penutup).toEqual({ jeda: 0, durasi: 300 });
    expect(MASUK_LANGSUNG.langit).toEqual({ jeda: 0, durasi: 700 });
    expect(MASUK_LANGSUNG.lembar).toEqual({ jeda: 60, durasi: 620 });
    expect(MASUK_LANGSUNG.motor).toBe(150);
    expect(MASUK_LANGSUNG.helm).toBe(370);
    expect(MASUK_LANGSUNG.halo).toEqual({ jeda: 370, durasi: 400 });
    expect(MASUK_LANGSUNG.nama).toEqual({ jeda: 420, durasi: 420 });
    expect(MASUK_LANGSUNG.kalimat).toEqual({ jeda: 560, durasi: 300 });
    expect(MASUK_LANGSUNG.lambai).toBe(1800);
  });

  it('anak form', () => {
    expect(JADWAL_FORM.muncul).toBe(380);
    expect(JADWAL_FORM.keDaftar).toBe(150);
    expect(JADWAL_FORM.keMasuk).toBe(150);
  });

  it('jadwal ganti mode', () => {
    expect(GANTI_MODE).toEqual({
      lapisan: 380,
      motorPergi: 380,
      motorTenang: 120,
      motorDatang: 150,
      kalimatHilang: 120,
      kalimatMuncul: 180,
      lambai: 1800,
    });
  });

  it('jadwal masuk berhasil', () => {
    expect(SUKSES_MASUK).toEqual({
      gulir: 450,
      strip: { jeda: 450, durasi: 220, kali: 8 },
      sorot: { jeda: 450, durasi: 500, skala: 1.6 },
      angkat: { jeda: 450, durasi: 760 },
      asap: { jeda: 530, durasi: 520 },
      jejak: { jeda: 570, durasi: 900 },
      motor: { jeda: 590, durasi: 720 },
      lembar: { jeda: 650, durasi: 420 },
      laju: { jeda: 690, durasi: 180 },
      merek: { jeda: 700, durasi: 300 },
      redup: { jeda: 1100, durasi: 520, tirai: 0.82 },
      selesai: 1650,
    });

    const bagian = [
      SUKSES_MASUK.motor,
      SUKSES_MASUK.lembar,
      SUKSES_MASUK.jejak,
      SUKSES_MASUK.merek,
      SUKSES_MASUK.redup,
    ];
    for (const satu of bagian) {
      expect(satu.jeda + satu.durasi).toBeLessThanOrEqual(SUKSES_MASUK.selesai);
    }
  });
});
