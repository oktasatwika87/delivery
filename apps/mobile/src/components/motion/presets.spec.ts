/**
 * Tes pola gerak: jeda antarbaris dan pembangun yang dipakai tiap layar.
 */

import {
  collapseOut,
  deretTitik,
  enterFromAbove,
  enterFromBelow,
  exitDown,
  exitEasing,
  exitRight,
  exitUp,
  expandIn,
  fadeIn,
  fadeOut,
  KONFIGURASI_GERAK,
  keluarKeKanan,
  keluarKeKiri,
  masukDariKanan,
  masukDariKiri,
  motorEasing,
  naikDariBawah,
  pantulEasing,
  shift,
  shrinkOut,
  staggerDelay,
  standardEasing,
  tandaBenarMasuk,
  titikPanelTurun,
} from './presets';
import { motion } from '../../theme/tokens';
import {
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeOutLeft,
  FadeOutRight,
  SlideOutRight,
} from 'react-native-reanimated';
import * as reanimated from 'react-native-reanimated';
import type {
  EntryAnimationsValues,
  ExitAnimationsValues,
  StyleProps,
} from 'react-native-reanimated';

// Pembangun FadeInRight, FadeInLeft, FadeOutLeft, dan FadeOutRight belum ada
// di tiruan reanimated repo ini, dan berkas tiruan tidak boleh diubah. Jadi
// modul reanimated ditiru di spec ini dengan keempat pembangun itu.
jest.mock('react-native-reanimated', () => {
  const asli = jest.requireActual<typeof import('react-native-reanimated')>(
    'react-native-reanimated',
  );
  function buatRangkai(): Record<string, unknown> {
    const rangkai: Record<string, unknown> = {};
    ['delay', 'duration', 'easing'].forEach((nama) => {
      rangkai[nama] = () => rangkai;
    });
    return rangkai;
  }
  return {
    ...asli,
    FadeInRight: buatRangkai(),
    FadeInLeft: buatRangkai(),
    FadeOutLeft: buatRangkai(),
    FadeOutRight: buatRangkai(),
  };
});

/** Nilai masuk lengkap: semua kolom target dan ukuran jendela. */
function nilaiMasuk(): EntryAnimationsValues {
  return {
    targetOriginX: 0,
    targetOriginY: 0,
    targetWidth: 320,
    targetHeight: 60,
    targetBorderRadius: 14,
    targetGlobalOriginX: 0,
    targetGlobalOriginY: 0,
    windowWidth: 360,
    windowHeight: 720,
  };
}

/** Nilai keluar lengkap: semua kolom current dan ukuran jendela. */
function nilaiKeluar(): ExitAnimationsValues {
  return {
    currentOriginX: 0,
    currentOriginY: 0,
    currentWidth: 320,
    currentHeight: 80,
    currentBorderRadius: 14,
    currentGlobalOriginX: 0,
    currentGlobalOriginY: 0,
    windowWidth: 360,
    windowHeight: 720,
  };
}

/**
 * Sasaran translateY dari gaya yang sedang dijalankan.
 *
 * Daftar transform dibaca dari gaya hasil pembangun, jadi nilainya bisa
 * dibandingkan dengan nilai akhir yang diminta.
 */
function sasaranTranslateY(gaya: StyleProps): number | undefined {
  const transform = gaya.transform;
  if (typeof transform === 'string' || transform === undefined) return undefined;
  const pertama = transform[0];
  if (!pertama) return undefined;
  const nilai = pertama.translateY;
  return typeof nilai === 'number' ? nilai : undefined;
}

