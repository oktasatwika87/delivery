/**
 * Hitungan form order.
 *
 * Semua fungsi di sini murni, jadi bisa dipakai layar, tes, dan dipakai lagi
 * di tempat lain tanpa berubah perilakunya.
 */

import type { CreateOrderInput } from '@delivery/shared';

import { cekWajibIsi } from '../aturanIsian';

/** Isi form order. Semua isinya teks apa adanya, tanpa dipangkas. */
export interface IsianOrder {
  nama: string;
  hp: string;
  alamat: string;
  kota: string;
  kodePos: string;
  barang: string;
  jumlah: string;
  harga: string;
  catatan: string;
}

/** Kolom yang wajib diisi. Catatan boleh kosong. */
export type KolomWajib = Exclude<keyof IsianOrder, 'catatan'>;

/** Bentuk isian saat form baru dibuka. Jumlah sudah diisi satu. */
export const ISIAN_AWAL: IsianOrder = {
  nama: '',
  hp: '',
  alamat: '',
  kota: '',
  kodePos: '',
  barang: '',
  jumlah: '1',
  harga: '',
  catatan: '',
};

/** Panjang jumlah, sesuai isi kolom di layar. */
export const MAKS_JUMLAH = 3;

/** Panjang harga satuan, sesuai isi kolom di layar. */
export const MAKS_HARGA = 9;

/** Panjang kode pos. */
export const MAKS_KODE_POS = 5;

/**
 * Total paling besar yang bisa disimpan server.
 *
 * Kolom total di server bilangan bulat 32 bit, jadi total yang lebih besar
 * pasti gagal disimpan.
 */
export const TOTAL_MAKS = 999_999_999;

/** Pesan galat kolom. */
const PESAN_NAMA = 'Nama penerima wajib diisi';
const PESAN_HP = 'Nomor HP wajib diisi';
const PESAN_ALAMAT = 'Alamat wajib diisi';
const PESAN_KOTA = 'Kota wajib diisi';
const PESAN_KODE_POS = 'Kode pos wajib diisi';
const PESAN_BARANG = 'Nama barang wajib diisi';
const PESAN_JUMLAH = 'Jumlah harus lebih dari 0';
const PESAN_HARGA = 'Harga satuan harus lebih dari 0';
const PESAN_TOTAL = 'Total paling banyak Rp 999.999.999';

/**
 * Buang semua yang bukan angka, lalu potong sampai batas.
 *
 * Nol di depan tetap, dipakai kode pos.
 */
export function hanyaAngka(teks: string, maks: number): string {
  return teks.replace(/\D/g, '').slice(0, maks);
}

/**
 * Baca angka dari teks, nol di depan dibuang.
 *
 * Dipakai jumlah dan harga, jadi nol di depan tidak berarti apa-apa. Teks
 * nol semua jadi satu nol, teks tanpa angka jadi kosong.
 */
export function bacaBilangan(teks: string, maks: number): string {
  const angka = teks.replace(/\D/g, '');
  if (angka === '') {
    return '';
  }
  const tanpaNolDepan = angka.replace(/^0+/, '');
  const hasil = tanpaNolDepan === '' ? '0' : tanpaNolDepan;
  return hasil.slice(0, maks);
}

/** Pisah angka ribuan pakai titik. */
export function formatRibuan(angka: string): string {
  if (angka === '') {
    return '';
  }
  return angka.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Total order, jumlah dikali harga satuan.
 *
 * Kalau salah satu kosong, totalnya nol.
 */
export function totalOrder(isian: IsianOrder): number {
  if (isian.jumlah.trim() === '' || isian.harga.trim() === '') {
    return 0;
  }
  const jumlah = Number(isian.jumlah);
  const harga = Number(isian.harga);
  if (Number.isNaN(jumlah) || Number.isNaN(harga)) {
    return 0;
  }
  return jumlah * harga;
}

/**
 * Periksa semua kolom yang wajib diisi.
 *
 * Mengembalikan pesan galat tiap kolom, atau null kalau kolomnya benar. Pola
 * nomor HP tidak diperiksa, sebab penerima boleh memakai telepon rumah.
 */
export function periksaIsian(isian: IsianOrder): Record<KolomWajib, string | null> {
  const jumlah = Number(isian.jumlah);
  const harga = Number(isian.harga);

  const galatJumlah =
    isian.jumlah.trim() === '' || Number.isNaN(jumlah) || jumlah <= 0
      ? PESAN_JUMLAH
      : null;
  const galatHarga =
    isian.harga.trim() === '' || Number.isNaN(harga) || harga <= 0 ? PESAN_HARGA : null;

  // Galat total baru muncul kalau jumlah dan harganya sudah benar, jadi
  // pesannya tidak menutupi galat kolom.
  const galatTotal =
    galatJumlah === null && galatHarga === null && totalOrder(isian) > TOTAL_MAKS
      ? PESAN_TOTAL
      : null;

  return {
    nama: cekWajibIsi(isian.nama, PESAN_NAMA),
    hp: cekWajibIsi(isian.hp, PESAN_HP),
    alamat: cekWajibIsi(isian.alamat, PESAN_ALAMAT),
    kota: cekWajibIsi(isian.kota, PESAN_KOTA),
    kodePos: cekWajibIsi(isian.kodePos, PESAN_KODE_POS),
    barang: cekWajibIsi(isian.barang, PESAN_BARANG),
    jumlah: galatJumlah,
    harga: galatHarga ?? galatTotal,
  };
}

/**
 * Susun isi order yang dikirim ke server.
 *
 * Teks dipangkas, jumlah dan harga jadi bilangan, dan koordinat dikirim
 * urutan lng lalu lat. Catatan yang kosong tidak ikut dikirim.
 */
export function susunInput(
  isian: IsianOrder,
  posisi: { lat: number; lng: number },
  productId: string,
): CreateOrderInput {
  const catatan = isian.catatan.trim();

  return {
    items: [
      {
        productId,
        name: isian.barang.trim(),
        quantity: Number(isian.jumlah),
        unitPriceCents: Number(isian.harga),
      },
    ],
    deliveryAddress: {
      recipientName: isian.nama.trim(),
      phone: isian.hp.trim(),
      street: isian.alamat.trim(),
      city: isian.kota.trim(),
      postalCode: isian.kodePos.trim(),
      // Urutan [lng, lat] sesuai DeliveryAddress (GeoJSON), jangan dibalik.
      coordinates: [posisi.lng, posisi.lat],
    },
    notes: catatan === '' ? undefined : catatan,
  };
}

/** Isi order yang diketik pengguna. */
type IsiOrder = Pick<CreateOrderInput, 'items' | 'deliveryAddress' | 'notes'>;

/** Semua yang diketik pengguna, urutannya tetap. */
function yangDiketik({ items, deliveryAddress, notes }: IsiOrder): unknown[] {
  return [
    items.map((barang) => [barang.name, barang.quantity, barang.unitPriceCents]),
    deliveryAddress.recipientName,
    deliveryAddress.phone,
    deliveryAddress.street,
    deliveryAddress.city,
    deliveryAddress.postalCode,
    notes ?? '',
  ];
}

/**
 * True kalau dua order punya isi ketikan yang sama.
 *
 * Titik antar dan id barang tidak dihitung, karena nilainya bisa berubah
 * sendiri di antara dua kiriman.
 */
export function isiOrderSama(a: IsiOrder, b: IsiOrder): boolean {
  return JSON.stringify(yangDiketik(a)) === JSON.stringify(yangDiketik(b));
}
