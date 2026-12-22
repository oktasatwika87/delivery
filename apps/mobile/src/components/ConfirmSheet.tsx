/**
 * Lembar konfirmasi dari bawah.
 *
 * Lembar muncul dari bawah layar untuk minta kepastian pengguna. Lembar naik
 * sambil motornya jalan ke kanan, dan keluar dengan motor berbalik ke kiri
 * kalau Tidak yang dipilih.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from './Button';
import { PengendaraJalan } from './PengendaraJalan';
import { RiderArt, UKURAN_RIDER } from './RiderArt';
import { SosokDriver } from './SosokDriver';
import {
  BATAS_WAKTU_BUKA,
  JEDA_YA_ADEGAN,
  KELUAR_BELUM,
  KELUAR_TIDAK,
  KELUAR_YA,
  LAMA_WAKTU_KELUAR,
  keadaanAwal,
  keadaanSosok,
  type AdeganDriver,
  type KeadaanSosok,
} from './gerakSosok';
import { ANGGUK_RIDER, deretTitik, exitEasing, standardEasing } from './motion/presets';
import { useLambai } from './motion/useLambai';
import { useTheme } from '../theme/ThemeProvider';
import { elevation, motion, radius, space, type } from '../theme/tokens';

/** Jarak gambar motor dari tepi lembar. */
const MARGIN_GAMBAR = 12;
/** Tinggi baris gambar motor. */
const TINGGI_BARIS = 80;
/** Tebal garis rel dan garis biru di baris gambar. */
const TEBAL_GARIS = 3 * UKURAN_RIDER.skala;
/** Ujung kanan garis biru saat diam, dari tepi lembar sampai bawah roda depan. */
const PANJANG_GARIS_BIRU = MARGIN_GAMBAR + UKURAN_RIDER.ujungRodaDepanX;

/** Durasi motor berjalan ke tempatnya saat lembar dibuka. */
const DURASI_MASUK_GESER = 450;
/** Jeda motor berjalan setelah lembar mulai naik. */
const JEDA_MASUK_GESER = 60;
/** Durasi gambar berbalik arah, saat keluar lewat Tidak dan saat dibuka lagi selagi keluar. */
const DURASI_BALIK = 140;
/** Jeda motor mulai jalan ke kiri, dihitung dari saat Tidak dipilih. */
const JEDA_TIDAK_GESER = 100;
/** Jeda lembar mulai turun, dihitung dari saat Tidak dipilih. */
const JEDA_TIDAK_LEMBAR = 180;
/** Jeda latar mulai pudar, dihitung dari saat Tidak dipilih. */
const JEDA_TIDAK_LATAR = 360;
/** Jeda lembar mulai turun, dihitung dari saat Ya dipilih. */
const JEDA_YA_LEMBAR = 140;
/** Jeda latar mulai pudar, dihitung dari saat Ya dipilih. */
const JEDA_YA_LATAR = 300;

/** Jeda orang melambai, dihitung dari motornya berhenti di tempatnya. */
const JEDA_LAMBAI = 150;
/**
 * Berapa milidetik orang mulai melambai, dihitung dari mulai bukanya lembar.
 *
 * Motornya berhenti setelah jeda masuk dan durasi masuk, baru orang melambai.
 */
const JEDA_MULAI_LAMBAI = JEDA_MASUK_GESER + DURASI_MASUK_GESER + JEDA_LAMBAI;
/** Durasi bagasi terbuka. */
const DURASI_BUKA_BAGASI = 160;
/** Durasi bagasi menutup lagi. */
const DURASI_TUTUP_BAGASI = 140;
/** Berapa lama bagasi terbuka sebelum menutup lagi. */
const JEDA_TAHAN_BAGASI = 100;
/** Jeda motor jalan ke kanan, dihitung dari saat Ya dipilih. */
const JEDA_YA_GESER_BAGASI = 420;
/** Jeda lembar mulai turun, dihitung dari saat Ya dengan bagasi dipilih. */
const JEDA_YA_LEMBAR_BAGASI = 540;
/** Jeda latar mulai pudar, dihitung dari saat Ya dengan bagasi dipilih. */
const JEDA_YA_LATAR_BAGASI = 700;
/** Durasi orang yang duduk pudar, dihitung dari saat Tidak dipilih. */
const DURASI_PUDAR_ORANG = 140;
/** Jeda orang mulai jalan kaki, dihitung dari saat Tidak dipilih. */
const JEDA_JALAN_KAKI = 100;
/** Durasi orang berjalan kaki sampai habis jalan. */
const DURASI_JALAN_KAKI = 900;
/** Jeda lembar mulai turun, dihitung dari saat Tidak dipilih untuk driver. */
const JEDA_TIDAK_LEMBAR_DRIVER = 450;
/** Jeda latar mulai pudar, dihitung dari saat Tidak dipilih untuk driver. */
const JEDA_TIDAK_LATAR_DRIVER = 650;
/** Durasi lembar turun, dihitung dari saat Tidak dipilih untuk driver. */
const DURASI_TURUN_LEMBAR_DRIVER = 300;
/** Sudut tutup bagasi saat terbuka. */
const SUDUT_TUTUP_TERBUKA = -75;

