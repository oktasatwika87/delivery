/**
 * Pola gerak yang dipakai layar.
 *
 * Setiap fungsi membuat pembangun baru, jadi pemanggil yang butuh jeda
 * atau durasi berbeda tidak saling menimpa.
 */

import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  FadeOut,
  FadeOutLeft,
  FadeOutRight,
  FadeOutUp,
  LinearTransition,
  ReduceMotion,
  SlideOutRight,
  withDelay,
  withSequence,
  withTiming,
  ZoomOut,
} from 'react-native-reanimated';
import type {
  EntryAnimationsValues,
  ExitAnimationsValues,
  LayoutAnimation,
  WithTimingConfig,
} from 'react-native-reanimated';

import { motion } from '../../theme/tokens';

export const standardEasing = Easing.bezier(...motion.curve.standard);
export const exitEasing = Easing.bezier(...motion.curve.exit);
/** Kurva motor meluncur: pelan di awal, lalu lancar ke titik berikutnya. */
export const motorEasing = Easing.bezier(...motion.curve.motor);
/** Kurva pantul: sedikit lewat target, lalu diam. */
export const pantulEasing = Easing.bezier(...motion.curve.pantul);
/** Kurva bolak balik: pelan di awal dan di akhir, cepat di tengah. */
export const bolakBalikEasing = Easing.bezier(...motion.curve.bolakBalik);
/** Kurva ayunan: helm jatuh ke satu sisi lalu pelan kembali ke tengah. */
export const ayunEasing = Easing.bezier(...motion.curve.ayun);

/**
 * Konfigurasi gerak yang dipakai semua animasi.
 *
 * Reduce motion diserahkan ke reanimated, jadi kalau perangkat meminta
 * mengurangi gerakan, geraknya langsung selesai tanpa jalan.
 */
export const KONFIGURASI_GERAK = { reduceMotion: ReduceMotion.System } as const;

/**
 * Titik waktu satu gerakan.
 *
 * Persen menandai LETAK titik itu dalam satu siklus, dan nilai menandai
 * besaran gerakannya di titik itu.
 */
export interface TitikWaktu {
  /** Letak titik dalam siklus, dalam persen. */
  persen: number;
  /** Besaran gerakan di titik ini. */
  nilai: number;
}

/**
 * Deretan gerak dari titik waktu yang diberikan.
 *
 * Setiap titik jadi satu bagian yang durasinya menurut selisih persennya ke
 * titik sebelumnya. Titik pertama jadi lompatan seketika, karena durasinya
 * nol, jadi geraknya langsung mulai dari nilai titik itu.
 *
 * Kurvanya sama untuk semua bagian, dan konfigurasi opsionalnya disebar ke
 * tiap bagian.
 */
export function deretTitik(
  titik: readonly TitikWaktu[],
  durasi: number,
  kurva: NonNullable<WithTimingConfig['easing']>,
  konfigurasi?: WithTimingConfig,
): number {
  const bagian = titik.map((sekarang, index) => {
    const sebelumnya = index === 0 ? 0 : titik[index - 1].persen;
    return withTiming(sekarang.nilai, {
      duration: ((sekarang.persen - sebelumnya) * durasi) / 100,
      easing: kurva,
      ...konfigurasi,
    });
  });
  return withSequence(...bagian);
}

/**
 * Titik waktu angguk ikon motor di rute.
 *
 * Angsudutnya dalam derajat, jadi ikon motor miring ke depan lalu kembali
 * tegak.
 */
export const ANGGUK_IKON: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 40, nilai: 9 },
  { persen: 72, nilai: -3 },
  { persen: 100, nilai: 0 },
];

/**
 * Titik waktu angguk gambar pengendara.
 *
 * Sudutnya dalam derajat, dan positif berarti condong ke depan.
 */
export const ANGGUK_RIDER: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 40, nilai: 4 },
  { persen: 72, nilai: -1.5 },
  { persen: 100, nilai: 0 },
];

/**
 * Titik waktu goyang ke atas.
 *
 * Nilainya dalam dp, dan negatif berarti naik.
 */
export const GOYANG_NAIK: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 25, nilai: -1.5 },
  { persen: 50, nilai: 0 },
  { persen: 75, nilai: -1 },
  { persen: 100, nilai: 0 },
];

