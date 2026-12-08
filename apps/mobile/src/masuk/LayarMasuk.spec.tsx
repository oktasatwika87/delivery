/**
 * Tes layar Masuk dan Daftar.
 *
 * Yang diuji: tata panel sesuai ukuran layar, perpindahan mode, banner sesi,
 * lambai panelists, dan alur berhasil masuk dan berhasil daftar.
 */

import React from 'react';
import { Keyboard, StatusBar } from 'react-native';
import {
  act,
  fireEvent,
  render,
  type RenderResult,
} from '@testing-library/react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as reanimated from 'react-native-reanimated';

import { LayarMasuk } from './LayarMasuk';
import type { FormMasukProps } from './FormMasuk';
import type { FormDaftarProps } from './FormDaftar';
import type { PanelMerekProps } from './PanelMerek';

// Props terakhir yang diterima tiap komponen yang ditiru.
var mockPropsPanel: PanelMerekProps | null = null;
var mockPropsMasuk: FormMasukProps | null = null;
var mockPropsDaftar: FormDaftarProps | null = null;
/** Apakah aplikasi dianggap sedang di depan. */
var mockAppAktif = true;

jest.mock('./PanelMerek', () => {
  const ReactMod = require('react');
  return {
    PanelMerek: (props: PanelMerekProps) => {
      mockPropsPanel = props;
      return ReactMod.createElement('View', { testID: 'panel-merek' });
    },
  };
});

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

