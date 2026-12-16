/**
 * Tes layar Masuk dan Daftar.
 *
 * Yang diuji: letak adegan, merek, dan lembar, gerak masuk langsung,
 * perpindahan mode, banner sesi, lambai, dan alur berhasil masuk
 * dan berhasil daftar.
 */

import React from 'react';
import { Keyboard, ScrollView, StatusBar, StyleSheet } from 'react-native';
import {
  act,
  fireEvent,
  render,
  type RenderResult,
} from '@testing-library/react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as reanimated from 'react-native-reanimated';
import { LinearGradient } from 'react-native-svg';

import { exitEasing, standardEasing } from '../components/motion/presets';
import * as presets from '../components/motion/presets';
import { hapticLewat, hapticRem } from '../haptics';
import { LayarMasuk } from './LayarMasuk';
import type { FormMasukProps } from './FormMasuk';
import type { FormDaftarProps } from './FormDaftar';
import {
  MASUK_LANGSUNG,
  PEMBUKA,
  TITIK_GUNCANG_X,
  TITIK_GUNCANG_Y,
  kurvaRedup,
} from './jadwalAdegan';

/** Bentuk gaya yang dibaca di tes. */
interface Gaya {
  top?: number;
  left?: number;
  right?: number;
  width?: number;
  height?: number;
  position?: string;
  marginTop?: number;
  paddingTop?: number;
  borderTopLeftRadius?: number;
  borderTopRightRadius?: number;
  borderTopWidth?: number;
  borderTopColor?: string;
  backgroundColor?: string;
  opacity?: number;
  transform?: { translateY?: number }[];
}

/** Keadaan mode yang dibaca dari komponen yang ditiru. */
interface KeadaanUji {
  mode: string;
  nilai: { value: number };
  diam: boolean;
}

/** Props DuniaGerbang yang dibaca di tes. */
interface PropsDunia {
  lebar: number;
  mode: KeadaanUji;
}

/** Props JalanPanel yang dibaca di tes. */
interface PropsJalan {
  lebar: number;
  kiriMotor: number;
  rodaDepanX: number;
  bawah?: number;
}

/** Props MotorSinematik yang dibaca di tes. */
interface PropsMotor {
  kiri: number;
}

/** Props MerekPanel yang dibaca di tes. */
interface PropsMerek {
  lebar: number;
  atas: number;
}

/** Props AdeganJauh yang dibaca di tes. */
interface PropsJauh {
  lebar: number;
  tinggi: number;
  ufuk: number;
  mulai: boolean;
}

/** Hasil hook dunia yang ditiru. */
interface HasilDunia {
  nilai: Record<string, unknown>;
  bangun: jest.Mock;
}

/** Hasil hook jalan yang ditiru. */
interface HasilJalan {
  nilai: Record<string, unknown>;
  bangun: jest.Mock;
  melesat: jest.Mock;
  kejut: jest.Mock;
}

/** Hasil hook motor yang ditiru. */
interface HasilMotor {
  nilai: { geser: { value: number }; rem: { value: number } };
  datang: jest.Mock;
  taruh: jest.Mock;
  pergi: jest.Mock;
  melesat: jest.Mock;
  nyalakan: jest.Mock;
}

/** Hasil hook merek yang ditiru. */
interface HasilMerek {
  nilai: Record<string, unknown>;
  muncul: jest.Mock;
  kilau: jest.Mock;
  aturKalimat: jest.Mock;
  sembunyikan: jest.Mock;
  hantam: jest.Mock;
}

/** Bentuk simpul pohon uji. */
interface Simpul {
  type: string;
  props: Record<string, unknown>;
  children?: unknown[] | null;
}

// Props terakhir yang diterima tiap komponen yang ditiru.
var mockPropsMasuk: FormMasukProps | null = null;
var mockPropsDaftar: FormDaftarProps | null = null;
var mockPropsDunia: PropsDunia | null = null;
var mockPropsJalan: PropsJalan | null = null;
var mockPropsMotor: PropsMotor | null = null;
var mockPropsMerek: PropsMerek | null = null;
var mockPropsJauh: PropsJauh | null = null;

// Argumen terakhir yang diterima tiap hook yang ditiru.
var mockArgsDunia: { tampil: boolean; gerakBerulang: boolean } | null = null;
var mockArgsJalan: boolean | null = null;
var mockArgsMotor: number | null = null;
var mockArgsMerek: boolean | null = null;
var mockPanggilanMotor = 0;
/** True kalau lambai lagi boleh jalan. */
var mockAktifLambai = false;

// Hasil hook yang ditiru, dibuat ulang tiap tes.
var mockDunia: HasilDunia;
var mockJalan: HasilJalan;
var mockMotor: HasilMotor;
var mockMerek: HasilMerek;
/** Nilai bersama lambai yang ditiru. */
var mockNilaiLambai = {
  lengan: { value: 0 },
  tangan: { value: 0 },
  badan: { value: 0 },
};

/** Apakah aplikasi dianggap sedang di depan. */
var mockAppAktif = true;

jest.mock('./FormMasuk', () => {
  const ReactMod = require('react');
  return {
    FormMasuk: (props: FormMasukProps) => {
      mockPropsMasuk = props;
      return ReactMod.createElement('View', { testID: 'form-masuk' });
    },
  };
});

jest.mock('./FormDaftar', () => {
  const ReactMod = require('react');
  return {
    FormDaftar: (props: FormDaftarProps) => {
      mockPropsDaftar = props;
      return ReactMod.createElement('View', { testID: 'form-daftar' });
    },
  };
});