/**
 * Berapa jauh orang dan ujung garis biru jalan ke kiri.
 *
 * Keduanya harus lewat tepi kiri lembar, jadi jaraknya sama.
 */
const JARAK_SOSOK = -(PANJANG_GARIS_BIRU + TEBAL_GARIS);

export type ConfirmSheetTone = 'primary' | 'danger';

/** Peran orang yang memakai lembar ini. */
export type ConfirmSheetPeran = 'customer' | 'driver';

export interface ConfirmSheetProps {
  /** True kalau lembar harus tampil. */
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** Teks tombol bawah, pilihan untuk tidak jadi. Bawaannya Tidak. */
  cancelLabel?: string;
  /** Nada tombol Ya. Bawaannya primary. */
  tone?: ConfirmSheetTone;
  /**
   * Peran orang yang memakai lembar.
   *
   * Bawaannya customer. Peran driver memakai gerak orang yang turun dari
   * motor dan jalan kaki.
   */
  peran?: ConfirmSheetPeran;
  /**
   * True kalau motornya harus membuka bagasi dulu.
   *
   * Bawaannya false, dan hanya berlaku untuk peran driver.
   */
  bukaBagasi?: boolean;
  /**
   * Adegan yang sedang terjadi di motor.
   *
   * Bawaannya tidak ada, jadi motornya hanya jalan seperti biasa. Kalau ada,
   * orangnya turun dari motor jadi sosok yang digambar sendiri. Hanya berlaku
   * untuk peran driver, dan mengabaikan `bukaBagasi`.
   */
  adegan?: AdeganDriver;
  /** Dipanggil saat tombol Ya ditekan. */
  onConfirm: () => void;
  /**
   * Dipanggil saat Tidak dipilih lewat tombol Tidak, ketuk latar, tombol
   * kembali Android, atau gestur escape.
   */
  onCancel: () => void;
  /**
   * Dipanggil saat gerak keluar lewat tombol Ya dimulai.
   *
   * Pemanggil bisa memakainya untuk menahan isi layar supaya tidak berubah di
   * tengah gerak motor.
   */
  onMulaiKeluar?: () => void;
  /**
   * Dipanggil waktu lembar sudah dilepas, sesudah gerak keluar selesai.
   */
  onSelesaiKeluar?: () => void;
}

/**
 * Lembar konfirmasi dari bawah.
 *
 * Pemanggil mengubah `visible` jadi false di dalam `onConfirm` dan
 * `onCancel`. Kalau tidak, lembar tetap lepas sesudah gerak keluar, tapi
 * tidak bisa dibuka lagi selama `visible` masih true.
 */
