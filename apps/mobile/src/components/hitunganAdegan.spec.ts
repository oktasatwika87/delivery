/**
 * Tes perhitungan adegan jalan.
 *
 * Yang diuji: porsi jalan tiap langkah, posisi akhir motor, kemajuan adegan
 * ikut sisa jarak gulir sampai ujung isi, dan panjang garis biru.
 */

import { halus } from '../customer/gerakGulir';
import {
  fraksiRider,
  geserRider,
  geserTujuan,
  kemajuanMasuk,
  JARAK_RUMAH,
  LEBAR_RIDER,
  LEBAR_RUMAH,
  panjangGarisBiru,
  TEPI,
  UKURAN_RIDER_ADEGAN,
} from './hitunganAdegan';

describe('adegan jalan', () => {
  it('porsi jalan naik sama besar dari langkah dua sampai empat', () => {
    expect(fraksiRider(2)).toBeCloseTo(1 / 3);
    expect(fraksiRider(3)).toBeCloseTo(2 / 3);
    expect(fraksiRider(4)).toBe(1);
  });

  it('langkah satu belum jalan jadi tidak ada porsi', () => {
    expect(fraksiRider(1)).toBeNull();
  });

  it('langkah satu memarkir motor di paling kiri', () => {
    expect(geserTujuan(1, 312)).toBe(-80);
  });

  it('langkah empat berhenti di depan rumah', () => {
    // Rumah mulai di 254, tepi luar roda depan berhenti 10 dp di kirinya, jadi di 244.
    // Ujung roda depan di dalam gambar ada di 62, jadi gesernya 176.
    expect(geserTujuan(4, 312)).toBe(176);
  });

  it('langkah dua dan tiga berhenti di antara titik awal dan rumah', () => {
    expect(geserTujuan(2, 312)).toBeCloseTo(100 / 3, 5);
    expect(geserTujuan(3, 312)).toBeCloseTo(314 / 3, 5);
  });

  it('kalau lebar adegan belum diketahui motornya di luar kiri', () => {
    expect(geserTujuan(2, 0)).toBe(-LEBAR_RIDER);
    expect(geserTujuan(3, 0)).toBe(-LEBAR_RIDER);
    expect(geserTujuan(4, 0)).toBe(-LEBAR_RIDER);
  });

  it('langkah empat jarak tepi roda depan ke dinding rumah pas', () => {
    const geser = geserTujuan(4, 312);
    const kiriRumah = 312 - TEPI - LEBAR_RUMAH;
    const tepiRodaDepan =
      geser + UKURAN_RIDER_ADEGAN.ujungRodaDepanX + UKURAN_RIDER_ADEGAN.jariJariRoda;
    expect(kiriRumah - tepiRodaDepan).toBe(JARAK_RUMAH);
  });

  it('kalau sisa jarak gulir masih panjang kemajuannya nol', () => {
    // Isi 1000 dan tinggi gulir 600, jadi sisa jaraknya 400, masih di atas 160.
    expect(kemajuanMasuk(0, 600, 1000, false)).toBe(0);
  });

  it('kalau sisa jarak gulir setengahnya kemajuannya setengah', () => {
    // Sisa jaraknya 80, jadi setengah dari 160.
    expect(kemajuanMasuk(320, 600, 1000, false)).toBeCloseTo(halus(0.5), 5);
  });

  it('kalau sudah sampai ujung isi kemajuannya satu', () => {
    expect(kemajuanMasuk(400, 600, 1000, false)).toBe(1);
  });

  it('kalau gulir lewat ujung isi kemajuannya tetap satu', () => {
    expect(kemajuanMasuk(450, 600, 1000, false)).toBe(1);
  });

  it('kalau gerak dikurangi adegan dianggap sudah terlihat', () => {
    expect(kemajuanMasuk(0, 600, 1000, true)).toBe(1);
  });

  it('kalau tinggi gulir belum diketahui adegan dianggap sudah terlihat', () => {
    expect(kemajuanMasuk(0, 0, 1000, false)).toBe(1);
  });

  it('kalau tinggi isi belum diketahui adegan dianggap sudah terlihat', () => {
    expect(kemajuanMasuk(0, 600, 0, false)).toBe(1);
  });

  it('kemajuan nol memarkir motor di paling kiri', () => {
    expect(geserRider(0, 176)).toBe(-80);
  });

  it('kemajuan satu motor sudah di tujuan', () => {
    expect(geserRider(1, 176)).toBe(176);
  });

  it('kemajuan setengah motor di tengah jalan', () => {
    expect(geserRider(0.5, 176)).toBe(48);
  });

  it('garis biru di motor paling kiri masih nol', () => {
    expect(panjangGarisBiru(-80)).toBe(0);
  });

  it('garis biru tidak pernah negatif', () => {
    expect(panjangGarisBiru(-200)).toBe(0);
  });

  it('garis biru di langkah empat sampai roda depan', () => {
    expect(panjangGarisBiru(176)).toBe(214);
  });
});
