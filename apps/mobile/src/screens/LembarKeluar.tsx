/**
 * Lembar konfirmasi keluar untuk driver.
 *
 * Driver yang mau keluar dari akun akan melihat lembar ini. Kalau masih ada
 * data yang belum terkirim, lembar memberi tahu supaya driver tahu datanya
 * tetap aman di HP dan dikirim lagi setelah masuk dengan akun yang sama.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';

import { ConfirmSheet } from '../components/ConfirmSheet';

/** Pesan yang dipakai kalau jumlah data tertunda tidak diketahui. */
const TEKS_INTERNET = 'Untuk masuk lagi nanti, HP perlu tersambung ke internet.';

export interface LembarKeluarProps {
  /** True kalau lembar harus tampil. */
  visible: boolean;
  /** Jumlah data yang belum terkirim, atau null kalau tidak diketahui. */
  jumlahTertunda: number | null;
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
 * Kalau ada data yang belum terkirim, isinya menyebut jumlahnya. Kalau
 * tidak diketahui, isinya cuma mengingatkan bahwa HP perlu tersambung ke
 * internet supaya datanya bisa dikirim.
 */
export function teksKeluar(jumlah: number | null): string {
  if (jumlah === null || jumlah <= 0) return TEKS_INTERNET;
  return (
    `Masih ada ${jumlah} data yang belum terkirim. `
    + 'Data itu tetap di HP ini dan terkirim sesudah kamu masuk lagi '
    + 'dengan akun ini.'
  );
}

/**
 * Lembar konfirmasi keluar.
 *
 * Lembar ini bertanya apa driver mau keluar dari akun.
 */
export function LembarKeluar({
  visible,
  jumlahTertunda,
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
      message={teksKeluar(jumlahTertunda)}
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
  /** Menghitung data yang belum terkirim. */
  hitungTertunda: () => Promise<number>;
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
 * dihapus kalau memang tidak ada data yang tertunda.
 */
export function useLembarKeluar({
  aktif,
  hitungTertunda,
  akhiriSesi,
  hapusDataLokal,
}: UseLembarKeluarOpsi): UseLembarKeluarHasil {
  const [terbuka, setTerbuka] = useState(false);
  const [jumlahTertunda, setJumlahTertunda] = useState<number | null>(null);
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
    hitungTertunda()
      .then((jumlah) => {
        // Hitungan yang telat tidak boleh membuka lembar kalau driver sudah
        // tidak aktif.
        if (!aktifRef.current) return;
        setJumlahTertunda(jumlah);
        setTerbuka(true);
      })
      .catch((err: unknown) => {
        console.error('[LembarKeluar] hitung data tertunda gagal:', err);
        // Jumlahnya tidak diketahui, tapi lembar tetap dibuka supaya driver
        // tetap bisa keluar.
        if (!aktifRef.current) return;
        setJumlahTertunda(null);
        setTerbuka(true);
      });
  }, [hitungTertunda]);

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
    hitungTertunda()
      .then((jumlah) => {
        // Data lokal baru dihapus kalau memang tidak ada yang tertunda.
        if (jumlah !== 0) return;
        hapusDataLokal().catch((err: unknown) => {
          console.error('[LembarKeluar] hapus data lokal gagal:', err);
        });
      })
      .catch((err: unknown) => {
        console.error('[LembarKeluar] hitung data tertunda gagal:', err);
      });
  }, [akhiriSesi, hitungTertunda, hapusDataLokal]);

  return {
    buka,
    lembar: {
      visible: terbuka,
      jumlahTertunda,
      onConfirm,
      onCancel,
      onSelesaiKeluar,
    },
  };
}