export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Tidak',
  tone = 'primary',
  peran = 'customer',
  bukaBagasi = false,
  adegan,
  onConfirm,
  onCancel,
  onMulaiKeluar,
  onSelesaiKeluar,
}: ConfirmSheetProps): React.JSX.Element | null {
  const { name, colors } = useTheme();
  const inset = useSafeAreaInsets();
  const kurangiGerak = useReducedMotion();

  /** True kalau lembar ini dipakai orang yang jadi driver. */
  const isDriver = peran === 'driver';

  /** Adegan yang sedang terjadi, cuma untuk driver. */
  const adeganPemain = isDriver ? adegan : undefined;

  const latar = useSharedValue(0);
  const naik = useSharedValue(0);
  const geser = useSharedValue(0);
  const arah = useSharedValue(1);
  const opasitasLembar = useSharedValue(0);
  /** Condong gambar orang, jadi orangnya mengangguk saat motor berhenti. */
  const condong = useSharedValue(0);
  /** Sudut tutup bagasi, nol tertutup dan minus 75 terbuka. */
  const tutup = useSharedValue(0);
  /** Seberapa terlihat orang yang duduk di motor, satu tampil dan nol hilang. */
  const orang = useSharedValue(1);
  /** Seberapa terlihat orang yang jalan kaki, nol tersembunyi dan satu tampil. */
  const opasitasSosok = useSharedValue(0);
  /** Kemajuan jalan kaki orang, nol di tempat awal dan satu di ujung jalan. */
  const kemajuan = useSharedValue(0);
  /** Waktu sejak lembar dibuka, dalam milidetik. */
  const waktuBuka = useSharedValue(0);
  /** Waktu sejak keluar dimulai, dalam milidetik. */
  const waktuKeluar = useSharedValue(0);
  /** Macam keluarnya: belum, ya, atau tidak. */
  const jenisKeluar = useSharedValue<number>(KELUAR_BELUM);

  /**
   * Keadaan sosok sekarang.
   *
   * Kalau tidak ada adegan, keadaan tetap awal, jadi orangnya tetap duduk di
   * motor dan tidak ada sosok yang digambar.
   */
  const keadaan = useDerivedValue(() => {
    'worklet';
    if (adeganPemain === undefined) return keadaanAwal();
    return keadaanSosok(
      adeganPemain,
      waktuBuka.value,
      waktuKeluar.value,
      jenisKeluar.value,
    );
  });

  const [terpasang, setTerpasang] = useState(visible);
  const [lebarLembar, setLebarLembar] = useState(0);
  const [tinggiLembar, setTinggiLembar] = useState(0);
  /** True kalau orangnya sedang melambai. */
  const [lambaiAktif, setLambaiAktif] = useState(false);

  /** True kalau sedang keluar, supaya geraknya tidak dijalankan dua kali. */
  const sedangKeluar = useRef(false);
  /** True kalau sudah ada pilihan, jadi ketukan berikutnya diabaikan. */
  const sudahPilih = useRef(false);
  /** True kalau lembar sudah pernah diukur, jadi geraknya jalan sekali saja. */
  const sudahTerukur = useRef(false);
  /** Nilai visible terakhir, buat tahu pemanggil membuka atau menutup lembar. */
  const visibleTerakhir = useRef(visible);
  /** Timer lambaian orang, dibuang supaya tidak ada state baru sesudah lepas. */
  const timerLambai = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Membuang timer lambaian orang yang masih menunggu. */
  const bersihkanTimerLambai = useCallback(() => {
    if (timerLambai.current !== null) {
      clearTimeout(timerLambai.current);
      timerLambai.current = null;
    }
  }, []);

  /** Menghentikan lambaian orang, jadi lengannya turun lagi. */
  const stopLambai = useCallback(() => {
    bersihkanTimerLambai();
    setLambaiAktif(false);
  }, [bersihkanTimerLambai]);

  /**
   * Mengembalikan gerak khusus driver ke posisi awal.
   *
   * Animasi yang sedang jalan dibatalkan dulu, supaya gerak keluar yang
   * keburu tidak meninggalkan motornya dalam keadaan setengah jalan.
   */
  const resetGerakDriver = useCallback(() => {
    cancelAnimation(tutup);
    cancelAnimation(orang);
    cancelAnimation(opasitasSosok);
    cancelAnimation(kemajuan);
    tutup.value = 0;
    orang.value = 1;
    opasitasSosok.value = 0;
    kemajuan.value = 0;
  }, [tutup, orang, opasitasSosok, kemajuan]);

  /**
   * Menjadwalkan lambaian orang.
   *
   * Motornya berhenti dulu, baru orangnya melambai, jadi lambaian dijadwalkan
   * dari mulai bukanya lembar. Kalau gerakan dikurangi, lambaian tidak jalan.
   */
  const jadwalkanLambai = useCallback(() => {
    bersihkanTimerLambai();
    if (!isDriver || kurangiGerak) return;
    // Yang melambai cuma adegan hore, adegan lain orangnya ada urusannya.
    if (adeganPemain !== undefined && adeganPemain !== 'hore') return;
    timerLambai.current = setTimeout(() => {
      timerLambai.current = null;
      setLambaiAktif(true);
    }, JEDA_MULAI_LAMBAI);
  }, [bersihkanTimerLambai, isDriver, kurangiGerak, adeganPemain]);

  const lepas = useCallback(() => {
    bersihkanTimerLambai();
    if (adeganPemain !== undefined) {
      cancelAnimation(waktuBuka);
      cancelAnimation(waktuKeluar);
    }
    setTerpasang(false);
    onSelesaiKeluar?.();
  }, [onSelesaiKeluar, bersihkanTimerLambai, adeganPemain, waktuBuka, waktuKeluar]);

  /**
   * Keluar karena Tidak.
   *
   * Untuk customer motornya berbalik lalu jalan ke kiri. Untuk driver motornya
   * tetap di tempat, orangnya turun dari motor lalu jalan kaki ke kiri.
   */
  const keluarTidak = useCallback(() => {
    sedangKeluar.current = true;

    // Orangnya mengangguk, jadi condongnya dibatalkan dan dikembalikan tegak.
    cancelAnimation(condong);
    condong.value = 0;

    if (kurangiGerak) {
      lepas();
      return;
    }

    if (adeganPemain !== undefined) {
      // Motornya tidak berbalik dan tidak bergeser. Sosoknya yang jalan ke
      // kiri, jadi motornya diam di tempat.
      stopLambai();
      cancelAnimation(waktuBuka);
      jenisKeluar.value = KELUAR_TIDAK;
      waktuKeluar.value = 0;
      waktuKeluar.value = withTiming(LAMA_WAKTU_KELUAR, {
        duration: LAMA_WAKTU_KELUAR,
        easing: Easing.linear,
      });
      naik.value = withDelay(
        JEDA_TIDAK_LEMBAR_DRIVER,
        withTiming(tinggiLembar, {
          duration: DURASI_TURUN_LEMBAR_DRIVER,
          easing: exitEasing,
        }),
      );
      latar.value = withDelay(
        JEDA_TIDAK_LATAR_DRIVER,
        withTiming(
          0,
          { duration: motion.duration.fadeOut, easing: exitEasing },
          (habis) => {
            if (habis) runOnJS(lepas)();
          },
        ),
      );
      return;
    }

    if (isDriver) {
      // Motornya tidak berbalik dan tidak bergeser. Orangnya turun dari motor
      // lalu jalan kaki ke kiri.
      stopLambai();
      orang.value = withTiming(0, {
        duration: DURASI_PUDAR_ORANG,
        easing: standardEasing,
      });
      opasitasSosok.value = withTiming(1, {
        duration: DURASI_PUDAR_ORANG,
        easing: standardEasing,
      });
      kemajuan.value = withDelay(
        JEDA_JALAN_KAKI,
        withTiming(1, {
          duration: DURASI_JALAN_KAKI,
          easing: Easing.linear,
        }),
      );
      naik.value = withDelay(
        JEDA_TIDAK_LEMBAR_DRIVER,
        withTiming(tinggiLembar, {
          duration: DURASI_TURUN_LEMBAR_DRIVER,
          easing: exitEasing,
        }),
      );
      latar.value = withDelay(
        JEDA_TIDAK_LATAR_DRIVER,
        withTiming(
          0,
          { duration: motion.duration.fadeOut, easing: exitEasing },
          (habis) => {
            if (habis) runOnJS(lepas)();
          },
        ),
      );
      return;
    }

    arah.value = withTiming(-1, {
      duration: DURASI_BALIK,
      easing: standardEasing,
    });
    geser.value = withDelay(
      JEDA_TIDAK_GESER,
      withTiming(-(MARGIN_GAMBAR + UKURAN_RIDER.lebar), {
        duration: motion.duration.exit,
        easing: exitEasing,
      }),
    );
    naik.value = withDelay(
      JEDA_TIDAK_LEMBAR,
      withTiming(tinggiLembar, {
        duration: motion.duration.exit,
        easing: exitEasing,
      }),
    );
    latar.value = withDelay(
      JEDA_TIDAK_LATAR,
      withTiming(
        0,
        { duration: motion.duration.fadeOut, easing: exitEasing },
        (habis) => {
          if (habis) runOnJS(lepas)();
        },
      ),
    );
  }, [
    arah,
    geser,
    latar,
    naik,
    tinggiLembar,
    lepas,
    kurangiGerak,
    condong,
    isDriver,
    stopLambai,
    orang,
    opasitasSosok,
    kemajuan,
    adeganPemain,
    waktuBuka,
    waktuKeluar,
    jenisKeluar,
  ]);

  /**
   * Keluar karena Ya: motor jalan ke kanan sampai keluar dari tepi lembar.
   *
   * Untuk driver yang harus membuka bagasi, motornya baru jalan setelah
   * bagasi terbuka sebentar lalu ditutup lagi.
   */
  const keluarYa = useCallback(() => {
    if (sedangKeluar.current) return;
    sedangKeluar.current = true;

    // Orangnya mengangguk, jadi condongnya dibatalkan dan dikembalikan tegak.
    cancelAnimation(condong);
    condong.value = 0;

    if (kurangiGerak) {
      lepas();
      return;
    }

    // Pemanggil diberi tahu sebelum motor jalan, supaya isinya bisa ditahan
    // selama gerak keluar.
    onMulaiKeluar?.();

    if (adeganPemain !== undefined) {
      // Motornya diam di tempat, yang gerak orangnya sendiri. Bagasi juga
      // diabaikan, soalnya adegan yang menentukan motornya.
      stopLambai();
      cancelAnimation(waktuBuka);
      jenisKeluar.value = KELUAR_YA;
      waktuKeluar.value = 0;
      waktuKeluar.value = withTiming(LAMA_WAKTU_KELUAR, {
        duration: LAMA_WAKTU_KELUAR,
        easing: Easing.linear,
      });
      naik.value = withDelay(
        JEDA_YA_ADEGAN[adeganPemain].lembar,
        withTiming(tinggiLembar, {
          duration: motion.duration.exit,
          easing: exitEasing,
        }),
      );
      latar.value = withDelay(
        JEDA_YA_ADEGAN[adeganPemain].latar,
        withTiming(
          0,
          { duration: motion.duration.fadeOut, easing: exitEasing },
          (habis) => {
            if (habis) runOnJS(lepas)();
          },
        ),
      );
      return;
    }

    if (isDriver) {
      stopLambai();
      if (bukaBagasi) {
        // Bagasi terbuka, ditahan sebentar, lalu ditutup lagi. Motornya baru
        // jalan setelah bagasi selesai.
        tutup.value = withSequence(
          withTiming(SUDUT_TUTUP_TERBUKA, {
            duration: DURASI_BUKA_BAGASI,
            easing: standardEasing,
          }),
          withTiming(SUDUT_TUTUP_TERBUKA, {
            duration: JEDA_TAHAN_BAGASI,
            easing: standardEasing,
          }),
          withTiming(0, {
            duration: DURASI_TUTUP_BAGASI,
            easing: standardEasing,
          }),
        );
        geser.value = withDelay(
          JEDA_YA_GESER_BAGASI,
          withTiming(lebarLembar - MARGIN_GAMBAR, {
            duration: motion.duration.exit,
            easing: exitEasing,
          }),
        );
        naik.value = withDelay(
          JEDA_YA_LEMBAR_BAGASI,
          withTiming(tinggiLembar, {
            duration: motion.duration.exit,
            easing: exitEasing,
          }),
        );
        latar.value = withDelay(
          JEDA_YA_LATAR_BAGASI,
          withTiming(
            0,
            { duration: motion.duration.fadeOut, easing: exitEasing },
            (habis) => {
              if (habis) runOnJS(lepas)();
            },
          ),
        );
        return;
      }
    }

    geser.value = withTiming(lebarLembar - MARGIN_GAMBAR, {
      duration: motion.duration.exit,
      easing: exitEasing,
    });
    naik.value = withDelay(
      JEDA_YA_LEMBAR,
      withTiming(tinggiLembar, {
        duration: motion.duration.exit,
        easing: exitEasing,
      }),
    );
    latar.value = withDelay(
      JEDA_YA_LATAR,
      withTiming(
        0,
        { duration: motion.duration.fadeOut, easing: exitEasing },
        (habis) => {
          if (habis) runOnJS(lepas)();
        },
      ),
    );
  }, [
    geser,
    latar,
    naik,
    lebarLembar,
    tinggiLembar,
    lepas,
    kurangiGerak,
    onMulaiKeluar,
    condong,
    isDriver,
    bukaBagasi,
    stopLambai,
    tutup,
    adeganPemain,
    waktuBuka,
    waktuKeluar,
    jenisKeluar,
  ]);

  /**
   * Membuka lembar: latar pudar masuk, lembar naik, motor menghadap kanan lalu
   * jalan ke tempatnya.
   *
   * Fungsi ini dipakai dua kali: saat lembar diukur pertama kali, dan saat
   * lembar yang sedang keluar dibuka lagi. Bedanya cuma nilai awal yang
   * diisi saat pengukuran.
   */
  const bukaLembar = useCallback(() => {
    if (isDriver) {
      // Gerak khusus driver dikembalikan ke awal, supaya lembar yang dibuka
      // lagi di tengah gerak keluar tampil utuh.
      resetGerakDriver();
    }

    if (adeganPemain !== undefined) {
      // Waktu adegan dihitung dari nol, jadi gerak adegan mulai dari awal.
      cancelAnimation(waktuBuka);
      cancelAnimation(waktuKeluar);
      waktuBuka.value = 0;
      waktuKeluar.value = 0;
      jenisKeluar.value = KELUAR_BELUM;
    }

    if (kurangiGerak) {
      latar.value = 1;
      naik.value = 0;
      geser.value = 0;
      arah.value = 1;
      condong.value = 0;
      return;
    }
    latar.value = withTiming(1, {
      duration: motion.duration.fadeIn,
      easing: standardEasing,
    });
    naik.value = withTiming(0, {
      duration: motion.duration.enter,
      easing: standardEasing,
    });
    arah.value = withTiming(1, {
      duration: DURASI_BALIK,
      easing: standardEasing,
    });
    geser.value = withDelay(
      JEDA_MASUK_GESER,
      withTiming(0, {
        duration: DURASI_MASUK_GESER,
        easing: standardEasing,
      }),
    );
    // Orangnya mengangguk begitu motornya berhenti di tempatnya.
    condong.value = withDelay(
      JEDA_MASUK_GESER + DURASI_MASUK_GESER,
      deretTitik(ANGGUK_RIDER, motion.duration.angguk, standardEasing),
    );

    if (adeganPemain !== undefined) {
      // Jam buka berjalan lurus, jadi keadaan adegan bisa dibaca dari waktu
      // yang sudah lewat.
      waktuBuka.value = withTiming(BATAS_WAKTU_BUKA, {
        duration: BATAS_WAKTU_BUKA,
        easing: Easing.linear,
      });
    }

    if (isDriver) {
      // Orangnya melambai setelah motornya berhenti.
      jadwalkanLambai();
    }
  }, [
    arah,
    geser,
    latar,
    naik,
    kurangiGerak,
    condong,
    isDriver,
    resetGerakDriver,
    jadwalkanLambai,
    adeganPemain,
    waktuBuka,
    waktuKeluar,
    jenisKeluar,
  ]);

  const pilihYa = useCallback(() => {
    if (sudahPilih.current || sedangKeluar.current) return;
    sudahPilih.current = true;
    onConfirm();
    keluarYa();
  }, [onConfirm, keluarYa]);

  const pilihTidak = useCallback(() => {
    if (sudahPilih.current || sedangKeluar.current) return;
    sudahPilih.current = true;
    onCancel();
    keluarTidak();
  }, [onCancel, keluarTidak]);

  // Perubahan visible mengatur pasang dan lepasnya lembar. Lembar yang masih
  // terpasang dan sudah diukur diulang geraknya dari posisi sekarang, jadi
  // gerak keluar yang kebatal tidak membuat lembar hilang.
  useEffect(() => {
    if (visible === visibleTerakhir.current) return;
    visibleTerakhir.current = visible;

    if (visible) {
      sedangKeluar.current = false;
      sudahPilih.current = false;
      if (terpasang && sudahTerukur.current) {
        bukaLembar();
        return;
      }
      // Lembar yang sudah lepas: dipasang lagi dan menunggu pengukuran.
      sudahTerukur.current = false;
      opasitasLembar.value = 0;
      setTerpasang(true);
      return;
    }

    // Ditutup dari luar: keluar seperti memilih Tidak, tanpa memanggil apa pun.
    // Lembar yang sedang keluar lewat Ya sudah punya geraknya sendiri, jadi
    // jalur ini tidak boleh jalan lagi.
    if (sedangKeluar.current) return;
    sudahPilih.current = true;
    keluarTidak();
  }, [visible, terpasang, keluarTidak, opasitasLembar, bukaLembar]);

  // Ukuran lembar diketahui dari pengukuran pertamanya, lalu geraknya mulai.
  const ukurLembar = useCallback(
    (peristiwa: LayoutChangeEvent) => {
      const { width, height } = peristiwa.nativeEvent.layout;
      setLebarLembar(width);
      setTinggiLembar(height);
      if (sudahTerukur.current) return;
      sudahTerukur.current = true;

      if (isDriver) {
        resetGerakDriver();
      }

      opasitasLembar.value = 1;
      if (kurangiGerak) {
        bukaLembar();
        return;
      }
      naik.value = height;
      geser.value = -(MARGIN_GAMBAR + UKURAN_RIDER.lebar);
      arah.value = 1;
      latar.value = 0;

      bukaLembar();
    },
    [
      arah,
      geser,
      latar,
      naik,
      opasitasLembar,
      bukaLembar,
      kurangiGerak,
      isDriver,
      resetGerakDriver,
    ],
  );

  // Timer lambaian dibuang waktu komponen dilepas, supaya tidak ada state
  // baru sesudah lembar hilang.
  useEffect(() => bersihkanTimerLambai, [bersihkanTimerLambai]);

  // Hitungan waktu adegan dibuang waktu komponen dilepas.
  useEffect(() => {
    return () => {
      if (adeganPemain === undefined) return;
      cancelAnimation(waktuBuka);
      cancelAnimation(waktuKeluar);
    };
  }, [adeganPemain, waktuBuka, waktuKeluar]);

  const gayaLatar = useAnimatedStyle(() => ({ opacity: latar.value }));
  const gayaLembar = useAnimatedStyle(() => ({
    transform: [{ translateY: naik.value }],
    opacity: opasitasLembar.value,
  }));
  // Garis biru digeser bersama motornya, jadi panjangnya tetap. Untuk driver,
  // ujungnya ikut memendek mengikuti orang yang jalan kaki. Kalau ada adegan,
  // ujungnya ikut geser mengikuti jalan sosoknya.
  const gayaGarisBiru = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: isDriver
          ? adeganPemain !== undefined
            ? geser.value + keadaan.value.geserGaris * UKURAN_RIDER.skala
            : geser.value + kemajuan.value * JARAK_SOSOK
          : geser.value,
      },
    ],
  }));

  if (!terpasang) {
    return null;
  }

  // Tema terang memakai elevasi, tema gelap ambil kedalaman dari warnanya.
  const bayangan = name === 'terang' ? { elevation: elevation.overlay } : null;
  const tinggiGaris = UKURAN_RIDER.dasarRodaY - TEBAL_GARIS / 2;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={pilihTidak}
    >
      <View style={styles.akar}>
        <Animated.View
          testID="pembungkus-latar"
          style={[StyleSheet.absoluteFill, gayaLatar]}
          pointerEvents="box-none"
        >
          <Pressable
            testID="latar-lembar"
            onPress={pilihTidak}
            accessible={false}
            importantForAccessibility="no"
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          />
        </Animated.View>
        <Animated.View
          testID="lembar-konfirmasi"
          onLayout={ukurLembar}
          onAccessibilityEscape={pilihTidak}
          style={[
            styles.lembar,
            {
              backgroundColor: colors.surface,
              paddingBottom: space[4] + inset.bottom,
            },
            bayangan,
            gayaLembar,
          ]}
        >
          <View
            testID="baris-motor"
            style={styles.barisMotor}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <View
              style={[
                styles.garis,
                styles.garisPenuh,
                {
                  top: tinggiGaris,
                  backgroundColor: colors.rail,
                },
              ]}
            />
            <Animated.View
              testID="garis-biru"
              style={[
                styles.garis,
                {
                  top: tinggiGaris,
                  left: -lebarLembar,
                  width: lebarLembar + PANJANG_GARIS_BIRU,
                  backgroundColor: colors.info,
                },
                gayaGarisBiru,
              ]}
            />
            <View style={styles.gambar}>
              {isDriver ? (
                adeganPemain !== undefined ? (
                  <GambarSosok
                    geser={geser}
                    arah={arah}
                    condong={condong}
                    keadaan={keadaan}
                    adegan={adeganPemain}
                    lambaiAktif={lambaiAktif}
                  />
                ) : (
                  <GambarDriver
                    geser={geser}
                    arah={arah}
                    condong={condong}
                    tutup={tutup}
                    orang={orang}
                    opasitasSosok={opasitasSosok}
                    kemajuan={kemajuan}
                    lambaiAktif={lambaiAktif}
                  />
                )
              ) : (
                <RiderArt geser={geser} arah={arah} condong={condong} />
              )}
            </View>
          </View>
          <Text
            accessibilityRole="header"
            style={[styles.judul, { color: colors.text }]}
          >
            {title}
          </Text>
          <Text style={[styles.isi, { color: colors.textMuted }]}>{message}</Text>
          <View style={styles.tombol}>
            <Button
              title={confirmLabel}
              onPress={pilihYa}
              size="lg"
              variant={tone === 'danger' ? 'dangerFill' : 'primary'}
            />
            <Button
              title={cancelLabel}
              onPress={pilihTidak}
              size="lg"
              variant="ghost"
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

