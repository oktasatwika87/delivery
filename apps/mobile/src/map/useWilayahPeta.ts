/**
 * Hook keadaan tiap wilayah peta offline.
 *
 * Satu tempat yang menyimpan keadaan unduhan tiap wilayah: belum, sedang
 * mengunduh, terputus, atau tersimpan. Layar cuma membacanya.
 *
 * Setiap wilayah punya nomor urut. Nomor naik tiap ada aksi (unduh, batal,
 * lanjutkan, hapus), jadi kejadian yang telat datang dari aksi lama
 * diabaikan.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { offlineStorage, type DownloadProgress, type PackInfo } from './offlineStorage';
import { WILAYAH_PETA, formatUkuran, type WilayahPeta } from './wilayahPeta';

/** Keadaan satu wilayah peta. */
export type JenisWilayah = 'belum' | 'mengunduh' | 'terputus' | 'tersimpan';

/** Satu baris wilayah yang tampil di layar. */
export interface BarisWilayah {
  /** Nama paket wilayah ini. */
  nama: string;
  /** Nama yang tampil di layar. */
  label: string;
  /** Keadaan unduhan wilayah ini. */
  jenis: JenisWilayah;
  /** Persen unduhan, bulat. */
  persen: number;
  /** Ukuran berkas yang sudah tersimpan, teks siap tampil. */
  ukuran: string;
  /** Unduhan sedang tersendat, tapi pustaka masih mencoba lagi. */
  tersendat: boolean;
  /** Unduhan boleh dibatalkan. */
  bisaBatal: boolean;
}

/** Galat yang terakhir muncul, satu saja. */
export interface GalatWilayah {
  jenis: 'daftar' | 'unduh' | 'hapus';
  /** Nama wilayah yang bermasalah, tidak ada untuk galat daftar. */
  nama?: string;
}

export interface UseWilayahPeta {
  /** Tiga baris wilayah, null sampai daftar pertama terbaca. */
  wilayah: BarisWilayah[] | null;
  /** Galat terakhir, null kalau tidak ada. */
  galat: GalatWilayah | null;
  /** Mulai unduhan wilayah. */
  unduh: (nama: string) => void;
  /** Batalkan unduhan yang sedang jalan. */
  batal: (nama: string) => void;
  /** Lanjutkan unduhan yang terputus. */
  lanjutkan: (nama: string) => void;
  /** Hapus wilayah yang sudah tersimpan. */
  hapus: (nama: string) => void;
  /** Baca ulang daftar paket. */
  muatUlang: () => void;
  /** Tutup galat yang tampil. */
  tutupGalat: () => void;
}

/** Persen tertinggi sebelum selesai, jumlah total baru diketahui sambil jalan. */
const PERSEN_MAKS = 99;

/** Rentang zoom untuk unduhan peta wilayah. */
const ZOOM_MIN = 10;
const ZOOM_MAKS = 16;

/** Cari data wilayah dari nama paketnya. */
function cariWilayah(nama: string): WilayahPeta | undefined {
  return WILAYAH_PETA.find((item) => item.nama === nama);
}

/** Baris baru untuk satu wilayah, sebelum ada unduhan apa pun. */
function barisAwal(wilayah: WilayahPeta): BarisWilayah {
  return {
    nama: wilayah.nama,
    label: wilayah.label,
    jenis: 'belum',
    persen: 0,
    ukuran: '',
    tersendat: false,
    bisaBatal: false,
  };
}

/** Persen unduhan, bulat ke bawah dan paling tinggi 99 sebelum selesai. */
function persenUnduhan(nilai: number): number {
  return Math.min(PERSEN_MAKS, Math.floor(nilai));
}

/**
 * Persen unduhan dari satu paket.
 *
 * Selama belum ada potongan peta yang masuk, persen terakhir yang dipakai,
 * supaya unduhan yang dilanjutkan tidak turun ke nol dulu. Unduhan baru
 * tetap nol karena mulainya dari nol.
 *
 * Pustaka baru menghitung berkas pengantar, jadi satu berkas selesai
 * terbaca sebagai lima puluh persen padahal belum ada peta yang bisa dipakai.
 */
function persenDariPaket(sumber: PackInfo, persenTerakhir: number): number {
  if (sumber.completedTileCount === 0) return persenTerakhir;
  return persenUnduhan(Math.max(persenTerakhir, sumber.percentage));
}

