/**
 * Tes teks rute.
 *
 * Jarak, durasi, judul angka, sumber perkiraan, dan baris alamat ditulis
 * buat kartu dan pil di layar rute.
 */

import {
  barisAlamat,
  baruDari,
  formatDurasi,
  formatJarak,
  judulAngka,
} from './teksRute';
import type { AlamatBaris } from '../screens/orderRowRead';

/** Waktu acuan buat semua tes waktu. */
const SEKARANG = new Date(2025, 8, 24, 14, 5).getTime();

describe('formatJarak', () => {
  it('jarak dibulatkan ke sepuluh meter dulu', () => {
    expect(formatJarak(994)).toBe('990 m');
    expect(formatJarak(850)).toBe('850 m');
    expect(formatJarak(124)).toBe('120 m');
  });

  it('jarak 1000 meter sampai di bawah 10000 meter pakai satu angka koma', () => {
    expect(formatJarak(1000)).toBe('1,0 km');
    expect(formatJarak(4200)).toBe('4,2 km');
  });

  it('batas pembulatan pindah satuan', () => {
    expect(formatJarak(995)).toBe('1,0 km');
    expect(formatJarak(9949)).toBe('9,9 km');
    expect(formatJarak(9950)).toBe('10 km');
    expect(formatJarak(9960)).toBe('10 km');
  });

  it('kilometer bulat tidak dibulatkan dua kali', () => {
    expect(formatJarak(10450)).toBe('10 km');
    expect(formatJarak(10500)).toBe('11 km');
  });

  it('jarak 10000 meter ke atas dibulatkan jadi kilometer bulat', () => {
    expect(formatJarak(10000)).toBe('10 km');
    expect(formatJarak(12345)).toBe('12 km');
  });
});

describe('formatDurasi', () => {
  it('durasi di bawah satu menit jadi satu menit', () => {
    expect(formatDurasi(0)).toBe('1 menit');
    expect(formatDurasi(29)).toBe('1 menit');
  });

  it('durasi di bawah satu jam ditulis dalam menit', () => {
    expect(formatDurasi(720)).toBe('12 menit');
    expect(formatDurasi(3540)).toBe('59 menit');
  });

  it('durasi satu jam ditulis dalam jam', () => {
    expect(formatDurasi(3600)).toBe('1 jam');
  });

  it('durasi lebih dari satu jam ditulis jam dan menit', () => {
    expect(formatDurasi(3900)).toBe('1 jam 5 menit');
    expect(formatDurasi(3660)).toBe('1 jam 1 menit');
  });
});

describe('judulAngka', () => {
  it('jarak dan durasi ada dua-duanya ditulis bareng', () => {
    expect(judulAngka(4200, 720)).toBe('4,2 km \u00b7 12 menit');
  });

  it('hanya satu angka yang ada ditulis angka itu', () => {
    expect(judulAngka(4200, undefined)).toBe('4,2 km');
    expect(judulAngka(undefined, 720)).toBe('12 menit');
  });

  it('tanpa angka sama sekali hasilnya null', () => {
    expect(judulAngka(undefined, undefined)).toBeNull();
  });
});

describe('baruDari', () => {
  it('waktu hari ini ditulis jamnya saja', () => {
    const fetchedAt = new Date(2025, 8, 24, 13, 40).getTime();

    expect(baruDari(fetchedAt, SEKARANG)).toBe('Perkiraan dari 13.40');
  });

  it('waktu kemarin ditulis dengan kata kecil', () => {
    const fetchedAt = new Date(2025, 8, 23, 13, 40).getTime();

    expect(baruDari(fetchedAt, SEKARANG)).toBe('Perkiraan dari kemarin 13.40');
  });

  it('tanggal lain ditulis tanggal dan jamnya', () => {
    const fetchedAt = new Date(2025, 8, 10, 13, 40).getTime();

    expect(baruDari(fetchedAt, SEKARANG)).toBe('Perkiraan dari 10 Sep 13.40');
  });
});

describe('barisAlamat', () => {
  it('jalan, kota, dan kode pos ditulis lengkap', () => {
    const alamat: AlamatBaris = {
      street: 'Jl. Merdeka 10',
      city: 'Bandung',
      postalCode: '40115',
    };

    expect(barisAlamat(alamat)).toBe('Jl. Merdeka 10 \u00b7 Bandung 40115');
  });

  it('bagian yang kosong dilewati', () => {
    expect(
      barisAlamat({ street: 'Jl. Merdeka 10', city: null, postalCode: null }),
    ).toBe('Jl. Merdeka 10');
    expect(
      barisAlamat({ street: null, city: 'Bandung', postalCode: '40115' }),
    ).toBe('Bandung 40115');
    expect(
      barisAlamat({ street: null, city: null, postalCode: '40115' }),
    ).toBe('40115');
  });

  it('alamat kosong semua hasilnya null', () => {
    expect(
      barisAlamat({ street: null, city: null, postalCode: null }),
    ).toBeNull();
  });
});