describe('pola gerak', () => {
  it('jeda baris pertama nol', () => {
    expect(staggerDelay(0)).toBe(0);
  });

  it('jeda baris kedua 50 milidetik', () => {
    expect(staggerDelay(1)).toBe(50);
  });

  it('jeda baris kedelapan 350 milidetik', () => {
    expect(staggerDelay(7)).toBe(350);
  });

  it('jeda baris kesembilan tetap 350 milidetik', () => {
    expect(staggerDelay(8)).toBe(350);
  });

  it('jeda baris kedua puluh tetap 350 milidetik', () => {
    expect(staggerDelay(20)).toBe(350);
  });

  it('semua pola gerak mengembalikan pembangun', () => {
    expect(enterFromBelow()).toBeDefined();
    expect(enterFromAbove()).toBeDefined();
    expect(exitUp()).toBeDefined();
    expect(fadeIn()).toBeDefined();
    expect(fadeOut()).toBeDefined();
    expect(shrinkOut()).toBeDefined();
    expect(shift()).toBeDefined();
    expect(exitRight()).toBeDefined();
    expect(masukDariKanan()).toBeDefined();
    expect(masukDariKiri()).toBeDefined();
    expect(keluarKeKiri()).toBeDefined();
    expect(keluarKeKanan()).toBeDefined();
  });

  it('keluar ke kanan memakai SlideOutRight', () => {
    expect(exitRight()).toBe(SlideOutRight);
  });

  it('keluar ke kanan memakai kurva cepat di awal', () => {
    const spy = jest.spyOn(SlideOutRight, 'easing');

    try {
      exitRight();

      expect(spy).toHaveBeenCalledWith(standardEasing);
      expect(standardEasing).not.toBe(exitEasing);
    } finally {
      spy.mockRestore();
    }
  });

  it('kurva motor meluncur beda dari kurva gerak lain', () => {
    expect(motorEasing).toBeDefined();
    expect(motorEasing).not.toBe(standardEasing);
    expect(motorEasing).not.toBe(exitEasing);
  });

  it('pola masuk dengan pudar bisa diberi jeda', () => {
    const spy = jest.spyOn(FadeIn, 'delay');

    try {
      fadeIn(120);
      expect(spy).toHaveBeenCalledWith(120);

      spy.mockClear();
      fadeIn();
      expect(spy).toHaveBeenCalledWith(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('banner masuk: tinggi dari nol ke tinggi akhir, isinya muncul belakangan', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const delay = jest.spyOn(reanimated, 'withDelay');

    try {
      const hasil = expandIn()(nilaiMasuk());

      expect(hasil.initialValues.height).toBe(0);
      expect(hasil.initialValues.opacity).toBe(0);
      expect(hasil.animations.height).toBe(60);
      expect(hasil.animations.opacity).toBe(1);
      expect(timing).toHaveBeenCalledWith(60, {
        duration: motion.duration.shift,
        easing: standardEasing,
      });
      expect(timing).toHaveBeenCalledWith(1, {
        duration: motion.duration.fadeIn,
        easing: standardEasing,
      });
      expect(delay).toHaveBeenCalledWith(motion.duration.fadeOut, expect.anything());
    } finally {
      timing.mockRestore();
      delay.mockRestore();
    }
  });

  it('banner keluar: tinggi menyusut ke nol, isinya cepat pudar', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const hasil = collapseOut()(nilaiKeluar());

      expect(hasil.initialValues.height).toBe(80);
      expect(hasil.initialValues.opacity).toBe(1);
      expect(hasil.animations.height).toBe(0);
      expect(hasil.animations.opacity).toBe(0);
      expect(timing).toHaveBeenCalledWith(0, {
        duration: motion.duration.shift,
        easing: standardEasing,
      });
      expect(timing).toHaveBeenCalledWith(0, {
        duration: motion.duration.fadeOut,
        easing: standardEasing,
      });
    } finally {
      timing.mockRestore();
    }
  });

  it('keluar turun: tampilan turun setinggi dirinya ditambah jarak lalu pudar', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const hasil = exitDown(8)(nilaiKeluar());

      expect(sasaranTranslateY(hasil.initialValues)).toBe(0);
      expect(hasil.initialValues.opacity).toBe(1);
      expect(sasaranTranslateY(hasil.animations)).toBe(88);
      expect(hasil.animations.opacity).toBe(0);
      expect(timing).toHaveBeenCalledWith(88, {
        duration: motion.duration.shift,
        easing: standardEasing,
      });
      expect(timing).toHaveBeenCalledWith(0, {
        duration: motion.duration.fadeOut,
        easing: standardEasing,
      });
    } finally {
      timing.mockRestore();
    }
  });

  it('tanda benar masuk: pudar masuk dan skala melompat dari kecil ke satu', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const hasil = tandaBenarMasuk()(nilaiMasuk());

      expect(hasil.initialValues.opacity).toBe(0);
      expect(hasil.initialValues.transform).toEqual([{ scale: 0.4 }]);
      expect(hasil.animations.opacity).toBe(1);
      expect(hasil.animations.transform).toEqual([{ scale: 1 }]);
      expect(timing).toHaveBeenCalledWith(1, {
        duration: motion.duration.fadeIn,
        easing: standardEasing,
      });
      expect(timing).toHaveBeenCalledWith(1, {
        duration: motion.duration.tandaBenar,
        easing: pantulEasing,
      });
    } finally {
      timing.mockRestore();
    }
  });

  it('kurva pantul melompat sekali lalu diam', () => {
    expect(pantulEasing).toBeDefined();
    expect(pantulEasing).not.toBe(standardEasing);
    expect(pantulEasing).not.toBe(exitEasing);
  });

  it('naik dari bawah: mulai setinggi dirinya lalu naik tanpa pudar', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const delay = jest.spyOn(reanimated, 'withDelay');

    try {
      const hasil = naikDariBawah(200)({ ...nilaiMasuk(), targetHeight: 76 });

      expect(sasaranTranslateY(hasil.initialValues)).toBe(76);
      expect(hasil.animations.opacity).toBeUndefined();
      expect(sasaranTranslateY(hasil.animations)).toBe(0);
      expect(delay).toHaveBeenCalledWith(200, expect.anything());
      expect(timing).toHaveBeenCalledWith(0, {
        duration: motion.duration.enter,
        easing: standardEasing,
        ...KONFIGURASI_GERAK,
      });
    } finally {
      timing.mockRestore();
      delay.mockRestore();
    }
  });

  it('naik dari bawah tanpa jeda mulai langsung', () => {
    const delay = jest.spyOn(reanimated, 'withDelay');

    try {
      naikDariBawah()({ ...nilaiMasuk(), targetHeight: 76 });

      expect(delay).toHaveBeenCalledWith(0, expect.anything());
    } finally {
      delay.mockRestore();
    }
  });
});