interface GambarDriverProps {
  geser: SharedValue<number>;
  arah: SharedValue<number>;
  condong: SharedValue<number>;
  tutup: SharedValue<number>;
  orang: SharedValue<number>;
  opasitasSosok: SharedValue<number>;
  kemajuan: SharedValue<number>;
  lambaiAktif: boolean;
}

/**
 * Gambar motor untuk orang yang jadi driver.
 *
 * Orangnya melambai sekali, lalu turun dari motor dan jalan kaki ke kiri.
 */
function GambarDriver({
  geser,
  arah,
  condong,
  tutup,
  orang,
  opasitasSosok,
  kemajuan,
  lambaiAktif,
}: GambarDriverProps): React.JSX.Element {
  const { lengan, tangan, badan } = useLambai(lambaiAktif, 1);

  return (
    <>
      <RiderArt
        geser={geser}
        arah={arah}
        condong={condong}
        lengan={lengan}
        tangan={tangan}
        badan={badan}
        tutup={tutup}
        orang={orang}
        lenganDiDepan
      />
      <View style={styles.sosok}>
        <PengendaraJalan
          kemajuan={kemajuan}
          jarak={JARAK_SOSOK}
          opasitas={opasitasSosok}
        />
      </View>
    </>
  );
}

interface GambarSosokProps {
  geser: SharedValue<number>;
  arah: SharedValue<number>;
  condong: SharedValue<number>;
  keadaan: SharedValue<KeadaanSosok>;
  adegan: AdeganDriver;
  lambaiAktif: boolean;
}

