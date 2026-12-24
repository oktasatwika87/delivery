/**
 * Tes hitungan form order.
 *
 * Semua fungsi di sini murni, jadi tesnya bisa langsung memanggilnya tanpa
 * menyiapkan layar.
 */

import {
  bacaBilangan,
  formatRibuan,
  hanyaAngka,
  ISIAN_AWAL,
  MAKS_HARGA,
  MAKS_JUMLAH,
  MAKS_KODE_POS,
  periksaIsian,
  isiOrderSama,
  susunInput,
  TOTAL_MAKS,
  totalOrder,
  type IsianOrder,
} from './formOrder';

/** Isian yang sudah lengkap, supaya tes cuma mengubah satu bagian. */
function isianLengkap(perubahan: Partial<IsianOrder> = {}): IsianOrder {
  return {
    ...ISIAN_AWAL,
    nama: 'Budi Santoso',
    hp: '081234567890',
    alamat: 'Jl. Merdeka No. 1',
    kota: 'Jakarta',
    kodePos: '10110',
    barang: 'Nasi Goreng',
    jumlah: '2',
    harga: '10000',
    ...perubahan,
  };
}

describe('formOrder', () => {
  describe('batas isian', () => {
    it('batas jumlah, harga, kode pos, dan total sesuai aturan server', () => {
      expect(MAKS_JUMLAH).toBe(3);
      expect(MAKS_HARGA).toBe(9);
      expect(MAKS_KODE_POS).toBe(5);
      expect(TOTAL_MAKS).toBe(999_999_999);
    });
  });

  describe('hanyaAngka', () => {
    it('tanda minus dibuang, jadi negatif jadi positif', () => {
      expect(hanyaAngka('-5', MAKS_JUMLAH)).toBe('5');
    });

    it('nol di depan tetap, dipakai kode pos', () => {
      expect(hanyaAngka('01234', MAKS_KODE_POS)).toBe('01234');
    });

    it('huruf dan tanda baca dibuang', () => {
      expect(hanyaAngka('12a3-4', MAKS_HARGA)).toBe('1234');
    });

    it('teks dipotong sampai batas', () => {
      expect(hanyaAngka('123456', MAKS_JUMLAH)).toBe('123');
      expect(hanyaAngka('1234567890', MAKS_HARGA)).toBe('123456789');
      expect(hanyaAngka('123456', MAKS_KODE_POS)).toBe('12345');
    });

    it('teks tanpa angka jadi kosong', () => {
      expect(hanyaAngka('abc', MAKS_HARGA)).toBe('');
    });
  });

  describe('bacaBilangan', () => {
    it('tanda minus dibuang, jadi negatif jadi positif', () => {
      expect(bacaBilangan('-5', MAKS_JUMLAH)).toBe('5');
    });

    it('nol di depan dibuang', () => {
      expect(bacaBilangan('007', MAKS_JUMLAH)).toBe('7');
    });

    it('nol semua jadi satu nol', () => {
      expect(bacaBilangan('000', MAKS_JUMLAH)).toBe('0');
    });

    it('nol di depan dibuang sebelum dipotong', () => {
      expect(bacaBilangan('00000012345', MAKS_HARGA)).toBe('12345');
      expect(bacaBilangan('', MAKS_HARGA)).toBe('');
    });

    it('teks tanpa angka jadi kosong', () => {
      expect(bacaBilangan('abc', MAKS_HARGA)).toBe('');
    });
  });

  describe('formatRibuan', () => {
    it('angka ribuan dipisah titik', () => {
      expect(formatRibuan('11500')).toBe('11.500');
      expect(formatRibuan('1000')).toBe('1.000');
      expect(formatRibuan('999')).toBe('999');
    });

    it('teks kosong tetap kosong', () => {
      expect(formatRibuan('')).toBe('');
    });
  });

  describe('totalOrder', () => {
    it('jumlah dikali harga', () => {
      expect(totalOrder(isianLengkap({ jumlah: '2', harga: '10000' }))).toBe(20000);
      expect(totalOrder(isianLengkap({ jumlah: '3', harga: '15000' }))).toBe(45000);
    });

    it('salah satu kosong jadi nol', () => {
      expect(totalOrder(isianLengkap({ jumlah: '', harga: '10000' }))).toBe(0);
      expect(totalOrder(isianLengkap({ jumlah: '2', harga: '' }))).toBe(0);
    });
  });

  describe('periksaIsian', () => {
    it('semua kolom wajib kosong memberi pesan yang benar', () => {
      const galat = periksaIsian(ISIAN_AWAL);

      expect(galat.nama).toBe('Nama penerima wajib diisi');
      expect(galat.hp).toBe('Nomor HP wajib diisi');
      expect(galat.alamat).toBe('Alamat wajib diisi');
      expect(galat.kota).toBe('Kota wajib diisi');
      expect(galat.kodePos).toBe('Kode pos wajib diisi');
      expect(galat.barang).toBe('Nama barang wajib diisi');
      expect(galat.jumlah).toBeNull();
      expect(galat.harga).toBe('Harga satuan harus lebih dari 0');
    });

    it('jumlah kosong memberi pesan jumlah', () => {
      const galat = periksaIsian(isianLengkap({ jumlah: '' }));

      expect(galat.jumlah).toBe('Jumlah harus lebih dari 0');
      expect(galat.harga).toBeNull();
    });

    it('jumlah nol memberi pesan jumlah', () => {
      const galat = periksaIsian(isianLengkap({ jumlah: '0' }));

      expect(galat.jumlah).toBe('Jumlah harus lebih dari 0');
    });

    it('harga nol memberi pesan harga', () => {
      const galat = periksaIsian(isianLengkap({ harga: '0' }));

      expect(galat.harga).toBe('Harga satuan harus lebih dari 0');
    });

    it('isi benar semua kolom tidak punya galat', () => {
      const galat = periksaIsian(isianLengkap());

      expect(galat.nama).toBeNull();
      expect(galat.hp).toBeNull();
      expect(galat.alamat).toBeNull();
      expect(galat.kota).toBeNull();
      expect(galat.kodePos).toBeNull();
      expect(galat.barang).toBeNull();
      expect(galat.jumlah).toBeNull();
      expect(galat.harga).toBeNull();
    });

    it('isi spasi saja dianggap kosong', () => {
      const galat = periksaIsian(
        isianLengkap({ nama: '   ', hp: ' ', alamat: '\t', kota: ' ', kodePos: ' ', barang: '  ' }),
      );

      expect(galat.nama).toBe('Nama penerima wajib diisi');
      expect(galat.hp).toBe('Nomor HP wajib diisi');
      expect(galat.alamat).toBe('Alamat wajib diisi');
      expect(galat.kota).toBe('Kota wajib diisi');
      expect(galat.kodePos).toBe('Kode pos wajib diisi');
      expect(galat.barang).toBe('Nama barang wajib diisi');
    });

    it('catatan kosong tidak jadi galat', () => {
      const galat = periksaIsian(isianLengkap({ catatan: '' }));

      expect(galat.nama).toBeNull();
    });

    it('total tepat di batas lolos', () => {
      const galat = periksaIsian(isianLengkap({ jumlah: '1', harga: '999999999' }));

      expect(galat.harga).toBeNull();
      expect(totalOrder(isianLengkap({ jumlah: '1', harga: '999999999' }))).toBe(TOTAL_MAKS);
    });

    it('total satu di atas batas jadi galat', () => {
      const galat = periksaIsian(isianLengkap({ jumlah: '1', harga: '1000000000' }));

      expect(galat.harga).toBe('Total paling banyak Rp 999.999.999');
    });

    it('total lebih dari batas baru galat, jumlah dan harga benar', () => {
      const galat = periksaIsian(isianLengkap({ jumlah: '2', harga: '600000000' }));

      expect(galat.jumlah).toBeNull();
      expect(galat.harga).toBe('Total paling banyak Rp 999.999.999');
    });

    it('nomor HP tidak diperiksa polanya', () => {
      const galat = periksaIsian(isianLengkap({ hp: '0211234567' }));

      expect(galat.hp).toBeNull();
    });
  });

  describe('susunInput', () => {
    it('teks dipangkas dan angka jadi bilangan', () => {
      const hasil = susunInput(
        isianLengkap({ nama: '  Budi  ', barang: ' Nasi Goreng ', jumlah: '2', harga: '10000' }),
        { lat: -8.65, lng: 115.2167 },
        'item-1',
      );

      expect(hasil.items).toHaveLength(1);
      expect(hasil.items[0].productId).toBe('item-1');
      expect(hasil.items[0].name).toBe('Nasi Goreng');
      expect(hasil.items[0].quantity).toBe(2);
      expect(hasil.items[0].unitPriceCents).toBe(10000);
      expect(hasil.deliveryAddress.recipientName).toBe('Budi');
      expect(hasil.deliveryAddress.phone).toBe('081234567890');
      expect(hasil.deliveryAddress.street).toBe('Jl. Merdeka No. 1');
      expect(hasil.deliveryAddress.city).toBe('Jakarta');
      expect(hasil.deliveryAddress.postalCode).toBe('10110');
    });

    it('koordinat dikirim urutan lng lalu lat', () => {
      const hasil = susunInput(isianLengkap(), { lat: -8.65, lng: 115.2167 }, 'item-1');

      expect(hasil.deliveryAddress.coordinates).toEqual([115.2167, -8.65]);
    });

    it('catatan kosong tidak dikirim', () => {
      const hasil = susunInput(isianLengkap({ catatan: '  ' }), { lat: 1, lng: 2 }, 'item-1');

      expect(hasil.notes).toBeUndefined();
    });

    it('catatan yang ada ikut dikirim', () => {
      const hasil = susunInput(
        isianLengkap({ catatan: ' titip di pos satpam ' }),
        { lat: 1, lng: 2 },
        'item-1',
      );

      expect(hasil.notes).toBe('titip di pos satpam');
    });
  });

  describe('isiOrderSama', () => {
    const kiriman = susunInput(isianLengkap(), { lat: 1, lng: 2 }, 'item-1');

    it('titik antar dan id barang yang beda tidak dihitung', () => {
      const tersimpan = susunInput(isianLengkap(), { lat: 3, lng: 4 }, 'item-2');

      expect(isiOrderSama(tersimpan, kiriman)).toBe(true);
    });

    it.each<Partial<IsianOrder>>([
      { nama: 'Wayan' },
      { hp: '0361234567' },
      { alamat: 'Jl. Lain No. 9' },
      { kota: 'Ubud' },
      { kodePos: '80571' },
      { barang: 'Mie Goreng' },
      { jumlah: '7' },
      { harga: '77000' },
      { catatan: 'titip di pos satpam' },
    ])('%j diubah: isinya beda', (sebagian) => {
      const tersimpan = susunInput(isianLengkap(sebagian), { lat: 1, lng: 2 }, 'item-1');

      expect(isiOrderSama(tersimpan, kiriman)).toBe(false);
    });
  });

  describe('ISIAN_AWAL', () => {
    it('semua kosong kecuali jumlah satu', () => {
      expect(ISIAN_AWAL).toEqual({
        nama: '',
        hp: '',
        alamat: '',
        kota: '',
        kodePos: '',
        barang: '',
        jumlah: '1',
        harga: '',
        catatan: '',
      });
    });
  });
});