/**
 * Titik waktu goyang miring.
 *
 * Sudutnya dalam derajat.
 */
export const GOYANG_SUDUT: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 25, nilai: -2 },
  { persen: 50, nilai: 0 },
  { persen: 75, nilai: 1.5 },
  { persen: 100, nilai: 0 },
];

/**
 * Titik waktu skala stempel lunas.
 *
 * Skalanya sedikit lewat satu lalu kembali, jadi stempel terasa ditekan ke
 * kertas dan lalu diam.
 */
export const TITIK_STEMPEL_SKALA: TitikWaktu[] = [
  { persen: 0, nilai: 1.8 },
  { persen: 60, nilai: 0.94 },
  { persen: 80, nilai: 1.03 },
  { persen: 100, nilai: 1 },
];

/**
 * Sudut stempel saat diam, dalam derajat.
 *
 * Stempel miring lalu diam di miring itu. Nilai ini juga dipakai untuk
 * menghitung ruang yang dibutuhkan stempel miring.
 */
export const SUDUT_DIAM_STEMPEL = -10;

/**
 * Titik waktu sudut stempel lunas.
 *
 * Sudutnya dalam derajat, jadi stempel miring lalu diam di miring itu.
 */
export const TITIK_STEMPEL_SUDUT: TitikWaktu[] = [
  { persen: 0, nilai: -18 },
  { persen: 60, nilai: -9 },
  { persen: 80, nilai: SUDUT_DIAM_STEMPEL },
  { persen: 100, nilai: SUDUT_DIAM_STEMPEL },
];

/**
 * Titik waktu opasitas stempel lunas.
 *
 * Stempel mulai transparan lalu jadi penuh, jadi kelihatan menempel di
 * kertas.
 */
export const TITIK_STEMPEL_OPASITAS: TitikWaktu[] = [
  { persen: 0, nilai: 0 },
  { persen: 60, nilai: 1 },
  { persen: 100, nilai: 1 },
];

/**
 * Titik waktu dentum kertas.
 *
 * Jaraknya dalam dp, dan positif berarti turun. Kertas terdorong saat
 * stempel menyentuh kertas, lalu kembali ke tempatnya.
 */
export function titikDentum(jarak: number): TitikWaktu[] {
  return [
    { persen: 0, nilai: 0 },
    { persen: 40, nilai: jarak },
    { persen: 100, nilai: 0 },
  ];
}

/**
 * Titik waktu panel yang turun dari atas.
 *
 * Nilainya geser tegak dalam dp, dan positif berarti turun. Panel mulai di
 * atas setinggi dirinya, turun lewat enam dp, lalu kembali ke tempatnya.
 */
export function titikPanelTurun(tinggi: number): TitikWaktu[] {
  return [
    { persen: 0, nilai: -tinggi },
    { persen: 72, nilai: 6 },
    { persen: 100, nilai: 0 },
  ];
}

/** Masuk dari bawah: opacity naik sambil naik 25 dp ke posisi akhir. */
export function enterFromBelow(delay = 0) {
  return FadeInDown.duration(motion.duration.enter)
    .easing(standardEasing)
    .delay(delay);
}

/** Masuk dari atas: opacity naik sambil turun 25 dp ke posisi akhir. */
export function enterFromAbove(delay = 0) {
  return FadeInUp.duration(motion.duration.enter)
    .easing(standardEasing)
    .delay(delay);
}

/**
 * Masuk dari kanan: pudar masuk sambil geser dari kanan ke kiri.
 *
 * Dipakai untuk form yang berganti, jadi form yang baru masuk dari sisi
 * yang berlawanan dengan form lama yang keluar.
 */
export function masukDariKanan(jeda = 0) {
  return FadeInRight.duration(motion.duration.enter)
    .easing(standardEasing)
    .delay(jeda);
}

/** Masuk dari kiri: pudar masuk sambil geser dari kiri ke kanan. */
export function masukDariKiri(jeda = 0) {
  return FadeInLeft.duration(motion.duration.enter)
    .easing(standardEasing)
    .delay(jeda);
}

