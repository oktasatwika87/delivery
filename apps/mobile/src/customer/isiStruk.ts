/**
 * Isi struk rincian.
 *
 * Struk menampilkan barang yang dibeli, jumlah dan total pembayaran, lalu
 * kondisi pembayaran tunai. Semuanya dihitung di sini dari order dan
 * tampilan status order, jadi layar cuma menampilkan hasilnya.
 */

import type { Order } from '@delivery/shared';

import type { CustomerTrackView } from './customerTrackView';
import { staggerDelay } from '../components/motion/presets';
import { formatCurrency } from '../formatCurrency';
import { formatOrderNumber } from '../formatOrderNumber';
import { formatOrderTime } from '../formatOrderTime';

/** Tanda kali di rincian barang, ditulis dari kode karakternya. */
export const TANDA_KALI = String.fromCharCode(0xd7);
/**
 * Spasi tak-putus di rincian barang, ditulis dari kode karakternya.
 *
 * Spasi biasa di antara tanda kali dan jumlah bisa jadi pemenggalan baris,
 * jadi pemisah itu dikunci supaya tetap satu baris.
 */
export const SPASI_TAK_PUTUS = String.fromCharCode(0xa0);

/**
 * Jeda sebelum baris struk pertama muncul.
 *
 * Baris baru muncul sesudah penutup cetak berjalan sebagian, jadi struk
 * terlihat seperti kertas yang sedang dicetak.
 */
const JEDA_AWAL_BARIS = 560;

/** Satu baris barang di struk. */
export interface BarisBarang {
  /** Kunci baris, id barang dari server selalu kosong. */
  kunci: string;
  /** Nama barang. */
  nama: string;
  /** Harga baris, sudah dikali jumlah barang. */
  harga: string;
  /** Ringkasan jumlah dan harga satuan barang. */
  rincian: string;
}

/** Isi struk yang ditampilkan di layar. */
export interface IsiStruk {
  /** Nomor order ringkas. */
  nomor: string;
  /** Jam order dibuat. */
  jamOrder: string;
  /** Baris barang, urut seperti di order. */
  barang: BarisBarang[];
  /** Jumlah barang, semua quantity dijumlahkan. */
  jumlahBarang: number;
  /** Jumlah harga semua baris barang. */
  subtotal: string;
  /** Total order. */
  total: string;
  /** Kondisi pembayaran tunai, sama dengan kotak tunai di layar status. */
  bayar: 'siapkan' | 'diterima' | null;
  /** True kalau pembayaran tunai sudah diterima. */
  lunas: boolean;
  /** Jam pembayaran tunai diterima, null kalau belum ada jamnya. */
  jamLunas: string | null;
  /** Catatan order, string kosong jadi null. */
  catatan: string | null;
}

/**
 * Hitung isi struk dari order dan tampilan status order.
 */
export function isiStruk(
  order: Order,
  view: Pick<CustomerTrackView, 'jamDibuat' | 'kotakTunai'>,
  sekarangMs: number,
): IsiStruk {
  const barang: BarisBarang[] = order.items.map((item, urutan) => ({
    kunci: `${urutan}-${item.productId}`,
    nama: item.name,
    harga: formatCurrency(item.unitPriceCents * item.quantity, order.currency),
    rincian:
      `${item.quantity}${SPASI_TAK_PUTUS}${TANDA_KALI}${SPASI_TAK_PUTUS}` +
      formatCurrency(item.unitPriceCents, order.currency),
  }));

  const jumlahBarang = order.items.reduce((jumlah, item) => jumlah + item.quantity, 0);
  const subtotalCents = order.items.reduce(
    (jumlah, item) => jumlah + item.unitPriceCents * item.quantity,
    0,
  );

  const bayar = view.kotakTunai;
  const lunas = bayar === 'diterima';
  const jamTunerima = order.payment?.collectedAt;
  const jamLunas =
    lunas && jamTunerima
      ? formatOrderTime(Date.parse(jamTunerima), sekarangMs)
      : null;

  return {
    nomor: formatOrderNumber(order.id),
    jamOrder: view.jamDibuat,
    barang,
    jumlahBarang,
    subtotal: formatCurrency(subtotalCents, order.currency),
    total: formatCurrency(order.totalCents, order.currency),
    bayar,
    lunas,
    jamLunas,
    catatan: order.notes ? order.notes : null,
  };
}

/** Teks jumlah barang, misalnya "3 barang". */
export function teksJumlahBarang(jumlah: number): string {
  return `${jumlah} barang`;
}

/** Jeda baris struk ke-urutan sejak struk dibuka. */
export function jedaBarisStruk(urutan: number): number {
  return JEDA_AWAL_BARIS + staggerDelay(urutan);
}
