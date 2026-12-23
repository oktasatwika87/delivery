/**
 * Tes untuk susunan baris chat.
 *
 * Baris chat disusun di luar layar, jadi tesnya memakai fungsi biasa tanpa
 * merender apa pun.
 */

import { keadaanPesan, susunBaris } from './barisChat';
import type { BarisChat, PesanChat } from './barisChat';

const waktu = (y: number, m: number, d: number, h: number, min: number) =>
  new Date(y, m, d, h, min).getTime();

function pesan(isi: Partial<PesanChat> & { id: string; waktuMs: number }): PesanChat {
  return {
    isi: 'halo',
    milikSendiri: false,
    dariDriverSebelumnya: false,
    keadaan: 'terkirim',
    ...isi,
  };
}

/** Baris pesan di hasil susunan. */
function barisPesan(hasil: BarisChat[]): Extract<BarisChat, { jenis: 'pesan' }>[] {
  return hasil.filter(
    (baris): baris is Extract<BarisChat, { jenis: 'pesan' }> =>
      baris.jenis === 'pesan',
  );
}

/** Baris hari di hasil susunan. */
function barisHari(hasil: BarisChat[]): Extract<BarisChat, { jenis: 'hari' }>[] {
  return hasil.filter(
    (baris): baris is Extract<BarisChat, { jenis: 'hari' }> =>
      baris.jenis === 'hari',
  );
}

describe('keadaanPesan', () => {
  it('status PENDING_SEND berarti menunggu', () => {
    expect(keadaanPesan('PENDING_SEND')).toBe('menunggu');
  });

  it('status FAILED berarti gagal', () => {
    expect(keadaanPesan('FAILED')).toBe('gagal');
  });

  it('status SENT berarti terkirim', () => {
    expect(keadaanPesan('SENT')).toBe('terkirim');
  });

  it('status DELIVERED berarti terkirim', () => {
    expect(keadaanPesan('DELIVERED')).toBe('terkirim');
  });

  it('status READ berarti terkirim', () => {
    expect(keadaanPesan('READ')).toBe('terkirim');
  });
});

