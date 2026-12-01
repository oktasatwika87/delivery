/**
 * Tes gerak layar yang mengikuti guliran.
 *
 * Fungsi di sini murni, jadi cukup dihitung dengan angka.
 */

import {
  halus,
  jepit,
  fraksiLangkah,
  JARAK_CIUT,
  nilaiGulir,
  posisiMotorBilah,
  xBilah,
  Y_BILAH,
} from './gerakGulir';

describe('gerak guiir', () => {
  it('nilai dijepit ke rentang nol sampai satu', () => {
    expect(jepit(-2)).toBe(0);
    expect(jepit(0.5)).toBe(0.5);
    expect(jepit(4)).toBe(1);
  });

  it('nilai halus di awal dan akhir bergerak lambat', () => {
    expect(halus(0)).toBe(0);
    expect(halus(0.5)).toBe(0.5);
    expect(halus(1)).toBe(1);
  });

  it('belum digulir semua nilai masih di awal', () => {
    const nilai = nilaiGulir(0, false);
    expect(nilai.pil).toBe(0);
    expect(nilai.garis).toBe(0);
    expect(nilai.judulOpasitas).toBe(1);
    expect(nilai.motorBilah).toBe(0);
  });

  it('badge judul mulai muncul setengah jalan', () => {
    expect(nilaiGulir(95, false).pil).toBe(0.5);
  });

  it('judul lama pudar habis saat digulir cukup jauh', () => {
    expect(nilaiGulir(110, false).judulOpasitas).toBe(0);
  });

  it('garis tumbuh di tengah jalan', () => {
    expect(nilaiGulir(150, false).garis).toBe(0.5);
  });

  it('garis penuh saat digulir paling jauh', () => {
    const nilai = nilaiGulir(200, false);
    expect(nilai.garis).toBe(1);
    const posisi = posisiMotorBilah({ x: 10, y: 20 }, { x: 100, y: 5 }, nilai.garis, false);
    expect(posisi.skala).toBeCloseTo(2 / 3, 5);
  });

  it('jarak ciut sama dengan ambang garis plus jarak garis', () => {
    expect(JARAK_CIUT).toBe(200);
  });

  it('di jarak ciut badge, garis, dan judul lama sudah penuh', () => {
    const nilai = nilaiGulir(JARAK_CIUT, false);
    expect(nilai.pil).toBe(1);
    expect(nilai.garis).toBe(1);
    expect(nilai.judulOpasitas).toBe(0);
  });

  it('judul lama tidak digeser ke atas sebelum digulir', () => {
    expect(nilaiGulir(-20, false).judulGeser).toBe(0);
  });

  it('dengan kurangi gerakan garis langsung penuh setelah ambang', () => {
    expect(nilaiGulir(119, true).garis).toBe(0);
    expect(nilaiGulir(121, true).garis).toBe(1);
  });

  it('dengan kurangi gerakan judul lama tetap di tempat dan motor ikut garis', () => {
    const nilai = nilaiGulir(200, true);
    expect(nilai.judulGeser).toBe(0);
    expect(nilai.judulOpasitas).toBe(1);
    expect(nilai.motorBilah).toBe(1);
  });

  it('fraksi langkah dihitung dari empat langkah', () => {
    expect(fraksiLangkah(null)).toBeNull();
    expect(fraksiLangkah(1)).toBe(0);
    expect(fraksiLangkah(4)).toBe(1);
  });

  it('badge motor di bilah mengikuti lebar area', () => {
    expect(xBilah(360, 2 / 3)).toBeCloseTo(234.67, 2);
  });

  it('ketinggian bilah diukur dari tepi atas area gulir', () => {
    expect(Y_BILAH).toBe(-3.5);
  });

  it('badge motor bercampur antara rute dan bilah', () => {
    const rute = { x: 40, y: 60 };
    const bilah = { x: 200, y: -3.5 };

    const awal = posisiMotorBilah(rute, bilah, 0, false);
    expect(awal.x).toBe(40);
    expect(awal.y).toBe(60);
    expect(awal.skala).toBe(1);

    const tengah = posisiMotorBilah(rute, bilah, 0.5, false);
    expect(tengah.x).toBe(120);
    expect(tengah.y).toBe(28.25);
    expect(tengah.skala).toBeCloseTo(5 / 6, 5);

    const akhir = posisiMotorBilah(rute, bilah, 1, false);
    expect(akhir.x).toBe(200);
    expect(akhir.y).toBe(-3.5);
    expect(akhir.skala).toBeCloseTo(2 / 3, 5);
  });

  it('dengan kurangi gerakan badge motor langsung di bilah', () => {
    const posisi = posisiMotorBilah({ x: 40, y: 60 }, { x: 200, y: -3.5 }, 0, true);
    expect(posisi.x).toBe(200);
    expect(posisi.y).toBe(-3.5);
    expect(posisi.skala).toBe(2 / 3);
  });
});