jest.mock('./DuniaGerbang', () => {
  const ReactMod = require('react');
  return {
    useDuniaGerbang: (args: { tampil: boolean; gerakBerulang: boolean }) => {
      mockArgsDunia = args;
      return mockDunia;
    },
    DuniaGerbang: (props: PropsDunia) => {
      mockPropsDunia = props;
      return ReactMod.createElement('View', { testID: 'dunia-gerbang' });
    },
  };
});

jest.mock('./JalanPanel', () => ({
  useJalanPanel: (tampil: boolean) => {
    mockArgsJalan = tampil;
    return mockJalan;
  },
  JalanPanel: (props: PropsJalan) => {
    mockPropsJalan = props;
    return null;
  },
}));

jest.mock('./AdeganJauh', () => {
  const ReactMod = require('react');
  return {
    AdeganJauh: (props: PropsJauh) => {
      mockPropsJauh = props;
      return ReactMod.createElement('View', { testID: 'adegan-pembuka' });
    },
  };
});

jest.mock('../haptics', () => ({
  hapticLewat: jest.fn(),
  hapticRem: jest.fn(),
}));

jest.mock('./MotorSinematik', () => ({
  useMotorSinematik: (geserAwal: number) => {
    mockArgsMotor = geserAwal;
    mockPanggilanMotor += 1;
    return mockMotor;
  },
  MotorSinematik: (props: PropsMotor) => {
    mockPropsMotor = props;
    return null;
  },
}));

jest.mock('./MerekPanel', () => ({
  useMerekPanel: (tampil: boolean) => {
    mockArgsMerek = tampil;
    return mockMerek;
  },
  MerekPanel: (props: PropsMerek) => {
    mockPropsMerek = props;
    return null;
  },
}));

jest.mock('../components/motion/useLambai', () => ({
  useLambai: (aktif: boolean) => {
    mockAktifLambai = aktif;
    return mockNilaiLambai;
  },
}));

jest.mock('../customer/useAppAktif', () => ({
  useAppAktif: () => mockAppAktif,
}));

/** Inset area aman untuk tes. */
const mockInsets = jest.mocked(useSafeAreaInsets);

/** Kirim ukuran layar ke layar yang sedang diuji. */
function kirimLayout(
  pohon: RenderResult,
  lebar: number,
  tinggi: number,
): void {
  fireEvent(pohon.getByTestId('layar-masuk'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: lebar, height: tinggi } },
  });
}

/** Memajukan waktu palsu sampai dua frame selesai, lalu geraknya mulai. */
function mulaiPembuka(): void {
  act(() => {
    jest.advanceTimersByTime(1);
    jest.advanceTimersByTime(1);
  });
}

/** Membaca gaya satu bagian yang sedang dirender. */
function gaya(pohon: RenderResult, testID: string): Gaya {
  const gayaMentah = StyleSheet.flatten(
    pohon.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );
  if (typeof gayaMentah !== 'object' || gayaMentah === null) {
    return {};
  }
  return gayaMentah;
}

/** Menentukan apakah satu anak pohon uji adalah simpul. */
function adalahSimpul(anak: unknown): anak is Simpul {
  return (
    anak !== null &&
    typeof anak === 'object' &&
    'type' in anak &&
    'props' in anak
  );
}

/** Anak langsung akar pohon uji, dari depan ke belakang. */
function anakLayar(pohon: RenderResult): Simpul[] {
  const akar = pohon.toJSON();
  if (akar === null || Array.isArray(akar)) {
    return [];
  }
  const isi: unknown[] = akar.children ?? [];
  return isi.filter(adalahSimpul);
}

/** Layar Masuk yang sedang diuji. */
function renderLayar(
  onLoginSuccess: () => void = jest.fn(),
  onRegisterSuccess: () => void = jest.fn(),
  logoutReason?: 'auth-expired' | 'manual',
  denganPembuka?: boolean,
  onPembukaSelesai?: () => void,
): RenderResult {
  return render(
    <LayarMasuk
      onLoginSuccess={onLoginSuccess}
      onRegisterSuccess={onRegisterSuccess}
      logoutReason={logoutReason}
      denganPembuka={denganPembuka}
      onPembukaSelesai={onPembukaSelesai}
    />,
  );
}

/** Render ulang layar dengan props yang sama. */
function ulangLayar(
  pohon: RenderResult,
  onLoginSuccess: () => void,
  onRegisterSuccess: () => void,
  denganPembuka?: boolean,
  onPembukaSelesai?: () => void,
): void {
  pohon.rerender(
    <LayarMasuk
      onLoginSuccess={onLoginSuccess}
      onRegisterSuccess={onRegisterSuccess}
      denganPembuka={denganPembuka}
      onPembukaSelesai={onPembukaSelesai}
    />,
  );
}

