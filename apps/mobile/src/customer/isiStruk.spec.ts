/**
 * Tes isi struk rincian.
 *
 * Isi struk dihitung dari order dan tampilan status order, jadi bentuknya
 * bisa diperiksa tanpa render.
 */

import type { Order } from '@delivery/shared';

import {
  SPASI_TAK_PUTUS,
  TANDA_KALI,
  isiStruk,
  jedaBarisStruk,
  teksJumlahBarang,
} from './isiStruk';
import type { CustomerTrackView } from './customerTrackView';
import { formatCurrency } from '../formatCurrency';
import { formatOrderNumber } from '../formatOrderNumber';
import { formatOrderTime } from '../formatOrderTime';

const ORDER: Order = {
  id: '12345678-0000-0000-0000-000000000000',
  customerId: 'customer-1',
  status: 'OUT_FOR_DELIVERY',
  items: [
    {
      id: 'item-1',
      productId: 'produk-1',
      name: 'Mie Goreng',
      quantity: 2,
      unitPriceCents: 23000,
    },
    {
      id: 'item-2',
      productId: 'produk-2',
      name: 'Nasi Goreng',
      quantity: 1,
      unitPriceCents: 20000,
    },
  ],
  deliveryAddress: {
    recipientName: 'Budi Santoso',
    phone: '081234567890',
    street: 'Jl. Merdeka No. 1',
    city: 'Denpasar',
    postalCode: '80111',
  },
  totalCents: 66000,
  currency: 'IDR',
  notes: 'Tolong dibungkus rapi',
  createdAt: '2026-08-30T00:00:00.000Z',
  updatedAt: '2026-08-30T00:00:00.000Z',
  version: 1,
};

/** Waktu uji, dibuat dari waktu lokal supaya tidak bergantung zona waktu. */
const WAKTU = new Date(2026, 11, 2, 14, 32);
const SEKARANG = WAKTU.getTime();
/** Waktu tunerima tunai, dalam ISO 8601 seperti yang dikirim server. */
const DITERIMA = new Date(SEKARANG).toISOString();

type TampilanSebagian = Pick<CustomerTrackView, 'jamDibuat' | 'kotakTunai'>;

function tampilan(ubah: Partial<TampilanSebagian> = {}): TampilanSebagian {
  return { jamDibuat: '14.32', kotakTunai: 'siapkan', ...ubah };
}

function orderDengan(ubah: Partial<Order>): Order {
  return { ...ORDER, ...ubah };
}

describe('isiStruk', () => {
  it('barang: nama, kunci, harga baris, dan rincian barang', () => {
    const isi = isiStruk(ORDER, tampilan(), SEKARANG);

    expect(isi.barang).toHaveLength(2);
    expect(isi.barang[0].kunci).toBe('0-produk-1');
    expect(isi.barang[0].nama).toBe('Mie Goreng');
    // Harga baris dikali jumlah barang.
    expect(isi.barang[0].harga).toMatch(/Rp\s46\.000/);
    // Pemisah tanda kali dan jumlah tidak boleh putus baris.
    expect(isi.barang[0].rincian).toBe(
      `2${SPASI_TAK_PUTUS}${TANDA_KALI}${SPASI_TAK_PUTUS}` +
        formatCurrency(23000, 'IDR'),
    );
    expect(isi.barang[1].kunci).toBe('1-produk-2');
    expect(isi.barang[1].nama).toBe('Nasi Goreng');
    expect(isi.barang[1].harga).toMatch(/Rp\s20\.000/);
  });

  it('jumlah barang menjumlah quantity semua barang', () => {
    const isi = isiStruk(ORDER, tampilan(), SEKARANG);

    expect(isi.jumlahBarang).toBe(3);
  });

  it('subtotal menjumlah harga baris, total ikut order', () => {
    const isi = isiStruk(ORDER, tampilan(), SEKARANG);

    expect(isi.subtotal).toMatch(/Rp\s66\.000/);
    expect(isi.total).toBe(formatCurrency(ORDER.totalCents, ORDER.currency));
  });

  it('nomor dan jam order diambil dari order dan tampilan', () => {
    const isi = isiStruk(ORDER, tampilan({ jamDibuat: '09.05' }), SEKARANG);

    expect(isi.nomor).toBe(formatOrderNumber(ORDER.id));
    expect(isi.jamOrder).toBe('09.05');
  });

  it('bayar dan lunas mengikuti nilai kotak tunai', () => {
    const siap = isiStruk(ORDER, tampilan({ kotakTunai: 'siapkan' }), SEKARANG);
    const diterima = isiStruk(ORDER, tampilan({ kotakTunai: 'diterima' }), SEKARANG);
    const kosong = isiStruk(ORDER, tampilan({ kotakTunai: null }), SEKARANG);

    expect(siap.bayar).toBe('siapkan');
    expect(siap.lunas).toBe(false);
    expect(diterima.bayar).toBe('diterima');
    expect(diterima.lunas).toBe(true);
    expect(kosong.bayar).toBeNull();
    expect(kosong.lunas).toBe(false);
  });

  it('jam lunas null kalau belum lunas', () => {
    const isi = isiStruk(ORDER, tampilan({ kotakTunai: 'siapkan' }), SEKARANG);

    expect(isi.jamLunas).toBeNull();
  });

  it('jam lunas null kalau lunas tapi jam tunerima tidak ada', () => {
    const isi = isiStruk(
      orderDengan({ payment: { method: 'CASH', status: 'CAPTURED' } }),
      tampilan({ kotakTunai: 'diterima' }),
      SEKARANG,
    );

    expect(isi.lunas).toBe(true);
    expect(isi.jamLunas).toBeNull();
  });

  it('jam lunas sama dengan formatOrderTime kalau jam tunerima ada', () => {
    const isi = isiStruk(
      orderDengan({
        payment: { method: 'CASH', status: 'CAPTURED', collectedAt: DITERIMA },
      }),
      tampilan({ kotakTunai: 'diterima' }),
      SEKARANG,
    );

    expect(isi.jamLunas).toBe(formatOrderTime(Date.parse(DITERIMA), SEKARANG));
    expect(isi.jamLunas).toBe('14.32');
  });

  it('catatan kosong jadi null', () => {
    const isi = isiStruk(orderDengan({ notes: '' }), tampilan(), SEKARANG);
    const isiAda = isiStruk(ORDER, tampilan(), SEKARANG);

    expect(isi.catatan).toBeNull();
    expect(isiAda.catatan).toBe('Tolong dibungkus rapi');
  });

  it('catatan undefined juga jadi null', () => {
    const tanpaCatatan = orderDengan({});
    delete tanpaCatatan.notes;

    const isi = isiStruk(tanpaCatatan, tampilan(), SEKARANG);

    expect(isi.catatan).toBeNull();
  });
});

describe('teksJumlahBarang', () => {
  it('satu barang ditulis tunggal, tiga barang ditulis jamak', () => {
    expect(teksJumlahBarang(1)).toBe('1 barang');
    expect(teksJumlahBarang(3)).toBe('3 barang');
  });
});

describe('jedaBarisStruk', () => {
  it('jeda baris struk naik fifty milidetik per baris dan berhenti di batas', () => {
    expect(jedaBarisStruk(0)).toBe(560);
    expect(jedaBarisStruk(1)).toBe(610);
    expect(jedaBarisStruk(7)).toBe(910);
    expect(jedaBarisStruk(20)).toBe(910);
  });
});