/**
 * Gambar motor untuk driver dengan adegan.
 *
 * Orangnya melambai kalau adegannya hore, lalu turun dari motor jadi sosok
 * yang digambar sendiri.
 */
function GambarSosok({
  geser,
  arah,
  condong,
  keadaan,
  adegan,
  lambaiAktif,
}: GambarSosokProps): React.JSX.Element {
  const { lengan, tangan, badan } = useLambai(lambaiAktif, 1);
  const tutup = useDerivedValue(() => keadaan.value.tutup);
  const orang = useDerivedValue(() => keadaan.value.orang);

  return (
    <>
      <RiderArt
        geser={geser}
        arah={arah}
        condong={condong}
        lengan={lengan}
        tangan={tangan}
        badan={badan}
        tutup={tutup}
        orang={orang}
        lenganDiDepan
      />
      <View style={styles.sosok}>
        <SosokDriver keadaan={keadaan} adegan={adegan} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  akar: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  lembar: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    overflow: 'hidden',
    paddingTop: space[6],
    paddingHorizontal: space[6],
    paddingBottom: space[4],
    gap: space[3],
  },
  barisMotor: {
    height: TINGGI_BARIS,
    marginHorizontal: -space[6],
  },
  garis: {
    position: 'absolute',
    left: 0,
    height: TEBAL_GARIS,
    borderRadius: TEBAL_GARIS / 2,
  },
  garisPenuh: {
    right: 0,
  },
  gambar: {
    position: 'absolute',
    left: MARGIN_GAMBAR,
    top: 0,
  },
  // Sosok yang jalan kaki diletakkan di atas gambar motor, di tempat yang sama.
  sosok: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  judul: {
    ...type.titleMd,
  },
  isi: {
    ...type.body,
  },
  tombol: {
    flexDirection: 'column',
    gap: space[2],
    marginTop: space[2],
  },
});