describe('LayarMasuk', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPropsMasuk = null;
    mockPropsDaftar = null;
    mockPropsDunia = null;
    mockPropsJalan = null;
    mockPropsMotor = null;
    mockPropsMerek = null;
    mockPropsJauh = null;
    mockArgsDunia = null;
    mockArgsJalan = null;
    mockArgsMotor = null;
    mockArgsMerek = null;
    mockPanggilanMotor = 0;
    mockAktifLambai = false;
    mockDunia = { nilai: {}, bangun: jest.fn() };
    mockJalan = { nilai: {}, bangun: jest.fn(), melesat: jest.fn(), kejut: jest.fn() };
    mockMotor = {
      nilai: { geser: { value: 0 }, rem: { value: 0 } },
      datang: jest.fn(),
      taruh: jest.fn(),
      pergi: jest.fn(),
      melesat: jest.fn(),
      nyalakan: jest.fn(),
    };
    mockMerek = {
      nilai: {},
      muncul: jest.fn(),
      kilau: jest.fn(),
      aturKalimat: jest.fn(),
      sembunyikan: jest.fn(),
      hantam: jest.fn(),
    };
    mockNilaiLambai = {
      lengan: { value: 0 },
      tangan: { value: 0 },
      badan: { value: 0 },
    };
    mockAppAktif = true;
    mockInsets.mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('sebelum ukuran layar diketahui: status bar tembus, isi belum', () => {
    const pohon = renderLayar();

    const bar = pohon.UNSAFE_getByType(StatusBar);
    expect(bar.props.barStyle).toBe('light-content');
    expect(bar.props.backgroundColor).toBe('transparent');
    expect(bar.props.translucent).toBe(true);
    expect(pohon.queryByTestId('gulir-masuk')).toBeNull();
    expect(mockPanggilanMotor).toBe(0);
  });

  it('360 x 800 tanpa inset: adegan, merek, dan lembar di tempatnya', () => {
    const pohon = renderLayar();

    kirimLayout(pohon, 360, 800);

    const gayaPanggung = gaya(pohon, 'panggung-adegan');
    expect(gayaPanggung.top).toBe(0);
    expect(gayaPanggung.width).toBe(360);
    expect(gayaPanggung.height).toBe(440);

    expect(mockPropsMerek?.lebar).toBe(360);
    expect(mockPropsMerek?.atas).toBe(0);
    expect(mockPropsDunia?.lebar).toBe(360);
    expect(mockPropsJalan?.kiriMotor).toBe(105);
    expect(mockPropsJalan?.rodaDepanX).toBe(221.25);
    expect(mockPropsMotor?.kiri).toBe(105);
    expect(mockArgsMotor).toBe(-480);

    expect(gaya(pohon, 'ruang-adegan').height).toBe(340);

    const gayaMuka = gaya(pohon, 'muka-lembar');
    expect(gayaMuka.marginTop).toBe(44);
    expect(gayaMuka.borderTopLeftRadius).toBe(28);
    expect(gayaMuka.borderTopRightRadius).toBe(28);
    expect(gayaMuka.borderTopWidth).toBe(1);
    expect(gayaMuka.borderTopColor).toBe('#F2F3F71C');
    expect(gayaMuka.backgroundColor).toBe('#121319');
    expect(gayaMuka.paddingTop).toBe(8);

    const gayaBayangan = gaya(pohon, 'bayangan-lembar');
    expect(gayaBayangan.top).toBe(0);
    expect(gayaBayangan.height).toBe(72);
    expect(gayaBayangan.width).toBe(360);

    const gradien = pohon.UNSAFE_getByType(LinearGradient);
    expect(gradien.props.id).toBe('bayangan-lembar');
    const stops = gradien.props.children;
    expect(stops).toHaveLength(3);
    expect(stops[0].props.offset).toBe(0);
    expect(stops[0].props.stopOpacity).toBe(0);
    expect(stops[1].props.offset).toBeCloseTo(44 / 72);
    expect(stops[1].props.stopOpacity).toBe(0.5);
    expect(stops[2].props.offset).toBe(1);
    expect(stops[2].props.stopOpacity).toBe(0.5);

    expect(gaya(pohon, 'wadah-form').height).toBe(406);
    expect(mockPropsMasuk?.arahMasuk).toBe('bawah');
    expect(mockPropsMasuk?.insetBawah).toBe(0);

    const gulir = pohon.getByTestId('gulir-masuk');
    expect(gulir.props.keyboardShouldPersistTaps).toBe('handled');
    expect(gulir.props.automaticallyAdjustKeyboardInsets).toBe(true);
    expect(gulir.props.contentInsetAdjustmentBehavior).toBe('never');
  });

  it('inset atas 59 dan bawah 34 di 360 x 852', () => {
    mockInsets.mockReturnValue({ top: 59, bottom: 34, left: 0, right: 0 });

    const pohon = renderLayar();

    kirimLayout(pohon, 360, 852);

    expect(gaya(pohon, 'panggung-adegan').top).toBe(20);
    expect(mockPropsMerek?.atas).toBe(39.5);
    expect(gaya(pohon, 'ruang-adegan').height).toBe(360);
    expect(gaya(pohon, 'penutup-status-bar').height).toBe(59);
    expect(gaya(pohon, 'wadah-form').height).toBe(440);
    expect(mockPropsMasuk?.insetBawah).toBe(34);
  });

  it('jalan diteruskan sampai bawah layar', () => {
    const pohon = renderLayar();

    kirimLayout(pohon, 360, 800);

    expect(mockPropsJalan?.bawah).toBe(360);

    pohon.unmount();

    mockInsets.mockReturnValue({ top: 59, bottom: 34, left: 0, right: 0 });

    const pohonTinggi = renderLayar();

    kirimLayout(pohonTinggi, 360, 852);

    expect(mockPropsJalan?.bawah).toBe(392);
  });

  it('ukuran yang lebih tinggi dipakai, yang lebih pendek diabaikan', () => {
    const pohon = renderLayar();

    kirimLayout(pohon, 360, 776);

    expect(gaya(pohon, 'panggung-adegan').top).toBe(-22);
    expect(gaya(pohon, 'ruang-adegan').height).toBe(318);

    kirimLayout(pohon, 360, 800);

    expect(gaya(pohon, 'panggung-adegan').top).toBe(0);
    expect(gaya(pohon, 'ruang-adegan').height).toBe(340);

    kirimLayout(pohon, 360, 500);

    expect(gaya(pohon, 'panggung-adegan').top).toBe(0);
    expect(gaya(pohon, 'ruang-adegan').height).toBe(340);
    expect(mockDunia.bangun).toHaveBeenCalledTimes(1);
  });

  it('masuk langsung: semua lapisan dibangun dengan jadwalnya', () => {
    const spyWithDelay = jest.spyOn(reanimated, 'withDelay');
    const onLoginSuccess = jest.fn();
    const onRegisterSuccess = jest.fn();

    const pohon = renderLayar(onLoginSuccess, onRegisterSuccess);

    kirimLayout(pohon, 360, 800);

    expect(mockArgsDunia).toEqual({ tampil: false, gerakBerulang: true });
    expect(mockArgsJalan).toBe(false);
    expect(mockArgsMerek).toBe(false);
    expect(mockDunia.bangun).toHaveBeenCalledWith(MASUK_LANGSUNG);
    expect(mockJalan.bangun).toHaveBeenCalledWith(MASUK_LANGSUNG);
    expect(mockMotor.datang).toHaveBeenCalledWith(150, -480);
    expect(mockMerek.muncul).toHaveBeenCalledWith(MASUK_LANGSUNG);
    expect(spyWithDelay).toHaveBeenCalledWith(60, expect.anything());

    expect(gaya(pohon, 'lembar').transform).toEqual([{ translateY: 440 }]);
    expect(gaya(pohon, 'penutup-status-bar').opacity).toBe(0);

    ulangLayar(pohon, onLoginSuccess, onRegisterSuccess);

    expect(gaya(pohon, 'lembar').transform).toEqual([{ translateY: 0 }]);
    expect(gaya(pohon, 'penutup-status-bar').opacity).toBe(1);
  });

  it('ke Daftar: gulir ke atas, form Daftar, dan adegan bergerak ke tempat Daftar', () => {
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const spyTiming = jest.spyOn(reanimated, 'withTiming');

    const pohon = renderLayar();

    kirimLayout(pohon, 360, 800);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });

    expect(Keyboard.dismiss).toHaveBeenCalled();
    expect(spyGulir).toHaveBeenCalledWith({ y: 0, animated: true });
    expect(pohon.queryByTestId('form-masuk')).toBeNull();
    expect(pohon.getByTestId('form-daftar')).toBeTruthy();
    expect(mockPropsDaftar?.arahMasuk).toBe('kanan');
    expect(pohon.getByTestId('wadah-form-daftar').props.exiting).toBe(
      reanimated.FadeOutRight,
    );
    expect(mockMotor.pergi).toHaveBeenCalledWith(287);
    expect(mockMotor.taruh).not.toHaveBeenCalled();
    expect(mockMerek.aturKalimat).toHaveBeenCalledWith(false, 120);
    expect(
      spyTiming.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 1 &&
          panggilan[1]?.duration === 380 &&
          panggilan[1]?.easing === standardEasing,
      ),
    ).toBe(true);
    expect(mockPropsDunia?.mode.mode).toBe('daftar');
    expect(mockPropsDunia?.mode.nilai.value).toBe(1);
    expect(mockPropsDunia?.mode.diam).toBe(false);
    expect(gaya(pohon, 'lapis-depan').transform).toEqual([{ translateY: -64 }]);
    expect(gaya(pohon, 'ruang-adegan').height).toBe(208);
    expect(gaya(pohon, 'wadah-form').height).toBe(534);
  });

  it('kembali ke Masuk: form Masuk arahMasuk kiri', () => {
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const spyTiming = jest.spyOn(reanimated, 'withTiming');

    const pohon = renderLayar();

    kirimLayout(pohon, 360, 800);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });
    act(() => {
      mockPropsDaftar?.onKeMasuk();
    });

    expect(mockPropsMasuk?.arahMasuk).toBe('kiri');
    expect(mockMotor.datang).toHaveBeenCalledTimes(2);
    expect(mockMotor.datang).toHaveBeenLastCalledWith(150, -480);
    expect(mockMerek.aturKalimat).toHaveBeenCalledWith(true, 180);
    expect(
      spyTiming.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 0 &&
          panggilan[1]?.duration === 380 &&
          panggilan[1]?.easing === standardEasing,
      ),
    ).toBe(true);
    expect(mockPropsDunia?.mode.nilai.value).toBe(0);
    expect(gaya(pohon, 'ruang-adegan').height).toBe(340);
    expect(spyGulir).toHaveBeenCalledTimes(2);
  });

  it('tinggi lembar mengikuti form yang tampil', () => {
    const pohon = renderLayar();

    kirimLayout(pohon, 360, 800);

    const gayaForm = StyleSheet.flatten(
      pohon.getByTestId('wadah-form-masuk').props.style,
    );
    expect(gayaForm.position).toBe('absolute');
    expect(gayaForm.left).toBe(0);
    expect(gayaForm.right).toBe(0);
    expect(gayaForm.top).toBe(0);

    fireEvent(pohon.getByTestId('wadah-form-masuk'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 450 } },
    });

    expect(gaya(pohon, 'wadah-form').height).toBe(450);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });

    fireEvent(pohon.getByTestId('wadah-form-daftar'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 600 } },
    });

    expect(gaya(pohon, 'wadah-form').height).toBe(600);

    act(() => {
      mockPropsDaftar?.onKeMasuk();
    });

    expect(gaya(pohon, 'wadah-form').height).toBe(450);
  });

  it('lambai hanya saat Masuk, app aktif, form tenang, dan sesudah waktunya', () => {
    jest.useFakeTimers();
    const onLoginSuccess = jest.fn();
    const onRegisterSuccess = jest.fn();

    const pohon = renderLayar(onLoginSuccess, onRegisterSuccess);

    kirimLayout(pohon, 360, 800);

    expect(mockAktifLambai).toBe(false);

    act(() => {
      jest.advanceTimersByTime(1799);
    });
    expect(mockAktifLambai).toBe(false);

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(mockAktifLambai).toBe(true);

    act(() => {
      mockPropsMasuk?.onTenangBerubah(false);
    });
    expect(mockAktifLambai).toBe(false);

    act(() => {
      mockPropsMasuk?.onTenangBerubah(true);
    });
    expect(mockAktifLambai).toBe(true);

    mockAppAktif = false;
    ulangLayar(pohon, onLoginSuccess, onRegisterSuccess);
    expect(mockAktifLambai).toBe(false);

    mockAppAktif = true;
    ulangLayar(pohon, onLoginSuccess, onRegisterSuccess);
    expect(mockAktifLambai).toBe(true);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });
    expect(mockAktifLambai).toBe(false);

    act(() => {
      mockPropsDaftar?.onKeMasuk();
    });
    expect(mockAktifLambai).toBe(false);

    act(() => {
      jest.advanceTimersByTime(1800);
    });
    expect(mockAktifLambai).toBe(true);

    act(() => {
      mockPropsMasuk?.onBerhasil();
    });
    expect(mockAktifLambai).toBe(false);
  });

  it('berhasil Masuk: motor melesat, lembar turun, lalu app diberi tahu', () => {
    jest.useFakeTimers();
    const spyTiming = jest.spyOn(reanimated, 'withTiming');
    const spyDelay = jest.spyOn(reanimated, 'withDelay');
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const onLoginSuccess = jest.fn();

    const pohon = renderLayar(onLoginSuccess);

    kirimLayout(pohon, 360, 800);

    act(() => {
      mockPropsMasuk?.onBerhasil();
    });

    expect(mockMotor.melesat).toHaveBeenCalledWith(405);
    expect(mockJalan.melesat).toHaveBeenCalledTimes(1);
    expect(mockMerek.sembunyikan).toHaveBeenCalledTimes(1);
    expect(
      spyTiming.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 460 &&
          panggilan[1]?.duration === 420 &&
          panggilan[1]?.easing === exitEasing,
      ),
    ).toBe(true);
    expect(
      spyTiming.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 0.82 &&
          panggilan[1]?.duration === 520 &&
          panggilan[1]?.easing === kurvaRedup,
      ),
    ).toBe(true);
    expect(
      spyTiming.mock.calls.some(
        (panggilan) =>
          panggilan[0] === 0 &&
          panggilan[1]?.duration === 520 &&
          panggilan[1]?.easing === kurvaRedup,
      ),
    ).toBe(true);
    expect(spyDelay).toHaveBeenCalledWith(650, expect.anything());
    expect(spyDelay).toHaveBeenCalledWith(1100, expect.anything());

    expect(gaya(pohon, 'lembar').transform).toEqual([{ translateY: 460 }]);
    expect(pohon.getByTestId('lembar').props.pointerEvents).toBe('none');
    expect(gaya(pohon, 'tirai-redup').opacity).toBe(0.82);
    expect(gaya(pohon, 'penutup-status-bar').opacity).toBe(0);
    expect(gaya(pohon, 'wadah-form').opacity).toBe(1);

    act(() => {
      jest.advanceTimersByTime(449);
    });
    expect(spyGulir).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(spyGulir).toHaveBeenCalledTimes(1);
    expect(spyGulir).toHaveBeenCalledWith({ y: 0, animated: true });

    act(() => {
      jest.advanceTimersByTime(1199);
    });
    expect(onLoginSuccess).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onLoginSuccess).toHaveBeenCalledTimes(1);
  });

  it('berhasil Daftar: app diberi tahu setelah waktunya', () => {
    jest.useFakeTimers();
    const onRegisterSuccess = jest.fn();

    const pohon = renderLayar(jest.fn(), onRegisterSuccess);

    kirimLayout(pohon, 360, 800);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });
    act(() => {
      mockPropsDaftar?.onBerhasil();
    });

    act(() => {
      jest.advanceTimersByTime(959);
    });
    expect(onRegisterSuccess).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onRegisterSuccess).toHaveBeenCalledTimes(1);
  });

  it('kurangi gerakan: semua langsung di tempat dan tanpa gerak', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const spyTiming = jest.spyOn(reanimated, 'withTiming');
    const spyDelay = jest.spyOn(reanimated, 'withDelay');
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const onLoginSuccess = jest.fn();
    const onRegisterSuccess = jest.fn();

    const pohon = renderLayar(onLoginSuccess, onRegisterSuccess);

    kirimLayout(pohon, 360, 800);

    expect(mockArgsMotor).toBe(0);
    expect(mockArgsDunia).toEqual({ tampil: true, gerakBerulang: false });
    expect(mockArgsJalan).toBe(true);
    expect(mockArgsMerek).toBe(true);
    expect(mockDunia.bangun).not.toHaveBeenCalled();
    expect(mockMotor.datang).not.toHaveBeenCalled();
    expect(mockMerek.muncul).not.toHaveBeenCalled();
    expect(spyTiming).not.toHaveBeenCalled();
    expect(spyDelay).not.toHaveBeenCalled();
    expect(gaya(pohon, 'lembar').transform).toEqual([{ translateY: 0 }]);
    expect(gaya(pohon, 'penutup-status-bar').opacity).toBe(1);
    expect(mockPropsMasuk?.arahMasuk).toBe('diam');
    expect(pohon.getByTestId('wadah-form-masuk').props.exiting).toBeUndefined();

    act(() => {
      mockPropsMasuk?.onBerhasil();
    });
    expect(onLoginSuccess).toHaveBeenCalledTimes(1);
    expect(mockMotor.melesat).not.toHaveBeenCalled();
    expect(mockJalan.melesat).not.toHaveBeenCalled();
    expect(mockMerek.sembunyikan).not.toHaveBeenCalled();

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });

    expect(spyGulir).toHaveBeenCalledWith({ y: 0, animated: false });
    expect(mockPropsDunia?.mode.diam).toBe(true);
    expect(gaya(pohon, 'ruang-adegan').height).toBe(208);
    expect(gaya(pohon, 'lapis-depan').transform).toEqual([{ translateY: -64 }]);
    expect(mockMotor.taruh).toHaveBeenCalledWith(287);
    expect(mockMerek.aturKalimat).toHaveBeenCalledWith(false);
    expect(mockMotor.pergi).not.toHaveBeenCalled();

    const nilaiMode = mockPropsDunia?.mode.nilai;
    if (nilaiMode !== undefined) {
      nilaiMode.value = 0;
    }
    ulangLayar(pohon, onLoginSuccess, onRegisterSuccess);

    expect(gaya(pohon, 'ruang-adegan').height).toBe(208);
    expect(gaya(pohon, 'lapis-depan').transform).toEqual([{ translateY: -64 }]);
    expect(mockPropsDaftar?.arahMasuk).toBe('diam');
    expect(pohon.getByTestId('wadah-form-daftar').props.exiting).toBeUndefined();

    act(() => {
      mockPropsDaftar?.onBerhasil();
    });
    expect(onRegisterSuccess).toHaveBeenCalledTimes(1);

    act(() => {
      mockPropsDaftar?.onKeMasuk();
    });

    expect(mockMotor.taruh).toHaveBeenCalledWith(0);
    expect(mockMotor.datang).not.toHaveBeenCalled();
    expect(spyTiming).not.toHaveBeenCalled();
  });

  it('penutup status bar di luar gulir', () => {
    mockInsets.mockReturnValue({ top: 59, bottom: 0, left: 0, right: 0 });

    const pohon = renderLayar();

    kirimLayout(pohon, 360, 800);

    const anak = anakLayar(pohon);
    expect(anak).toHaveLength(3);
    expect(anak[0].type).toBe('StatusBar');
    expect(anak[1].props.testID).toBe('gulir-masuk');
    expect(anak[2].props.testID).toBe('penutup-status-bar');

    const penutup = pohon.getByTestId('penutup-status-bar');
    const gayaPenutup = StyleSheet.flatten(penutup.props.style);
    expect(gayaPenutup.position).toBe('absolute');
    expect(gayaPenutup.top).toBe(0);
    expect(gayaPenutup.left).toBe(0);
    expect(gayaPenutup.right).toBe(0);
    expect(gayaPenutup.backgroundColor).toBe('#080A12');
    expect(penutup.props.pointerEvents).toBe('none');
    expect(gayaPenutup.height).toBe(59);
  });

  it('app tidak aktif: gerak berulang dunia dimatikan', () => {
    mockAppAktif = false;

    const pohon = renderLayar();

    kirimLayout(pohon, 360, 800);

    expect(mockArgsDunia).toEqual({ tampil: false, gerakBerulang: false });
  });

  it('banner sesi tampil kalau alasan keluar karena sesi kedaluwarsa', () => {
    const pohon = renderLayar(jest.fn(), jest.fn(), 'auth-expired');

    kirimLayout(pohon, 360, 800);

    expect(mockPropsMasuk?.bannerSesi).toBe(true);

    act(() => {
      mockPropsMasuk?.onTutupBannerSesi();
    });

    expect(mockPropsMasuk?.bannerSesi).toBe(false);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });
    act(() => {
      mockPropsDaftar?.onKeMasuk();
    });

    expect(mockPropsMasuk?.bannerSesi).toBe(false);
  });

  it('banner sesi tidak tampil untuk alasan lain dan tanpa alasan', () => {
    const pohon = renderLayar(jest.fn(), jest.fn(), 'manual');

    kirimLayout(pohon, 360, 800);

    expect(mockPropsMasuk?.bannerSesi).toBe(false);

    const tanpaAlasan = renderLayar();

    kirimLayout(tanpaAlasan, 360, 800);

    expect(mockPropsMasuk?.bannerSesi).toBe(false);
  });

  it('berhasil Masuk lalu layar dibongkar: app tidak diberi tahu', () => {
    jest.useFakeTimers();
    const spyGulir = jest.spyOn(ScrollView.prototype, 'scrollTo');
    const onLoginSuccess = jest.fn();

    const pohon = renderLayar(onLoginSuccess);

    kirimLayout(pohon, 360, 800);

    act(() => {
      mockPropsMasuk?.onBerhasil();
    });

    pohon.unmount();

    act(() => {
      jest.advanceTimersByTime(1650);
    });
    expect(onLoginSuccess).not.toHaveBeenCalled();
    expect(spyGulir).not.toHaveBeenCalled();
  });

  it('tirai redup di antara pemandangan dan merek', () => {
    const pohon = renderLayar();

    kirimLayout(pohon, 360, 800);

    const tirai = pohon.getByTestId('tirai-redup');
    expect(gaya(pohon, 'tirai-redup').opacity).toBe(0);
    expect(gaya(pohon, 'tirai-redup').backgroundColor).toBe('#121319');
    expect(gaya(pohon, 'tirai-redup').height).toBe(800);
    expect(tirai.props.pointerEvents).toBe('none');

    const gulir = anakLayar(pohon)[1];
    const anak = (gulir.children ?? []).filter(adalahSimpul);
    const urutan = anak.map((satu) => satu.props.testID);
    expect(urutan).toEqual([
      'panggung-adegan',
      'tirai-redup',
      'naik-merek',
      'ruang-adegan',
      'lembar',
    ]);
  });

  it('pembuka: semua lapisan dijadwalkan sekaligus', () => {
    jest.useFakeTimers();
    const spyWithDelay = jest.spyOn(reanimated, 'withDelay');
    const spyDeretTitik = jest.spyOn(presets, 'deretTitik');

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, jest.fn());

    kirimLayout(pohon, 360, 800);

    mulaiPembuka();

    expect(mockDunia.bangun).toHaveBeenCalledWith(PEMBUKA);
    expect(mockJalan.bangun).toHaveBeenCalledWith(PEMBUKA);
    expect(mockMerek.muncul).toHaveBeenCalledWith(PEMBUKA);
    expect(mockMotor.datang).toHaveBeenCalledWith(920, -480);
    expect(mockMotor.nyalakan).toHaveBeenCalledTimes(1);
    expect(mockJalan.kejut).toHaveBeenCalledTimes(1);
    expect(mockMerek.hantam).toHaveBeenCalledTimes(1);
    expect(mockMerek.kilau).toHaveBeenCalledWith(2570);
    expect(mockMerek.hantam.mock.invocationCallOrder[0]).toBeGreaterThan(
      mockMerek.muncul.mock.invocationCallOrder[0],
    );
    expect(spyWithDelay).toHaveBeenCalledWith(3060, expect.anything());
    expect(spyWithDelay).toHaveBeenCalledWith(3000, expect.anything());
    expect(spyDeretTitik).toHaveBeenCalledWith(
      TITIK_GUNCANG_X,
      340,
      reanimated.Easing.linear,
    );
    expect(spyDeretTitik).toHaveBeenCalledWith(
      TITIK_GUNCANG_Y,
      340,
      reanimated.Easing.linear,
    );
  });

  it('pembuka: jalan dan merek mulai lebih rendah lalu naik', () => {
    jest.useFakeTimers();
    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, jest.fn());

    kirimLayout(pohon, 360, 800);

    mulaiPembuka();

    expect(gaya(pohon, 'naik-depan').transform).toEqual([{ translateY: 150 }]);
    expect(gaya(pohon, 'naik-merek').transform).toEqual([{ translateY: 150 }]);
    expect(gaya(pohon, 'lembar').transform).toEqual([{ translateY: 460 }]);

    ulangLayar(pohon, jest.fn(), jest.fn(), true, jest.fn());

    expect(gaya(pohon, 'naik-depan').transform).toEqual([{ translateY: 0 }]);
    expect(gaya(pohon, 'naik-merek').transform).toEqual([{ translateY: 0 }]);
    expect(gaya(pohon, 'lembar').transform).toEqual([{ translateY: 0 }]);
  });

  it('pembuka: form menunggu dan belum bisa dipakai', () => {
    jest.useFakeTimers();
    const onPembukaSelesai = jest.fn();

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, onPembukaSelesai);

    kirimLayout(pohon, 360, 800);

    mulaiPembuka();

    expect(mockPropsMasuk?.jedaMuncul).toBe(3380);
    expect(pohon.getByTestId('gulir-masuk').props.scrollEnabled).toBe(false);
    expect(
      pohon.getByTestId('lembar', { includeHiddenElements: true }).props.pointerEvents,
    ).toBe('none');
    expect(
      pohon.getByTestId('lembar', { includeHiddenElements: true }).props
        .accessibilityElementsHidden,
    ).toBe(true);
    expect(mockArgsDunia?.gerakBerulang).toBe(false);
    expect(mockPropsJauh?.lebar).toBe(360);
    expect(mockPropsJauh?.tinggi).toBe(800);
    expect(mockPropsJauh?.ufuk).toBe(330);

    act(() => {
      jest.advanceTimersByTime(2899);
    });
    expect(onPembukaSelesai).not.toHaveBeenCalled();
    expect(pohon.queryByTestId('adegan-pembuka')).not.toBeNull();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onPembukaSelesai).toHaveBeenCalledTimes(1);
    expect(pohon.getByTestId('gulir-masuk').props.scrollEnabled).toBe(true);
    expect(
      pohon.getByTestId('lembar', { includeHiddenElements: true }).props.pointerEvents,
    ).toBe('auto');
    expect(mockArgsDunia?.gerakBerulang).toBe(true);
    expect(pohon.queryByTestId('adegan-pembuka')).toBeNull();

    act(() => {
      jest.advanceTimersByTime(1699);
    });
    expect(mockAktifLambai).toBe(false);

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(mockAktifLambai).toBe(true);
  });

  it('pembuka: getar waktu motor lewat dan waktu rem', () => {
    jest.useFakeTimers();

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, jest.fn());

    kirimLayout(pohon, 360, 800);

    mulaiPembuka();

    act(() => {
      jest.advanceTimersByTime(759);
    });
    expect(jest.mocked(hapticLewat)).not.toHaveBeenCalled();
    expect(jest.mocked(hapticRem)).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(jest.mocked(hapticLewat)).toHaveBeenCalledTimes(1);

    act(() => {
      jest.advanceTimersByTime(849);
    });
    expect(jest.mocked(hapticRem)).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(jest.mocked(hapticRem)).toHaveBeenCalledTimes(1);
  });

  it('pembuka lalu layar dibongkar: tidak ada getar dan app tidak diberi tahu', () => {
    jest.useFakeTimers();
    const onPembukaSelesai = jest.fn();

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, onPembukaSelesai);

    kirimLayout(pohon, 360, 800);

    mulaiPembuka();

    pohon.unmount();

    act(() => {
      jest.advanceTimersByTime(3000);
    });
    expect(jest.mocked(hapticLewat)).not.toHaveBeenCalled();
    expect(jest.mocked(hapticRem)).not.toHaveBeenCalled();
    expect(onPembukaSelesai).not.toHaveBeenCalled();
  });

  it('pembuka menunggu layar tergambar', () => {
    jest.useFakeTimers();

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, jest.fn());

    kirimLayout(pohon, 360, 800);

    expect(mockDunia.bangun).not.toHaveBeenCalled();
    expect(mockMotor.datang).not.toHaveBeenCalled();
    expect(mockJalan.kejut).not.toHaveBeenCalled();
    expect(mockMerek.hantam).not.toHaveBeenCalled();
    expect(mockPropsJauh?.mulai).toBe(false);

    mulaiPembuka();

    expect(mockDunia.bangun).toHaveBeenCalledTimes(1);
    expect(mockMotor.datang).toHaveBeenCalledTimes(1);
    expect(mockJalan.kejut).toHaveBeenCalledTimes(1);
    expect(mockMerek.hantam).toHaveBeenCalledTimes(1);
    expect(mockPropsJauh?.mulai).toBe(true);
  });

  it('layar dibongkar sebelum tergambar', () => {
    jest.useFakeTimers();
    const onPembukaSelesai = jest.fn();

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, onPembukaSelesai);

    kirimLayout(pohon, 360, 800);

    pohon.unmount();

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    expect(mockDunia.bangun).not.toHaveBeenCalled();
    expect(mockMotor.datang).not.toHaveBeenCalled();
    expect(mockJalan.kejut).not.toHaveBeenCalled();
    expect(mockMerek.hantam).not.toHaveBeenCalled();
    expect(jest.mocked(hapticLewat)).not.toHaveBeenCalled();
    expect(jest.mocked(hapticRem)).not.toHaveBeenCalled();
    expect(onPembukaSelesai).not.toHaveBeenCalled();
  });

  it('pembuka dibaca sekali: prop yang berubah tidak memulai atau membatalkan pembuka', () => {
    jest.useFakeTimers();
    const onPembukaSelesai = jest.fn();

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, onPembukaSelesai);

    kirimLayout(pohon, 360, 800);

    mulaiPembuka();

    ulangLayar(pohon, jest.fn(), jest.fn(), false, onPembukaSelesai);

    act(() => {
      jest.advanceTimersByTime(2899);
    });
    expect(onPembukaSelesai).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onPembukaSelesai).toHaveBeenCalledTimes(1);

    const tanpaPembuka = renderLayar(jest.fn(), jest.fn(), undefined, false, jest.fn());

    kirimLayout(tanpaPembuka, 360, 800);

    ulangLayar(tanpaPembuka, jest.fn(), jest.fn(), true, jest.fn());

    expect(tanpaPembuka.queryByTestId('adegan-pembuka')).toBeNull();
  });

  it('pembuka dengan gerakan dikurangi langsung selesai', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const onPembukaSelesai = jest.fn();

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, true, onPembukaSelesai);

    kirimLayout(pohon, 360, 800);

    expect(onPembukaSelesai).toHaveBeenCalledTimes(1);
    expect(pohon.queryByTestId('adegan-pembuka')).toBeNull();
    expect(mockMotor.datang).not.toHaveBeenCalled();
    expect(jest.mocked(hapticLewat)).not.toHaveBeenCalled();
    expect(jest.mocked(hapticRem)).not.toHaveBeenCalled();
    expect(gaya(pohon, 'naik-merek').transform).toEqual([{ translateY: 0 }]);
  });

  it('tanpa pembuka: layar langsung seperti biasa', () => {
    const onPembukaSelesai = jest.fn();

    const pohon = renderLayar(jest.fn(), jest.fn(), undefined, false, onPembukaSelesai);

    kirimLayout(pohon, 360, 800);

    expect(pohon.queryByTestId('adegan-pembuka')).toBeNull();
    expect(onPembukaSelesai).not.toHaveBeenCalled();
    expect(mockPropsMasuk?.jedaMuncul).toBeUndefined();
    expect(gaya(pohon, 'naik-depan').transform).toEqual([{ translateY: 0 }]);
  });
});