describe('gerak ganti form dan panel turun', () => {
  it('masuk dari kanan memakai FadeInRight', () => {
    expect(masukDariKanan()).toBe(FadeInRight);
  });

  it('masuk dari kanan memakai durasi enter, kurva standar, dan jeda', () => {
    const durasi = jest.spyOn(FadeInRight, 'duration');
    const kurva = jest.spyOn(FadeInRight, 'easing');
    const jeda = jest.spyOn(FadeInRight, 'delay');

    try {
      masukDariKanan(120);

      expect(durasi).toHaveBeenCalledWith(motion.duration.enter);
      expect(kurva).toHaveBeenCalledWith(standardEasing);
      expect(jeda).toHaveBeenCalledWith(120);

      jeda.mockClear();
      masukDariKanan();
      expect(jeda).toHaveBeenCalledWith(0);
    } finally {
      durasi.mockRestore();
      kurva.mockRestore();
      jeda.mockRestore();
    }
  });

  it('masuk dari kiri memakai FadeInLeft', () => {
    expect(masukDariKiri()).toBe(FadeInLeft);
  });

  it('masuk dari kiri memakai durasi enter, kurva standar, dan jeda', () => {
    const durasi = jest.spyOn(FadeInLeft, 'duration');
    const kurva = jest.spyOn(FadeInLeft, 'easing');
    const jeda = jest.spyOn(FadeInLeft, 'delay');

    try {
      masukDariKiri(80);

      expect(durasi).toHaveBeenCalledWith(motion.duration.enter);
      expect(kurva).toHaveBeenCalledWith(standardEasing);
      expect(jeda).toHaveBeenCalledWith(80);
    } finally {
      durasi.mockRestore();
      kurva.mockRestore();
      jeda.mockRestore();
    }
  });

  it('keluar ke kiri memakai FadeOutLeft', () => {
    expect(keluarKeKiri()).toBe(FadeOutLeft);
  });

  it('keluar ke kiri memakai durasi ganti form dan kurva keluar', () => {
    const durasi = jest.spyOn(FadeOutLeft, 'duration');
    const kurva = jest.spyOn(FadeOutLeft, 'easing');

    try {
      keluarKeKiri();

      expect(durasi).toHaveBeenCalledWith(motion.duration.gantiForm);
      expect(kurva).toHaveBeenCalledWith(exitEasing);
    } finally {
      durasi.mockRestore();
      kurva.mockRestore();
    }
  });

  it('keluar ke kanan memakai FadeOutRight', () => {
    expect(keluarKeKanan()).toBe(FadeOutRight);
  });

  it('keluar ke kanan memakai durasi ganti form dan kurva keluar', () => {
    const durasi = jest.spyOn(FadeOutRight, 'duration');
    const kurva = jest.spyOn(FadeOutRight, 'easing');

    try {
      keluarKeKanan();

      expect(durasi).toHaveBeenCalledWith(motion.duration.gantiForm);
      expect(kurva).toHaveBeenCalledWith(exitEasing);
    } finally {
      durasi.mockRestore();
      kurva.mockRestore();
    }
  });

  it('titik panel turun mulai di atas setinggi panel lalu turun dan kembali', () => {
    expect(titikPanelTurun(384)).toEqual([
      { persen: 0, nilai: -384 },
      { persen: 72, nilai: 6 },
      { persen: 100, nilai: 0 },
    ]);
  });

  it('titik panel turun untuk panel daftar memakai tingginya sendiri', () => {
    expect(titikPanelTurun(262)).toEqual([
      { persen: 0, nilai: -262 },
      { persen: 72, nilai: 6 },
      { persen: 100, nilai: 0 },
    ]);
  });
});