describe('LayarMasuk', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPropsPanel = null;
    mockPropsMasuk = null;
    mockPropsDaftar = null;
    mockAppAktif = true;
    mockInsets.mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('sebelum ukuran layar diketahui: layar dan status bar ada, panel belum', () => {
    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    expect(pohon.getByTestId('layar-masuk')).toBeTruthy();
    const bar = pohon.UNSAFE_getByType(StatusBar);
    expect(bar.props.barStyle).toBe('light-content');
    expect(bar.props.backgroundColor).toBe('#181A22');
    expect(pohon.queryByTestId('gulir-masuk')).toBeNull();
    expect(pohon.queryByTestId('panel-merek')).toBeNull();
  });

  it('ukuran 360 x 800 tanpa inset: panel dan form masuk dapat ukuran yang tepat', () => {
    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    kirimLayout(pohon, 360, 800);

    expect(mockPropsPanel).not.toBeNull();
    expect(mockPropsPanel?.lebar).toBe(360);
    expect(mockPropsPanel?.tinggiMasuk).toBe(384);
    expect(mockPropsPanel?.jarakAtasMasuk).toBe(64);
    expect(mockPropsPanel?.tinggiDaftar).toBe(262);
    expect(mockPropsPanel?.jarakAtasDaftar).toBe(64);
    expect(mockPropsPanel?.mode).toBe('masuk');
    expect(mockPropsPanel?.pergi).toBe(false);

    expect(mockPropsMasuk?.arahMasuk).toBe('bawah');
    expect(mockPropsMasuk?.insetBawah).toBe(0);

    const gulir = pohon.getByTestId('gulir-masuk');
    expect(gulir.props.keyboardShouldPersistTaps).toBe('handled');
    expect(gulir.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it('inset atas dan bawah ikut dihitung di tinggi panel dan padding form', () => {
    mockInsets.mockReturnValue({ top: 59, bottom: 34, left: 0, right: 0 });

    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    kirimLayout(pohon, 360, 852);

    expect(mockPropsPanel?.tinggiMasuk).toBe(412);
    expect(mockPropsPanel?.jarakAtasMasuk).toBe(92);
    expect(mockPropsPanel?.tinggiDaftar).toBe(284);
    expect(mockPropsPanel?.jarakAtasDaftar).toBe(86);
    expect(mockPropsMasuk?.insetBawah).toBe(34);
  });

  it('ukuran kedua tidak mengubah tata panel', () => {
    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    kirimLayout(pohon, 360, 800);
    kirimLayout(pohon, 360, 500);

    expect(mockPropsPanel?.tinggiMasuk).toBe(384);
    expect(mockPropsPanel?.jarakAtasMasuk).toBe(64);
    expect(mockPropsPanel?.tinggiDaftar).toBe(262);
    expect(mockPropsPanel?.jarakAtasDaftar).toBe(64);
  });

  it('ke Daftar: papan ketik ditutup, form Daftar tampil, dan panel ikut mode Daftar', () => {
    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    kirimLayout(pohon, 360, 800);

    const keluarMasuk = pohon.getByTestId('wadah-form-masuk');
    expect(keluarMasuk.props.exiting).toBe(reanimated.FadeOutLeft);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });

    expect(Keyboard.dismiss).toHaveBeenCalled();
    expect(pohon.queryByTestId('form-masuk')).toBeNull();
    expect(pohon.getByTestId('form-daftar')).toBeTruthy();
    expect(mockPropsDaftar?.arahMasuk).toBe('kanan');
    expect(mockPropsPanel?.mode).toBe('daftar');
    expect(pohon.getByTestId('wadah-form-daftar').props.exiting).toBe(
      reanimated.FadeOutRight,
    );
  });

  it('kembali ke Masuk: form Masuk tampil dan keluar ke kiri', () => {
    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    kirimLayout(pohon, 360, 800);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });
    act(() => {
      mockPropsDaftar?.onKeMasuk();
    });

    expect(pohon.getByTestId('form-masuk')).toBeTruthy();
    expect(mockPropsMasuk?.arahMasuk).toBe('kiri');
    expect(mockPropsPanel?.mode).toBe('masuk');
  });

  it('banner sesi tampil kalau alasan keluar karena sesi kedaluwarsa', () => {
    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
        logoutReason="auth-expired"
      />,
    );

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
    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
        logoutReason="manual"
      />,
    );

    kirimLayout(pohon, 360, 800);

    expect(mockPropsMasuk?.bannerSesi).toBe(false);

    const tanpaAlasan = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    kirimLayout(tanpaAlasan, 360, 800);

    expect(mockPropsMasuk?.bannerSesi).toBe(false);
  });

  it('lambai hanya boleh saat di mode Masuk, app aktif, dan form tenang', () => {
    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    kirimLayout(pohon, 360, 800);

    expect(mockPropsPanel?.bolehLambai).toBe(true);

    act(() => {
      mockPropsMasuk?.onTenangBerubah(false);
    });

    expect(mockPropsPanel?.bolehLambai).toBe(false);

    act(() => {
      mockPropsMasuk?.onTenangBerubah(true);
    });
    mockAppAktif = false;
    pohon.rerender(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={jest.fn()}
      />,
    );

    expect(mockPropsPanel?.bolehLambai).toBe(false);

    mockAppAktif = true;
    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });

    expect(mockPropsPanel?.bolehLambai).toBe(false);
  });

  it('berhasil Masuk: pengendara pergi dan app diberi tahu setelah waktunya', () => {
    jest.useFakeTimers();
    const spyWithDelay = jest.spyOn(reanimated, 'withDelay');
    const onLoginSuccess = jest.fn();

    const pohon = render(
      <LayarMasuk onLoginSuccess={onLoginSuccess} onRegisterSuccess={jest.fn()} />,
    );

    kirimLayout(pohon, 360, 800);

    act(() => {
      act(() => {
      mockPropsMasuk?.onBerhasil();
    });
    });

    expect(mockPropsPanel?.pergi).toBe(true);
    expect(spyWithDelay).toHaveBeenCalledWith(1000, expect.anything());

    act(() => {
      jest.advanceTimersByTime(1399);
    });
    expect(onLoginSuccess).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onLoginSuccess).toHaveBeenCalledTimes(1);
  });

  it('berhasil Masuk lalu layar dibongkar: app tidak diberi tahu', () => {
    jest.useFakeTimers();
    const onLoginSuccess = jest.fn();

    const pohon = render(
      <LayarMasuk onLoginSuccess={onLoginSuccess} onRegisterSuccess={jest.fn()} />,
    );

    kirimLayout(pohon, 360, 800);

    act(() => {
      act(() => {
      mockPropsMasuk?.onBerhasil();
    });
    });

    pohon.unmount();

    act(() => {
      jest.advanceTimersByTime(1400);
    });
    expect(onLoginSuccess).not.toHaveBeenCalled();
  });

  it('berhasil Daftar: app diberi tahu setelah waktunya, panel tidak pergi', () => {
    jest.useFakeTimers();
    const onRegisterSuccess = jest.fn();

    const pohon = render(
      <LayarMasuk
        onLoginSuccess={jest.fn()}
        onRegisterSuccess={onRegisterSuccess}
      />,
    );

    kirimLayout(pohon, 360, 800);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });

    act(() => {
      act(() => {
      mockPropsDaftar?.onBerhasil();
    });
    });

    act(() => {
      jest.advanceTimersByTime(959);
    });
    expect(onRegisterSuccess).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onRegisterSuccess).toHaveBeenCalledTimes(1);
    expect(mockPropsPanel?.pergi).toBe(false);
  });

  it('kurangi gerakan: form diam, tidak ada gerak keluar, dan langsung berhasil', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const onLoginSuccess = jest.fn();
    const onRegisterSuccess = jest.fn();

    const pohon = render(
      <LayarMasuk
        onLoginSuccess={onLoginSuccess}
        onRegisterSuccess={onRegisterSuccess}
      />,
    );

    kirimLayout(pohon, 360, 800);

    expect(mockPropsMasuk?.arahMasuk).toBe('diam');
    expect(pohon.getByTestId('wadah-form-masuk').props.exiting).toBeUndefined();

    act(() => {
      mockPropsMasuk?.onBerhasil();
    });

    expect(onLoginSuccess).toHaveBeenCalledTimes(1);

    act(() => {
      mockPropsMasuk?.onKeDaftar();
    });

    expect(mockPropsDaftar?.arahMasuk).toBe('diam');
    expect(pohon.getByTestId('wadah-form-daftar').props.exiting).toBeUndefined();

    act(() => {
      mockPropsDaftar?.onBerhasil();
    });

    expect(onRegisterSuccess).toHaveBeenCalledTimes(1);
  });
});