/**
 * Keluar ke kiri: pudar keluar sambil geser ke kiri.
 *
 * Durasinya lebih pendek dari gerak masuk, jadi form yang berganti tidak
 * terlalu lama tertahan di layar.
 */
export function keluarKeKiri() {
  return FadeOutLeft.duration(motion.duration.gantiForm).easing(exitEasing);
}

/** Keluar ke kanan: pudar keluar sambil geser ke kanan. */
export function keluarKeKanan() {
  return FadeOutRight.duration(motion.duration.gantiForm).easing(exitEasing);
}

/** Keluar ke atas: opacity turun sambil naik 25 dp. */
export function exitUp() {
  return FadeOutUp.duration(motion.duration.exit).easing(exitEasing);
}

/** Masuk dengan opacity saja. Jedanya dipakai untuk menunda masuknya isi. */
export function fadeIn(delay = 0) {
  return FadeIn.duration(motion.duration.fadeIn)
    .easing(standardEasing)
    .delay(delay);
}

/** Keluar dengan opacity saja. */
export function fadeOut() {
  return FadeOut.duration(motion.duration.fadeOut).easing(exitEasing);
}

/**
 * Masuk sambil membesar: pudar masuk dan skala naik ke satu.
 *
 * Dipakai untuk tombol yang muncul saat isi baris berubah, jadi tombolnya
 * tumbuh bareng dengan isi baris itu.
 */
export function masukSkala(
  dari = 0.9,
): (values: EntryAnimationsValues) => LayoutAnimation {
  return () => {
    'worklet';
    return {
      initialValues: {
        opacity: 0,
        transform: [{ scale: dari }],
      },
      animations: {
        opacity: withTiming(1, {
          duration: motion.duration.fadeIn,
          easing: standardEasing,
        }),
        transform: [
          {
            scale: withTiming(1, {
              duration: motion.duration.fadeIn,
              easing: standardEasing,
            }),
          },
        ],
      },
    };
  };
}

/**
 * Masuk tanda benar: pudar masuk dan skala melompat dari kecil ke satu.
 *
 * Skalanya melompat sedikit lewat satu, lalu diam, jadi tandanya kelihatan
 * hidup tapi tidak berlebihan.
 */
export function tandaBenarMasuk(
  dari = 0.4,
): (values: EntryAnimationsValues) => LayoutAnimation {
  return () => {
    'worklet';
    return {
      initialValues: {
        opacity: 0,
        transform: [{ scale: dari }],
      },
      animations: {
        opacity: withTiming(1, {
          duration: motion.duration.fadeIn,
          easing: standardEasing,
        }),
        transform: [
          {
            scale: withTiming(1, {
              duration: motion.duration.tandaBenar,
              easing: pantulEasing,
            }),
          },
        ],
      },
    };
  };
}

/**
 * Keluar sambil mengecil.
 */
export function shrinkOut() {
  return ZoomOut.duration(motion.duration.exit).easing(exitEasing);
}

/** Geser posisi saat tata letak berubah. */
export function shift() {
  return LinearTransition.duration(motion.duration.shift).easing(standardEasing);
}

/**
 * Gerak tinggi: tinggi wadah ikut bergerak saat isinya berubah.
 *
 * Dipakai untuk wadah yang isinya bisa berubah tinggi, misalnya wadah judul
 * kepala dan isi lembar. Isi yang ada di bawahnya ikut bergeser dengan gerak
 * yang sama, jadi tidak melompat.
 */
export function geserTinggi() {
  return LinearTransition.duration(motion.duration.exit).easing(standardEasing);
}

/**
 * Keluar ke kanan: kartu hilang ke arah kanan.
 *
 * Kurvanya cepat di awal: kartu langsung menjauh, jadi tidak tertimpa baris
 * di bawahnya yang naik ke ruang yang ditinggalkan.
 */
export function exitRight() {
  return SlideOutRight.duration(motion.duration.exit).easing(standardEasing);
}

/**
 * Banner masuk: tinggi dibuka dari nol, isinya muncul belakangan.
 *
 * Tingginya bergerak dengan durasi dan kurva yang sama dengan geser, jadi isi
 * di bawahnya yang ikut bergeser tidak pernah tertimpa. Isi yang keluar
 * cepat pudar supaya potongannya tidak terlihat, dan isi yang masuk baru
 * terlihat sesudah sebagian besar tingginya terbuka.
 *
 * Pemakai wajib memberi overflow hidden.
 */