describe('susunBaris', () => {
  it('daftar kosong tidak menghasilkan baris', () => {
    expect(susunBaris([], waktu(2025, 8, 24, 10, 0))).toEqual([]);
  });

  it('baris hasil urut dari yang terbaru ke yang terlama', () => {
    const hasil = susunBaris(
      [
        pesan({ id: 'a', waktuMs: waktu(2025, 8, 24, 10, 0) }),
        pesan({ id: 'b', waktuMs: waktu(2025, 8, 24, 11, 0) }),
        pesan({ id: 'c', waktuMs: waktu(2025, 8, 24, 12, 0) }),
      ],
      waktu(2025, 8, 24, 13, 0),
    );

    const pesanBaris = barisPesan(hasil);
    expect(pesanBaris.map((baris) => baris.pesan.id)).toEqual(['c', 'b', 'a']);
  });

  it('jam pesan ditulis di baris pesan', () => {
    const hasil = susunBaris(
      [pesan({ id: 'a', waktuMs: waktu(2025, 8, 24, 9, 5) })],
      waktu(2025, 8, 24, 13, 0),
    );

    expect(barisPesan(hasil)[0].jam).toBe('09.05');
  });

  it('baris hari berdiri di atas pesan paling lama di hari itu', () => {
    const hasil = susunBaris(
      [
        pesan({ id: 'a', waktuMs: waktu(2025, 8, 24, 10, 0) }),
        pesan({ id: 'b', waktuMs: waktu(2025, 8, 24, 11, 0) }),
      ],
      waktu(2025, 8, 24, 13, 0),
    );

    // Baris hari ada di urutan terakhir, jadi paling atas di layar.
    expect(hasil[hasil.length - 1].jenis).toBe('hari');
    expect(hasil.map((baris) => baris.jenis)).toEqual([
      'pesan',
      'pesan',
      'hari',
    ]);
  });

  it('baris hari hari ini memakai kata Hari ini', () => {
    const hasil = susunBaris(
      [pesan({ id: 'a', waktuMs: waktu(2025, 8, 24, 10, 0) })],
      waktu(2025, 8, 24, 13, 0),
    );

    expect(barisHari(hasil)[0].label).toBe('Hari ini');
  });

  it('baris hari kemarin memakai kata Kemarin', () => {
    const hasil = susunBaris(
      [pesan({ id: 'a', waktuMs: waktu(2025, 8, 23, 10, 0) })],
      waktu(2025, 8, 24, 13, 0),
    );

    expect(barisHari(hasil)[0].label).toBe('Kemarin');
  });

  it('baris hari tanggal lain di tahun yang sama memakai tanggal dan bulan', () => {
    const hasil = susunBaris(
      [pesan({ id: 'a', waktuMs: waktu(2025, 8, 4, 10, 0) })],
      waktu(2025, 8, 24, 13, 0),
    );

    expect(barisHari(hasil)[0].label).toBe('4 Sep');
  });

  it('baris hari tanggal di tahun lain memakai tanggal, bulan, dan tahun', () => {
    const hasil = susunBaris(
      [pesan({ id: 'a', waktuMs: waktu(2024, 8, 24, 10, 0) })],
      waktu(2025, 8, 24, 13, 0),
    );

    expect(barisHari(hasil)[0].label).toBe('24 Sep 2024');
  });

  it('pergantian hari membuat dua baris hari', () => {
    const hasil = susunBaris(
      [
        pesan({ id: 'a', waktuMs: waktu(2025, 8, 23, 10, 0) }),
        pesan({ id: 'b', waktuMs: waktu(2025, 8, 24, 11, 0) }),
      ],
      waktu(2025, 8, 24, 13, 0),
    );

    const hari = barisHari(hasil);
    expect(hari).toHaveLength(2);
    expect(hari[0].label).toBe('Hari ini');
    expect(hari[1].label).toBe('Kemarin');
  });

  it('kunci baris pesan memakai id pesan', () => {
    const hasil = susunBaris(
      [pesan({ id: 'pesan-satu', waktuMs: waktu(2025, 8, 24, 10, 0) })],
      waktu(2025, 8, 24, 13, 0),
    );

    expect(barisPesan(hasil)[0].kunci).toBe('pesan-satu');
  });

  it('kunci baris hari memakai tahun, bulan, dan tanggal lokal', () => {
    const hasil = susunBaris(
      [pesan({ id: 'a', waktuMs: waktu(2025, 8, 24, 10, 0) })],
      waktu(2025, 8, 24, 13, 0),
    );

    expect(barisHari(hasil)[0].kunci).toBe('hari-2025-9-24');
  });

  it('pesan yang menunggu dapat nomor antre dari yang paling lama', () => {
    const hasil = susunBaris(
      [
        pesan({
          id: 'a',
          waktuMs: waktu(2025, 8, 24, 10, 0),
          keadaan: 'menunggu',
        }),
        pesan({
          id: 'b',
          waktuMs: waktu(2025, 8, 24, 11, 0),
          keadaan: 'menunggu',
        }),
      ],
      waktu(2025, 8, 24, 13, 0),
    );

    const pesanBaris = barisPesan(hasil);
    expect(pesanBaris.find((baris) => baris.pesan.id === 'a')?.urutanAntre).toBe(0);
    expect(pesanBaris.find((baris) => baris.pesan.id === 'b')?.urutanAntre).toBe(1);
  });

  it('pesan lawan di antara tidak menggeser nomor antre', () => {
    const hasil = susunBaris(
      [
        pesan({
          id: 'a',
          waktuMs: waktu(2025, 8, 24, 10, 0),
          keadaan: 'menunggu',
        }),
        pesan({
          id: 'b',
          waktuMs: waktu(2025, 8, 24, 11, 0),
          keadaan: 'terkirim',
        }),
        pesan({
          id: 'c',
          waktuMs: waktu(2025, 8, 24, 12, 0),
          keadaan: 'menunggu',
        }),
      ],
      waktu(2025, 8, 24, 13, 0),
    );

    const pesanBaris = barisPesan(hasil);
    expect(pesanBaris.find((baris) => baris.pesan.id === 'a')?.urutanAntre).toBe(0);
    expect(pesanBaris.find((baris) => baris.pesan.id === 'b')?.urutanAntre).toBe(0);
    expect(pesanBaris.find((baris) => baris.pesan.id === 'c')?.urutanAntre).toBe(1);
  });

  it('pesan yang bukan menunggu tidak punya nomor antre', () => {
    const hasil = susunBaris(
      [
        pesan({
          id: 'a',
          waktuMs: waktu(2025, 8, 24, 10, 0),
          keadaan: 'gagal',
        }),
      ],
      waktu(2025, 8, 24, 13, 0),
    );

    expect(barisPesan(hasil)[0].urutanAntre).toBe(0);
  });
});