describe('deretan titik waktu', () => {
  /** Titik waktu yang dipakai di beberapa tes. */
  const TITIK = [
    { persen: 0, nilai: 0 },
    { persen: 40, nilai: 9 },
    { persen: 72, nilai: -3 },
    { persen: 100, nilai: 0 },
  ];

  it('tiap titik jadi satu timing dengan durasi menurut selisih persennya', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      deretTitik(TITIK, 380, standardEasing);

      const nilai = timing.mock.calls.map((panggil) => panggil[0]);
      expect(nilai).toEqual([0, 9, -3, 0]);

      const durasi = timing.mock.calls.map((panggil) => panggil[1]?.duration);
      expect(durasi[0]).toBeCloseTo(0);
      expect(durasi[1]).toBeCloseTo(152);
      expect(durasi[2]).toBeCloseTo(121.6);
      expect(durasi[3]).toBeCloseTo(106.4);
    } finally {
      timing.mockRestore();
    }
  });

  it('tiap titik memakai kurva yang diberikan', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      deretTitik(TITIK, 380, standardEasing);

      expect(timing).toHaveBeenCalledWith(
        9,
        expect.objectContaining({ easing: standardEasing }),
      );
    } finally {
      timing.mockRestore();
    }
  });

  it('konfigurasi yang diberikan disebar ke tiap titik', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      deretTitik(TITIK, 380, standardEasing, KONFIGURASI_GERAK);

      expect(timing.mock.calls.length).toBe(4);
      timing.mock.calls.forEach((panggil) => {
        expect(panggil[1]).toEqual(
          expect.objectContaining({ reduceMotion: KONFIGURASI_GERAK.reduceMotion }),
        );
      });
    } finally {
      timing.mockRestore();
    }
  });
});
