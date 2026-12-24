/**
 * Lembar konfirmasi keluar untuk driver.
 *
 * Driver yang mau keluar dari akun akan melihat lembar ini. Kalau masih ada
 * data yang belum terkirim, lembar memberi tahu supaya driver tahu datanya
 * tetap aman di HP dan dikirim lagi setelah masuk dengan akun yang sama. Kalau
 * masih ada uang COD yang belum beres, driver diingatkan untuk menyimpannya.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';

import { ConfirmSheet } from '../components/ConfirmSheet';
import type { DataTersisa } from '../sync/localData';

/** Pesan yang dipakai kalau jumlah data tertunda tidak diketahui. */
const TEKS_INTERNET = 'Untuk masuk lagi nanti, HP perlu tersambung ke internet.';

export interface LembarKeluarProps {
  /** True kalau lembar harus tampil. */
  visible: boolean;
  /** Data yang masih tersisa di HP, atau null kalau tidak diketahui. */
  tersisa: DataTersisa | null;
  /** Dipanggil saat tombol Ya ditekan. */
  onConfirm: () => void;
  /** Dipanggil saat Tidak dipilih. */
  onCancel: () => void;
  /** Dipanggil waktu lembar sudah dilepas. */
  onSelesaiKeluar: () => void;
}

/**
 * Isi lembar keluar.
 *
 * Uang COD yang belum beres disebut lebih dulu, lalu jumlah data yang belum
 * terkirim. Kalau keduanya tidak ada atau tidak diketahui, isinya cuma
 * mengingatkan bahwa HP perlu tersambung ke internet untuk masuk lagi.
 */
export function teksKeluar(tersisa: DataTersisa | null): string {
  if (tersisa === null) return TEKS_INTERNET;
  const isi: string[] = [];
  if (tersisa.codYatim > 0) {
    isi.push(
      'Masih ada uang COD yang belum beres. Simpan uangnya dan hubungi support. '
      + 'Catatannya tetap di HP ini sampai ada akun lain yang masuk.',
    );
  }
  if (tersisa.belumTerkirim > 0) {
    isi.push(
      `Masih ada ${tersisa.belumTerkirim} data yang belum terkirim. `
      + 'Data itu tetap di HP ini dan terkirim sesudah kamu masuk lagi '
      + 'dengan akun ini.',
    );
  }
  return isi.length > 0 ? isi.join(' ') : TEKS_INTERNET;
}

/**
 * Lembar konfirmasi keluar.
 *
 * Lembar ini bertanya apa driver mau keluar dari akun.
 */
export function LembarKeluar({
  visible,
  tersisa,
  onConfirm,
  onCancel,
  onSelesaiKeluar,
}: LembarKeluarProps): React.JSX.Element | null {
  return (
    <ConfirmSheet
      visible={visible}
      peran="driver"
      adegan="lepasHelm"
      tone="danger"
      title="Keluar dari akun?"
      message={teksKeluar(tersisa)}
      confirmLabel="Ya, keluar"
      onConfirm={onConfirm}
      onCancel={onCancel}
      onSelesaiKeluar={onSelesaiKeluar}
    />
  );
}

export interface UseLembarKeluarOpsi {
  /** True kalau driver masih aktif, jadi lembar boleh dibuka. */
  aktif: boolean;
  /** Menghitung data yang masih tersisa di HP. */
  hitungTersisa: () => Promise<DataTersisa>;
  /** Mengakhiri sesi driver. */
  akhiriSesi: () => void;
  /** Menghapus data lokal dari HP. */
  hapusDataLokal: () => Promise<void>;
}

export interface UseLembarKeluarHasil {
  /** Fungsi untuk membuka lembar. */
  buka: () => void;
  /** Nilai yang diteruskan ke `LembarKeluar`. */
  lembar: LembarKeluarProps;
}

/**
 * Kelola lembar konfirmasi keluar.
 *
 * Sesi baru diakhiri setelah lembar selesai keluar, jadi driver sempat
 * melihat orangnya turun dari motor dulu. Sesudah keluar, data lokal baru
 * dihapus kalau tidak ada data yang tersisa.
 */
export function useLembarKeluar({
  aktif,
  hitungTersisa,
  akhiriSesi,
  hapusDataLokal,
}: UseLembarKeluarOpsi): UseLembarKeluarHasil {
  const [terbuka, setTerbuka] = useState(false);
  const [tersisa, setTersisa] = useState<DataTersisa | null>(null);
  // True kalau tombol Ya yang dipakai, jadi keluar hanya jalan setelah itu.
  const yaDipilihRef = useRef(false);
  // Nilai aktif terakhir, buat tahu hitungan yang telat harus diabaikan.
  const aktifRef = useRef(aktif);

  useEffect(() => {
    aktifRef.current = aktif;
  }, [aktif]);

  // Driver yang sudah tidak aktif tidak boleh keluar lewat lembar.
  useEffect(() => {
    if (aktif) return;
    yaDipilihRef.current = false;
    setTerbuka(false);
  }, [aktif]);

  const buka = useCallback(() => {
    yaDipilihRef.current = false;
    hitungTersisa()
      .then((sisa) => {
        // Hitungan yang telat tidak boleh membuka lembar kalau driver sudah
        // tidak aktif.
        if (!aktifRef.current) return;
        setTersisa(sisa);
        setTerbuka(true);
      })
      .catch((err: unknown) => {
        console.error('[LembarKeluar] hitung data tersisa gagal:', err);
        // Jumlahnya tidak diketahui, tapi lembar tetap dibuka supaya driver
        // tetap bisa keluar.
        if (!aktifRef.current) return;
        setTersisa(null);
        setTerbuka(true);
      });
  }, [hitungTersisa]);

  const onConfirm = useCallback(() => {
    yaDipilihRef.current = true;
    setTerbuka(false);
  }, []);

  const onCancel = useCallback(() => {
    setTerbuka(false);
  }, []);

  const onSelesaiKeluar = useCallback(() => {
    // Keluar hanya jalan kalau driver memang memilih Ya.
    if (!yaDipilihRef.current) return;
    yaDipilihRef.current = false;
    akhiriSesi();
    hitungTersisa()
      .then((sisa) => {
        // Data lokal baru dihapus kalau memang tidak ada yang tersisa.
        if (sisa.belumTerkirim > 0 || sisa.codYatim > 0) return;
        hapusDataLokal().catch((err: unknown) => {
          console.error('[LembarKeluar] hapus data lokal gagal:', err);
        });
      })
      .catch((err: unknown) => {
        console.error('[LembarKeluar] hitung data tersisa gagal:', err);
      });
  }, [akhiriSesi, hitungTersisa, hapusDataLokal]);

  return {
    buka,
    lembar: {
      visible: terbuka,
      tersisa,
      onConfirm,
      onCancel,
      onSelesaiKeluar,
    },
  };
}