export function expandIn(): (values: EntryAnimationsValues) => LayoutAnimation {
  return (values) => {
    'worklet';
    return {
      initialValues: {
        height: 0,
        opacity: 0,
      },
      animations: {
        height: withTiming(values.targetHeight, {
          duration: motion.duration.shift,
          easing: standardEasing,
        }),
        opacity: withDelay(
          motion.duration.fadeOut,
          withTiming(1, {
            duration: motion.duration.fadeIn,
            easing: standardEasing,
          }),
        ),
      },
    };
  };
}

/**
 * Banner keluar: tingginya menyusut ke nol.
 *
 * Tingginya bergerak dengan durasi dan kurva yang sama dengan geser, jadi isi
 * di bawahnya yang ikut bergeser tidak pernah tertimpa. Banner tidak bergeser
 * ke atas atau ke bawah supaya tidak menyapu saudaranya di atasnya, dan isi
 * yang keluar cepat pudar supaya potongannya tidak terlihat.
 *
 * Pemakai wajib memberi overflow hidden.
 */
export function collapseOut(): (values: ExitAnimationsValues) => LayoutAnimation {
  return (values) => {
    'worklet';
    return {
      initialValues: {
        height: values.currentHeight,
        opacity: 1,
      },
      animations: {
        height: withTiming(0, {
          duration: motion.duration.shift,
          easing: standardEasing,
        }),
        opacity: withTiming(0, {
          duration: motion.duration.fadeOut,
          easing: standardEasing,
        }),
      },
    };
  };
}

/**
 * Keluar sambil turun: isi yang keluar turun setinggi dirinya ditambah jarak.
 *
 * Tampilan yang keluar diam di tempatnya terhadap wadah, dan di Android ia
 * digambar di atas saudaranya. Kalau wadahnya tumbuh ke atas bersamaan,
 * saudara di atasnya yang turun bisa berpapasan dengannya. Turun sejauh
 * tingginya ditambah jarak, dengan durasi dan kurva yang sama dengan geser,
 * tampilan itu selalu menjauh ke bawah.
 *
 * Tingginya tidak diubah, jadi pemakai tidak perlu overflow hidden.
 */
export function exitDown(jarak: number): (values: ExitAnimationsValues) => LayoutAnimation {
  return (values) => {
    'worklet';
    return {
      initialValues: {
        opacity: 1,
        transform: [{ translateY: 0 }],
      },
      animations: {
        transform: [
          {
            translateY: withTiming(values.currentHeight + jarak, {
              duration: motion.duration.shift,
              easing: standardEasing,
            }),
          },
        ],
        opacity: withTiming(0, {
          duration: motion.duration.fadeOut,
          easing: standardEasing,
        }),
      },
    };
  };
}

/**
 * Masuk dari bawah setinggi dirinya sendiri.
 *
 * Isi yang baru dipasang mulai dari bawah setinggi dirinya lalu naik ke
 * tempatnya, tanpa pudar. Dipakai untuk bilah bawah yang muncul belakangan,
 * supaya bilah itu kelihatan naik, bukan tiba-tiba muncul di tempat.
 *
 * Jedanya dipakai untuk menunda naik supaya bilah bisa muncul dulu sebelum
 * mulai bergerak.
 */
export function naikDariBawah(
  jeda = 0,
): (values: EntryAnimationsValues) => LayoutAnimation {
  return (values) => {
    'worklet';
    return {
      initialValues: {
        transform: [{ translateY: values.targetHeight }],
      },
      animations: {
        transform: [
          {
            translateY: withDelay(
              jeda,
              withTiming(0, {
                duration: motion.duration.enter,
                easing: standardEasing,
                ...KONFIGURASI_GERAK,
              }),
            ),
          },
        ],
      },
    };
  };
}

/**
 * Jeda antarbaris saat masuknya daftar.
 *
 * Jeda berhenti bertambah di batas maxDelay, jadi baris paling bawah tidak
 * menunggu terlalu lama.
 */
export function staggerDelay(index: number): number {
  return Math.min(index * motion.stagger.enter, motion.stagger.maxDelay);
}