export function useWilayahPeta(): UseWilayahPeta {
  const [wilayah, setWilayah] = useState<BarisWilayah[] | null>(null);
  const [galat, setGalat] = useState<GalatWilayah | null>(null);

  /** Keadaan tiap wilayah, sumber kebenaran di dalam hook. */
  const barisRef = useRef<Map<string, BarisWilayah>>(new Map());
  /** Nomor urut aksi tiap wilayah. */
  const nomorRef = useRef<Map<string, number>>(new Map());
  /** Wilayah yang sedang dipantau, supaya tidak dipantau dua kali. */
  const dipantauRef = useRef<Set<string>>(new Set());
  /** Hook masih hidup, setelah dibongkar state tidak boleh berubah. */
  const hidupRef = useRef(true);

  useEffect(() => {
    hidupRef.current = true;
    return () => {
      hidupRef.current = false;
    };
  }, []);

  /** Susun ulang baris sesuai urutan wilayah, lalu kirim ke layar. */
  const kirimKeLayar = useCallback(() => {
    if (!hidupRef.current) return;
    setWilayah(
      WILAYAH_PETA.map((item) => barisRef.current.get(item.nama) ?? barisAwal(item)),
    );
  }, []);

  /** Ubah satu baris, lalu kirim ke layar. */
  const tulis = useCallback(
    (nama: string, ubah: (baris: BarisWilayah) => BarisWilayah) => {
      const item = cariWilayah(nama);
      if (!item) return;
      const lama = barisRef.current.get(nama) ?? barisAwal(item);
      barisRef.current.set(nama, ubah(lama));
      kirimKeLayar();
    },
    [kirimKeLayar],
  );

  /** Nomor urut aksi berikutnya untuk satu wilayah. */
  const naikkanNomor = useCallback((nama: string): number => {
    const baru = (nomorRef.current.get(nama) ?? 0) + 1;
    nomorRef.current.set(nama, baru);
    return baru;
  }, []);

  /** Nomor urut aksi terakhir untuk satu wilayah. */
  const nomorSekarang = useCallback((nama: string): number => {
    return nomorRef.current.get(nama) ?? 0;
  }, []);

  /** Terima progres unduhan, abaikan kalau aksi yang memicunya sudah kadaluwarsa. */
  const terimaProgres = useCallback(
    (nama: string, nomor: number, progress: DownloadProgress) => {
      if (!hidupRef.current) return;
      if (nomorSekarang(nama) !== nomor) return;
      const baris = barisRef.current.get(nama);
      if (!baris) return;
      // Setelah tersimpan, progres lain untuk unduhan yang sama diabaikan.
      // Di iOS kejadian selesai bisa datang berulang.
      if (baris.jenis === 'tersimpan') return;

      if (progress.state === 'complete') {
        dipantauRef.current.delete(nama);
        tulis(nama, (lama) => ({
          ...lama,
          jenis: 'tersimpan',
          persen: 100,
          ukuran: formatUkuran(progress.completedTileSize),
          tersendat: false,
          bisaBatal: false,
        }));
        return;
      }

      const persen = persenDariPaket(progress, baris.persen);
      const naik = persen > baris.persen;
      tulis(nama, (lama) => ({
        ...lama,
        jenis: 'mengunduh',
        persen,
        tersendat: naik ? false : lama.tersendat,
      }));
    },
    [nomorSekarang, tulis],
  );

  /** Kejadian galat dari unduhan, hanya tandai tersendat, unduhan belum selesai. */
  const terimaGalat = useCallback(
    (nama: string, nomor: number) => {
      if (!hidupRef.current) return;
      if (nomorSekarang(nama) !== nomor) return;
      tulis(nama, (lama) => ({ ...lama, tersendat: true }));
    },
    [nomorSekarang, tulis],
  );

  /** Pantau unduhan yang sedang jalan, selesai saat pemantauannya terpasang. */
  const mulaiPantau = useCallback(
    (nama: string): Promise<void> => {
      const nomor = nomorSekarang(nama);
      return offlineStorage
        .pantau(
          nama,
          (progress) => terimaProgres(nama, nomor, progress),
          () => terimaGalat(nama, nomor),
        )
        .then(() => undefined)
        .catch((err) => {
          // Pemantauan yang gagal dicatat saja, pembacaan daftar tetap jalan.
          console.warn('[wilayahPeta] pemantauan gagal dipasang', err);
        });
    },
    [nomorSekarang, terimaGalat, terimaProgres],
  );

  /** Baca daftar paket, terapkan ke baris, lalu beritahu perlu baca lagi atau tidak. */
  const bacaDaftar = useCallback(async (): Promise<boolean> => {
    const nomorAwal = new Map(nomorRef.current);
    try {
      const packs = await offlineStorage.listPacks();
      if (!hidupRef.current) return false;

      let perluBacaLagi = false;
      const pantauBaru: Promise<void>[] = [];
      for (const item of WILAYAH_PETA) {
        // Wilayah yang sudah disentuh aksi sejak pembacaan mulai tidak
        // ditimpa, supaya barisnya tidak lompat balik.
        if (nomorSekarang(item.nama) !== (nomorAwal.get(item.nama) ?? 0)) continue;
        const baris = barisRef.current.get(item.nama) ?? barisAwal(item);
        // Paket yang sedang dibuat atau dilanjutkan belum ada di daftar, jadi
        // baris yang sedang diunduh tidak ditimpa.
        if (baris.jenis === 'mengunduh' && !baris.bisaBatal) continue;
        const pack = packs.find((satu) => satu.name === item.nama);

        if (!pack) {
          barisRef.current.set(item.nama, barisAwal(item));
          continue;
        }
        if (pack.state === 'complete') {
          dipantauRef.current.delete(item.nama);
          barisRef.current.set(item.nama, {
            ...baris,
            jenis: 'tersimpan',
            persen: 100,
            ukuran: formatUkuran(pack.completedTileSize),
            tersendat: false,
            bisaBatal: false,
          });
          continue;
        }
        if (pack.state === 'active') {
          // Kalau baris sudah tersimpan, kejadian selesai lebih meyakinkan
          // daripada daftar paket yang masih bilang sedang jalan.
          if (baris.jenis === 'tersimpan') continue;
          barisRef.current.set(item.nama, {
            ...baris,
            jenis: 'mengunduh',
            persen: persenDariPaket(pack, baris.persen),
            tersendat: baris.jenis === 'mengunduh' ? baris.tersendat : false,
            bisaBatal: true,
          });
          if (!dipantauRef.current.has(item.nama)) {
            dipantauRef.current.add(item.nama);
            pantauBaru.push(mulaiPantau(item.nama));
            perluBacaLagi = true;
          }
          continue;
        }
        if (baris.jenis === 'tersimpan') continue;
        barisRef.current.set(item.nama, {
          ...baris,
          jenis: 'terputus',
          persen: persenDariPaket(pack, baris.persen),
          tersendat: false,
          bisaBatal: false,
        });
      }
      kirimKeLayar();
      // Pembacaan daftar kedua menunggu semua pemantauan yang baru dimulai
      // selesai terpasang, supaya daftarnya sudah memuat paket yang dipantau.
      await Promise.all(pantauBaru);
      return perluBacaLagi;
    } catch (err) {
      if (!hidupRef.current) return false;
      console.warn('[wilayahPeta] daftar peta gagal dibaca', err);
      for (const item of WILAYAH_PETA) {
        if (nomorSekarang(item.nama) !== (nomorAwal.get(item.nama) ?? 0)) continue;
        barisRef.current.set(item.nama, barisAwal(item));
      }
      kirimKeLayar();
      setGalat({ jenis: 'daftar' });
      return false;
    }
  }, [kirimKeLayar, mulaiPantau, nomorSekarang]);

  /** Baca daftar paket, sekali lagi kalau ada unduhan yang sedang dipantau. */
  const muatUlang = useCallback(() => {
    // Hanya galat daftar yang hilang, galat wilayah lain tetap sampai aksinya
    // dijalankan.
    setGalat((sekarang) => (sekarang?.jenis === 'daftar' ? null : sekarang));
    void bacaDaftar().then((perluLagi) => {
      // Unduhan yang selesai di sela pemantauan tidak menggantung, jadi
      // daftarnya dibaca sekali lagi.
      if (perluLagi) void bacaDaftar();
    });
  }, [bacaDaftar]);

  /** Hapus galat milik satu wilayah, galat daftar tidak ikut hilang. */
  const bersihkanGalat = useCallback((nama: string) => {
    setGalat((sekarang) => {
      if (!sekarang) return sekarang;
      if (sekarang.jenis === 'daftar') return sekarang;
      if (sekarang.nama !== nama) return sekarang;
      return null;
    });
  }, []);

  useEffect(() => {
    muatUlang();
  }, [muatUlang]);

  /** Mulai unduhan wilayah. */
  const unduh = useCallback(
    (nama: string) => {
      const item = cariWilayah(nama);
      if (!item) return;
      bersihkanGalat(nama);
      const nomor = naikkanNomor(nama);
      dipantauRef.current.delete(nama);
      tulis(nama, (lama) => ({
        ...lama,
        jenis: 'mengunduh',
        persen: 0,
        tersendat: false,
        bisaBatal: false,
      }));

      void offlineStorage
        .downloadRegion(
          {
            name: nama,
            bounds: item.bounds,
            minZoom: ZOOM_MIN,
            maxZoom: ZOOM_MAKS,
          },
          (progress) => terimaProgres(nama, nomor, progress),
          () => terimaGalat(nama, nomor),
        )
        .then(() => {
          // Unduhan sudah terdaftar di native, sekarang boleh dibatalkan.
          if (!hidupRef.current) return;
          if (nomorSekarang(nama) !== nomor) return;
          tulis(nama, (lama) => ({ ...lama, bisaBatal: true }));
        })
        .catch(() => {
          if (!hidupRef.current) return;
          if (nomorSekarang(nama) !== nomor) return;
          tulis(nama, (lama) => ({
            ...lama,
            jenis: 'belum',
            persen: 0,
            tersendat: false,
            bisaBatal: false,
          }));
          setGalat({ jenis: 'unduh', nama });
        });
    },
    [bersihkanGalat, naikkanNomor, nomorSekarang, terimaGalat, terimaProgres, tulis],
  );

  /** Batalkan unduhan yang sedang jalan. */
  const batal = useCallback(
    (nama: string) => {
      const baris = barisRef.current.get(nama);
      if (!baris || !baris.bisaBatal) return;
      bersihkanGalat(nama);
      naikkanNomor(nama);
      dipantauRef.current.delete(nama);
      tulis(nama, (lama) => ({
        ...lama,
        jenis: 'belum',
        persen: 0,
        tersendat: false,
        bisaBatal: false,
      }));
      void offlineStorage.deletePack(nama).catch(() => {
        if (!hidupRef.current) return;
        setGalat({ jenis: 'hapus', nama });
        muatUlang();
      });
    },
    [bersihkanGalat, muatUlang, naikkanNomor, tulis],
  );

  /** Hapus wilayah yang sudah tersimpan. */
  const hapus = useCallback(
    (nama: string) => {
      const baris = barisRef.current.get(nama);
      if (!baris || baris.jenis !== 'tersimpan') return;
      bersihkanGalat(nama);
      naikkanNomor(nama);
      dipantauRef.current.delete(nama);
      tulis(nama, (lama) => ({
        ...lama,
        jenis: 'belum',
        persen: 0,
        tersendat: false,
        bisaBatal: false,
      }));
      void offlineStorage.deletePack(nama).catch(() => {
        if (!hidupRef.current) return;
        setGalat({ jenis: 'hapus', nama });
        muatUlang();
      });
    },
    [bersihkanGalat, muatUlang, naikkanNomor, tulis],
  );

  /** Lanjutkan unduhan yang terputus. */
  const lanjutkan = useCallback(
    (nama: string) => {
      const baris = barisRef.current.get(nama);
      if (!baris || baris.jenis !== 'terputus') return;
      bersihkanGalat(nama);
      const nomor = naikkanNomor(nama);
      tulis(nama, (lama) => ({
        ...lama,
        jenis: 'mengunduh',
        persen: lama.persen,
        tersendat: false,
        bisaBatal: false,
      }));

      void offlineStorage
        .lanjutkan(
          nama,
          (progress) => terimaProgres(nama, nomor, progress),
          () => terimaGalat(nama, nomor),
        )
        .then(() => {
          if (!hidupRef.current) return;
          if (nomorSekarang(nama) !== nomor) return;
          tulis(nama, (lama) => ({ ...lama, bisaBatal: true }));
        })
        .catch(() => {
          if (!hidupRef.current) return;
          if (nomorSekarang(nama) !== nomor) return;
          tulis(nama, (lama) => ({
            ...lama,
            jenis: 'terputus',
            tersendat: false,
            bisaBatal: false,
          }));
          setGalat({ jenis: 'unduh', nama });
        });
    },
    [bersihkanGalat, naikkanNomor, nomorSekarang, terimaGalat, terimaProgres, tulis],
  );

  /** Tutup galat yang tampil. */
  const tutupGalat = useCallback(() => {
    setGalat(null);
  }, []);

  return {
    wilayah,
    galat,
    unduh,
    batal,
    lanjutkan,
    hapus,
    muatUlang,
    tutupGalat,
  };
}
