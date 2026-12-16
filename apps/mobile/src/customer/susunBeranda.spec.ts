/**
 * Tes susunan beranda customer.
 *
 * Modul ini cuma menghitung kelompok order dari datanya, tanpa efek samping
 * dan tanpa membaca jam sekarang sendiri, jadi semua aturan bisa diuji
 * langsung.
 */

import type { OrderStatus } from '@delivery/shared';

import {
  BATAS_BARU_SELESAI_MS,
  orderSelesai,
  susunBeranda,
  type BarisBeranda,
} from './susunBeranda';

const SEKARANG = 1_700_000_000_000;

function baris(
  id: string,
  status: OrderStatus,
  dibuatMs: number,
  diubahMs = dibuatMs,
): BarisBeranda {
  return { id, status, dibuatMs, diubahMs };
}

describe('orderSelesai', () => {
  it('terkirim dan dibatalkan berarti selesai', () => {
    expect(orderSelesai('DELIVERED')).toBe(true);
    expect(orderSelesai('CANCELLED')).toBe(true);
  });

  it('status lain berarti masih aktif', () => {
    expect(orderSelesai('PENDING')).toBe(false);
    expect(orderSelesai('CONFIRMED')).toBe(false);
    expect(orderSelesai('ASSIGNED')).toBe(false);
    expect(orderSelesai('PREPARING')).toBe(false);
    expect(orderSelesai('OUT_FOR_DELIVERY')).toBe(false);
  });
});

describe('susunBeranda', () => {
  it('daftar kosong: dua kelompok kosong dan tidak ada kartu utama', () => {
    const hasil = susunBeranda([], SEKARANG);

    expect(hasil.aktif).toBeNull();
    expect(hasil.aktifLain).toEqual([]);
    expect(hasil.sebelumnya).toEqual([]);
  });

  it('satu order aktif saja jadi kartu utama', () => {
    const hasil = susunBeranda([baris('order-1', 'PREPARING', SEKARANG)], SEKARANG);

    expect(hasil.aktif?.id).toBe('order-1');
    expect(hasil.aktifLain).toEqual([]);
    expect(hasil.sebelumnya).toEqual([]);
  });

  it('dua order aktif dan dua selesai lama terbagi ke tiga kelompok', () => {
    const hasil = susunBeranda(
      [
        baris('aktif-lama', 'PREPARING', SEKARANG - 3000),
        baris('aktif-baru', 'OUT_FOR_DELIVERY', SEKARANG - 1000),
        baris('selesai-baru', 'DELIVERED', SEKARANG - 2000),
        baris('selesai-lama', 'CANCELLED', SEKARANG - 4000),
      ],
      SEKARANG,
    );

    expect(hasil.aktif?.id).toBe('aktif-baru');
    expect(hasil.aktifLain.map((row) => row.id)).toEqual(['aktif-lama']);
    expect(hasil.sebelumnya.map((row) => row.id)).toEqual(['selesai-baru', 'selesai-lama']);
  });

  it('tanpa order aktif, order yang tepat 15 menit lalu selesai jadi kartu utama', () => {
    const hasil = susunBeranda(
      [baris('baru-selesai', 'DELIVERED', SEKARANG, SEKARANG - BATAS_BARU_SELESAI_MS)],
      SEKARANG,
    );

    expect(hasil.aktif?.id).toBe('baru-selesai');
    expect(hasil.sebelumnya).toEqual([]);
  });

  it('order selesai lebih dari 15 menit lalu masuk kelompok sebelumnya', () => {
    const hasil = susunBeranda(
      [
        baris(
          'lama-selesai',
          'DELIVERED',
          SEKARANG,
          SEKARANG - BATAS_BARU_SELESAI_MS - 1,
        ),
      ],
      SEKARANG,
    );

    expect(hasil.aktif).toBeNull();
    expect(hasil.sebelumnya.map((row) => row.id)).toEqual(['lama-selesai']);
  });

  it('tanpa order aktif, yang jadi kartu utama adalah yang dibuat paling baru', () => {
    const hasil = susunBeranda(
      [
        baris('batal', 'CANCELLED', SEKARANG - 1000, SEKARANG),
        baris('terkirim', 'DELIVERED', SEKARANG, SEKARANG),
      ],
      SEKARANG,
    );

    expect(hasil.aktif?.id).toBe('terkirim');
    expect(hasil.sebelumnya.map((row) => row.id)).toEqual(['batal']);
  });

  it('order aktif didahulukan walaupun ada order selesai yang dibuat lebih baru', () => {
    const hasil = susunBeranda(
      [
        baris('aktif', 'PREPARING', SEKARANG - 5000),
        baris('baru-selesai', 'DELIVERED', SEKARANG, SEKARANG),
      ],
      SEKARANG,
    );

    expect(hasil.aktif?.id).toBe('aktif');
    expect(hasil.aktifLain).toEqual([]);
    expect(hasil.sebelumnya.map((row) => row.id)).toEqual(['baru-selesai']);
  });

  it('waktu dibuat sama diurut id naik', () => {
    const hasil = susunBeranda(
      [
        baris('order-b', 'PREPARING', SEKARANG),
        baris('order-a', 'PREPARING', SEKARANG),
      ],
      SEKARANG,
    );

    expect(hasil.aktif?.id).toBe('order-a');
    expect(hasil.aktifLain.map((row) => row.id)).toEqual(['order-b']);
  });

  it('waktu ubah di masa depan dianggap baru selesai', () => {
    const hasil = susunBeranda(
      [baris('masa-depan', 'DELIVERED', SEKARANG, SEKARANG + 60000)],
      SEKARANG,
    );

    expect(hasil.aktif?.id).toBe('masa-depan');
    expect(hasil.sebelumnya).toEqual([]);
  });

  it('masukan tidak berubah sesudah dipanggil', () => {
    const masukan = [
      baris('order-a', 'PREPARING', SEKARANG),
      baris('order-b', 'DELIVERED', SEKARANG - 1000),
    ];
    const salinan = [...masukan];

    const hasil = susunBeranda(masukan, SEKARANG);

    expect(masukan).toEqual(salinan);
    expect(hasil.aktifLain).not.toBe(masukan);
  });
});
