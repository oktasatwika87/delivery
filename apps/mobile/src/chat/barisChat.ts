/**
 * Susunan baris chat.
 *
 * Pesan chat dikumpulkan jadi daftar baris: baris pesan dan baris pemisah
 * hari. Susunan ini dihitung di luar layar, jadi layar tinggal memakainya.
 */

import type { ChatMessageStatus } from '@delivery/shared';

import { formatHari, formatJam } from '../formatOrderTime';

/** Keadaan sebuah pesan di layar. */
export type KeadaanPesan = 'menunggu' | 'terkirim' | 'gagal';

/** Keadaan pesan di layar, dari status yang tersimpan di basis data lokal. */
export function keadaanPesan(status: ChatMessageStatus): KeadaanPesan {
  if (status === 'PENDING_SEND') return 'menunggu';
  if (status === 'FAILED') return 'gagal';
  return 'terkirim';
}

/** Satu pesan chat, sudah diterjemahkan ke bentuk yang dipakai layar. */
export interface PesanChat {
  id: string;
  isi: string;
  /** True kalau pesan ini dikirim oleh pengguna yang sedang memakai layar. */
  milikSendiri: boolean;
  /**
   * True kalau pesan ini dari driver yang dulu memegang order ini.
   *
   * Hanya dipakai di HP driver. Di HP customer selalu false.
   */
  dariDriverSebelumnya: boolean;
  keadaan: KeadaanPesan;
  /** Waktu pesan dibuat, dalam milidetik. */
  waktuMs: number;
}

/** Satu baris di daftar pesan. */
export type BarisChat =
  | { jenis: 'hari'; kunci: string; label: string }
  | {
      jenis: 'pesan';
      kunci: string;
      pesan: PesanChat;
      jam: string;
      /**
       * Nomor antre pesan yang masih menunggu.
       *
       * Nol kalau pesannya bukan sedang menunggu.
       */
      urutanAntre: number;
    };

/** Kelompok pesan yang berasal dari hari yang sama. */
interface KelompokHari {
  kunci: string;
  /** Waktu salah satu pesan di kelompok ini, dipakai untuk label hari. */
  waktuMs: number;
  pesan: PesanChat[];
}

/** Kunci hari dari waktu lokal pesannya. */
function kunciHari(waktuMs: number): string {
  const waktu = new Date(waktuMs);
  return `hari-${waktu.getFullYear()}-${waktu.getMonth() + 1}-${waktu.getDate()}`;
}

/**
 * Susun baris chat dari daftar pesan.
 *
 * Masukan pesannya urut lama ke baru, hasilnya urut baru ke lama, karena
 * daftarnya dibalik di layar. Baris hari berdiri di atas pesan paling lama di
 * hari itu, jadi pemisah hari muncul sebelum pesan pertama hari itu.
 *
 * Nomor antre dihitung untuk pesan yang masih menunggu, dihitung dari yang
 * paling lama.
 */
export function susunBaris(
  pesan: readonly PesanChat[],
  sekarangMs: number,
): BarisChat[] {
  const antre = new Map<string, number>();
  let nomor = 0;
  for (const item of pesan) {
    if (item.keadaan !== 'menunggu') continue;
    antre.set(item.id, nomor);
    nomor += 1;
  }

  // Pesan urut lama ke baru, jadi tiap hari cuma muncul satu kelompok.
  const kelompok: KelompokHari[] = [];
  for (const item of pesan) {
    const kunci = kunciHari(item.waktuMs);
    const terakhir = kelompok[kelompok.length - 1];
    if (terakhir && terakhir.kunci === kunci) {
      terakhir.pesan.push(item);
    } else {
      kelompok.push({ kunci, waktuMs: item.waktuMs, pesan: [item] });
    }
  }

  const hasil: BarisChat[] = [];
  for (let hari = kelompok.length - 1; hari >= 0; hari -= 1) {
    const isi = kelompok[hari];
    for (let nomorPesan = isi.pesan.length - 1; nomorPesan >= 0; nomorPesan -= 1) {
      const item = isi.pesan[nomorPesan];
      hasil.push({
        jenis: 'pesan',
        kunci: item.id,
        pesan: item,
        jam: formatJam(item.waktuMs),
        urutanAntre: antre.get(item.id) ?? 0,
      });
    }
    hasil.push({
      jenis: 'hari',
      kunci: isi.kunci,
      label: formatHari(isi.waktuMs, sekarangMs),
    });
  }

  return hasil;
}
