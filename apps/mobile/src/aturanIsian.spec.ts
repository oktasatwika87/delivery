/**
 * Tes aturan isian formulir.
 *
 * Yang diuji: pembersihan nomor HP, pemeriksaan nomor HP dan kata sandi,
 * serta penentuan galat dan tanda benar sebuah kolom.
 */

import {
  bersihkanNomorHp,
  cekKataSandi,
  cekNomorHp,
  cekWajibIsi,
  tampilanKolom,
} from './aturanIsian';

describe('bersihkanNomorHp', () => {
  it('membuang spasi dan tanda hubung', () => {
    expect(bersihkanNomorHp('0812 3456 7890')).toBe('081234567890');
    expect(bersihkanNomorHp('0812-3456-7890')).toBe('081234567890');
    expect(bersihkanNomorHp('0812 - 3456 - 7890')).toBe('081234567890');
  });

  it('nomor tanpa spasi dan hubung tetap sama', () => {
    expect(bersihkanNomorHp('081234567890')).toBe('081234567890');
  });

  it('nomer lain tidak ikut dibuang', () => {
    expect(bersihkanNomorHp('+6281234567890')).toBe('+6281234567890');
  });
});

describe('cekNomorHp', () => {
  it('nomor dengan spasi dan hubung tetap diterima', () => {
    expect(cekNomorHp('081234567890')).toBeNull();
    expect(cekNomorHp('0812 3456 7890')).toBeNull();
    expect(cekNomorHp('0812-3456-7890')).toBeNull();
  });

  it('nomor sepuluh sampai tigabelas digit diterima', () => {
    expect(cekNomorHp('0812345678')).toBeNull();
    expect(cekNomorHp('081234567890')).toBeNull();
    expect(cekNomorHp('0812345678901')).toBeNull();
  });

  it('nomor kepanjangan atau kependekan ditolak', () => {
    expect(cekNomorHp('081234567')).toBe('Nomor HP diawali 08, 10 sampai 13 angka');
    expect(cekNomorHp('08123456789012')).toBe('Nomor HP diawali 08, 10 sampai 13 angka');
  });

  it('nomor yang tidak diawali 08 ditolak', () => {
    expect(cekNomorHp('0712345678')).toBe('Nomor HP diawali 08, 10 sampai 13 angka');
    expect(cekNomorHp('+6281234567890')).toBe('Nomor HP diawali 08, 10 sampai 13 angka');
  });

  it('nomor kosong wajib diisi', () => {
    expect(cekNomorHp('')).toBe('Nomor HP wajib diisi');
    expect(cekNomorHp('   ')).toBe('Nomor HP wajib diisi');
  });
});

describe('cekKataSandi', () => {
  it('kata sandi kosong wajib diisi', () => {
    expect(cekKataSandi('')).toBe('Kata sandi wajib diisi');
  });

  it('kata sandi kurang dari delapan karakter ditolak', () => {
    expect(cekKataSandi('sandi12')).toBe('Kata sandi minimal 8 karakter');
  });

  it('kata sandi delapan karakter diterima', () => {
    expect(cekKataSandi('sandi123')).toBeNull();
  });

  it('spasi ikut dihitung sebagai karakter', () => {
    expect(cekKataSandi('sandi12 ')).toBeNull();
    expect(cekKataSandi('sandi 1')).toBe('Kata sandi minimal 8 karakter');
  });
});

describe('cekWajibIsi', () => {
  it('isi kosong mengembalikan pesan yang diberikan', () => {
    expect(cekWajibIsi('', 'Nama wajib diisi')).toBe('Nama wajib diisi');
    expect(cekWajibIsi('   ', 'Nama wajib diisi')).toBe('Nama wajib diisi');
  });

  it('isi ada tidak mengembalikan galat', () => {
    expect(cekWajibIsi('Budi', 'Nama wajib diisi')).toBeNull();
  });
});

describe('tampilanKolom', () => {
  const dasar = {
    pesan: null as string | null,
    isi: '',
    disentuh: false,
    dikirim: false,
    adaTandaBenar: false,
  };

  it('tanpa pesan galat tidak ada galat dan tanda benar tidak tampil', () => {
    const hasil = tampilanKolom({ ...dasar, pesan: null });
    expect(hasil.galat).toBeUndefined();
    expect(hasil.benar).toBe(false);
  });

  it('galat belum tampil sebelum kolom ditinggalkan dan dikirim', () => {
    const hasil = tampilanKolom({ ...dasar, pesan: 'Nomor HP wajib diisi' });
    expect(hasil.galat).toBeUndefined();
  });

  it('galat tampil setelah kolom ditinggalkan dengan isi', () => {
    const hasil = tampilanKolom({
      ...dasar,
      pesan: 'Nomor HP diawali 08, 10 sampai 13 angka',
      isi: '0712',
      disentuh: true,
    });
    expect(hasil.galat).toBe('Nomor HP diawali 08, 10 sampai 13 angka');
  });

  it('galat belum tampil kalau kolom ditinggalkan tanpa isi', () => {
    const hasil = tampilanKolom({
      ...dasar,
      pesan: 'Nomor HP wajib diisi',
      disentuh: true,
    });
    expect(hasil.galat).toBeUndefined();
  });

  it('galat tampil setelah formulir dikirim walau kolom belum ditinggalkan', () => {
    const hasil = tampilanKolom({
      ...dasar,
      pesan: 'Nomor HP wajib diisi',
      dikirim: true,
    });
    expect(hasil.galat).toBe('Nomor HP wajib diisi');
  });

  it('semua kombinasi menentukan galat dan tanda benar dengan benar', () => {
    const pesan = 'Nomor HP wajib diisi';
    const isi = '0812';

    for (const disentuh of [false, true]) {
      for (const dikirim of [false, true]) {
        for (const isiKosong of [false, true]) {
          for (const adaPesan of [false, true]) {
            for (const adaTandaBenar of [false, true]) {
              const isiDipakai = isiKosong ? '' : isi;
              const pesanDipakai = adaPesan ? pesan : null;

              const hasil = tampilanKolom({
                pesan: pesanDipakai,
                isi: isiDipakai,
                disentuh,
                dikirim,
                adaTandaBenar,
              });

              const harusAdaGalat =
                adaPesan && ((disentuh && !isiKosong) || dikirim);
              const harusAdaBenar = !adaPesan && adaTandaBenar;

              expect(hasil.galat).toBe(harusAdaGalat ? pesan : undefined);
              expect(hasil.benar).toBe(harusAdaBenar);
            }
          }
        }
      }
    }
  });

  it('tanda benar tampil kalau tidak ada pesan galat', () => {
    const hasil = tampilanKolom({ ...dasar, adaTandaBenar: true });
    expect(hasil.benar).toBe(true);
  });

  it('tanda benar tidak tampil kalau ada pesan galat', () => {
    const hasil = tampilanKolom({
      ...dasar,
      pesan: 'Nomor HP wajib diisi',
      adaTandaBenar: true,
    });
    expect(hasil.benar).toBe(false);
  });
});
