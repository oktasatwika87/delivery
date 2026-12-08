/**
 * Tes pembuka saat app dibuka.
 *
 * Yang diuji: tata letak gambar, urutan gerak waktu pemasangan, pergantian
 * ke layar berikutnya, dan pembuka singkat saat sesi sudah ada.
 */

import React from 'react';
import { StatusBar, StyleSheet, type ViewStyle } from 'react-native';
import { act, fireEvent, render, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { RiderArt } from '../components/RiderArt';
import * as presets from '../components/motion/presets';
import { ANGGUK_RIDER } from '../components/motion/presets';
import { Logo } from '../theme/Logo';
import { motion } from '../theme/tokens';
import { Pembuka, tataPembuka, type ModePembuka } from './Pembuka';

/** Lebar layar pertama saat tes. */
const LEBAR = 360;
/** Tinggi layar pertama saat tes. */
const TINGGI = 800;

/** Memberi tahu ukuran layar ke pembuka. */
function layout(pohon: RenderResult, lebar: number, tinggi: number): void {
  fireEvent(pohon.getByTestId('pembuka'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: lebar, height: tinggi } },
  });
}

/** Membaca gaya satu bagian pembuka. */
function gaya(pohon: RenderResult, testID: string): ViewStyle {
  return StyleSheet.flatten<ViewStyle>(
    pohon.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );
}

/** Menggambar ulang pembuka supaya nilai geraknya ikut terbaca. */
function renderUlang(
  pohon: RenderResult,
  mode: ModePembuka,
  onSelesai: () => void,
): RenderResult {
  pohon.rerender(<Pembuka mode={mode} onSelesai={onSelesai} />);
  return pohon;
}

describe('pembuka', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('tata letak mengikuti lebar layar', () => {
    const kecil = tataPembuka(360);
    expect(kecil.kiri).toBe(92);
    expect(kecil.geserDatang).toBe(-300);
    expect(kecil.geserPergi).toBe(300);
    expect(kecil.lebarBiru).toBeCloseTo(228.4);
    expect(kecil.atasGaris).toBeCloseTo(104.1);

    const besar = tataPembuka(412);
    expect(besar.kiri).toBe(118);
    expect(besar.geserDatang).toBe(-326);
    expect(besar.geserPergi).toBe(326);
    expect(besar.lebarBiru).toBeCloseTo(254.4);
    expect(besar.atasGaris).toBeCloseTo(104.1);
  });

  it('sebelum ukuran layar diketahui, layar polos tanpa timer', () => {
    const onSelesai = jest.fn();
    const pohon = render(<Pembuka mode="penuh" onSelesai={onSelesai} />);

    expect(gaya(pohon, 'pembuka').backgroundColor).toBe('#121319');

    const status = pohon.UNSAFE_getByType(StatusBar);
    expect(status.props.barStyle).toBe('light-content');
    expect(status.props.backgroundColor).toBe('#121319');

    expect(pohon.queryByTestId('pembuka-blok')).toBeNull();
    expect(pohon.queryByTestId('pembuka-isi')).toBeNull();

    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(onSelesai).not.toHaveBeenCalled();
  });

  it('pembuka penuh: susunan gambar, garis, dan teks', () => {
    const pohon = render(<Pembuka mode="penuh" onSelesai={jest.fn()} />);
    layout(pohon, LEBAR, TINGGI);

    expect(gaya(pohon, 'pembuka-pengendara').left).toBe(92);
    expect(pohon.UNSAFE_getByType(RiderArt).props.lebar).toBe(176);

    const garis = gaya(pohon, 'pembuka-garis');
    expect(garis.top).toBeCloseTo(104.1);
    expect(garis.width).toBe(360);
    expect(garis.height).toBe(3);

    const elemenGaris = pohon.getByTestId('pembuka-garis', { includeHiddenElements: true });
    expect(elemenGaris.props.pointerEvents).toBe('none');
    expect(elemenGaris.props.accessibilityElementsHidden).toBe(true);
    expect(elemenGaris.props.importantForAccessibility).toBe('no-hide-descendants');

    expect(gaya(pohon, 'pembuka-rel').backgroundColor).toBe('#3A3E4D');

    const biru = gaya(pohon, 'pembuka-biru');
    expect(biru.width).toBeCloseTo(228.4);
    expect(biru.backgroundColor).toBe('#6F9BFF');
    expect(biru.transformOrigin).toBe('left');

    expect(pohon.getByText('M Delivery')).toBeTruthy();
    expect(pohon.getByText(/Sinyal boleh hilang/)).toBeTruthy();
    expect(pohon.getByText('order tetap jalan')).toBeTruthy();

    expect(pohon.queryByTestId('pembuka-isi')).toBeNull();
    expect(pohon.UNSAFE_queryByType(Logo)).toBeNull();
  });

  it('pembuka penuh: pengendara datang, garis biru tumbuh, nama dan kalimat naik', () => {
    const nilaiBersama = jest.spyOn(reanimated, 'useSharedValue');
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const titik = jest.spyOn(presets, 'deretTitik');
    const onSelesai = jest.fn();

    const pohon = render(<Pembuka mode="penuh" onSelesai={onSelesai} />);
    layout(pohon, LEBAR, TINGGI);

    expect(nilaiBersama).toHaveBeenCalledWith(-300);
    expect(jeda.mock.calls.map((panggilan) => panggilan[0])).toEqual(
      expect.arrayContaining([200, 1100, 1000, 1250]),
    );
    expect(timing).toHaveBeenCalledWith(
      0,
      expect.objectContaining({ duration: 900, easing: presets.motorEasing }),
    );
    expect(timing).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: 900, easing: presets.motorEasing }),
    );
    expect(titik).toHaveBeenCalledWith(
      ANGGUK_RIDER,
      motion.duration.angguk,
      presets.standardEasing,
    );

    renderUlang(pohon, 'penuh', onSelesai);

    expect(pohon.UNSAFE_getByType(RiderArt).props.geser.value).toBe(0);
    expect(gaya(pohon, 'pembuka-biru').transform).toEqual([{ scaleX: 1 }]);
    expect(gaya(pohon, 'pembuka-nama').opacity).toBe(1);
    expect(gaya(pohon, 'pembuka-nama').transform).toEqual([{ translateY: 0 }]);
    expect(gaya(pohon, 'pembuka-kalimat').opacity).toBe(1);
    expect(gaya(pohon, 'pembuka-teks').opacity).toBe(1);
    expect(gaya(pohon, 'pembuka-garis').opacity).toBe(1);
  });

  it('pembuka penuh: pengendara pergi, garis dan teks hilang', () => {
    const onSelesai = jest.fn();
    const pohon = render(<Pembuka mode="penuh" onSelesai={onSelesai} />);
    layout(pohon, LEBAR, TINGGI);

    act(() => {
      jest.advanceTimersByTime(1999);
    });
    expect(pohon.UNSAFE_getByType(RiderArt).props.geser.value).toBe(0);

    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    jeda.mockClear();
    timing.mockClear();

    act(() => {
      jest.advanceTimersByTime(1);
    });

    expect(pohon.UNSAFE_getByType(RiderArt).props.geser.value).toBe(300);
    expect(timing).toHaveBeenCalledWith(
      300,
      expect.objectContaining({ duration: 450, easing: presets.exitEasing }),
    );
    const panggilSatu = timing.mock.calls.filter((panggilan) => panggilan[0] === 1);
    expect(panggilSatu).toHaveLength(2);
    panggilSatu.forEach((panggilan) => {
      expect(panggilan[1]).toEqual(
        expect.objectContaining({ duration: 260, easing: presets.exitEasing }),
      );
    });
    expect(jeda.mock.calls.filter((panggilan) => panggilan[0] === 200)).toHaveLength(1);

    renderUlang(pohon, 'penuh', onSelesai);

    const gayaTeks = gaya(pohon, 'pembuka-teks');
    expect(gayaTeks.opacity).toBe(0);
    expect(gayaTeks.transform).toEqual([
      { translateY: -8 },
      { scale: expect.closeTo(0.97, 5) },
    ]);
    const gayaGaris = gaya(pohon, 'pembuka-garis');
    expect(gayaGaris.opacity).toBe(0);
    expect(gayaGaris.transform).toEqual([
      { translateY: -8 },
      { scale: expect.closeTo(0.97, 5) },
    ]);

    act(() => {
      jest.advanceTimersByTime(679);
    });
    expect(onSelesai).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onSelesai).toHaveBeenCalledTimes(1);
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(onSelesai).toHaveBeenCalledTimes(1);
  });

  it('pembuka penuh di layar lebar: gambar dan garis ikut bergeser', () => {
    const nilaiBersama = jest.spyOn(reanimated, 'useSharedValue');
    const pohon = render(<Pembuka mode="penuh" onSelesai={jest.fn()} />);
    layout(pohon, 412, TINGGI);

    expect(nilaiBersama).toHaveBeenCalledWith(-326);

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(pohon.UNSAFE_getByType(RiderArt).props.geser.value).toBe(326);
    expect(gaya(pohon, 'pembuka-pengendara').left).toBe(118);
    expect(gaya(pohon, 'pembuka-biru').width).toBeCloseTo(254.4);
  });

  it('pembuka pendek: logo dan nama pudar masuk lalu pudar keluar', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const urutan = jest.spyOn(reanimated, 'withSequence');
    const onSelesai = jest.fn();

    const pohon = render(<Pembuka mode="pendek" onSelesai={onSelesai} />);
    layout(pohon, LEBAR, TINGGI);

    expect(pohon.UNSAFE_queryByType(RiderArt)).toBeNull();
    expect(pohon.queryByTestId('pembuka-blok')).toBeNull();

    const logo = pohon.UNSAFE_getByType(Logo);
    expect(logo.props.height).toBe(129);
    expect(logo.props.ayun).toBeUndefined();

    expect(pohon.getByText('M Delivery')).toBeTruthy();
    expect(pohon.queryByText(/Sinyal boleh hilang/)).toBeNull();

    const elemenLogo = pohon.getByTestId('pembuka-logo', { includeHiddenElements: true });
    expect(elemenLogo.props.accessibilityElementsHidden).toBe(true);
    expect(elemenLogo.props.importantForAccessibility).toBe('no-hide-descendants');

    const isi = gaya(pohon, 'pembuka-isi');
    expect(isi.paddingHorizontal).toBe(24);
    expect(isi.paddingBottom).toBe(40);

    expect(urutan).toHaveBeenCalled();
    expect(timing).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: 180, easing: presets.standardEasing }),
    );
    expect(timing).toHaveBeenCalledWith(
      0,
      expect.objectContaining({ duration: 120, easing: presets.exitEasing }),
    );
    expect(jeda).toHaveBeenCalledWith(300, expect.anything());

    renderUlang(pohon, 'pendek', onSelesai);
    expect(gaya(pohon, 'pembuka-merek').opacity).toBe(0);

    act(() => {
      jest.advanceTimersByTime(599);
    });
    expect(onSelesai).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onSelesai).toHaveBeenCalledTimes(1);
  });

  it('kurangi gerakan: logo dan nama diam sebentar tanpa gerak', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const timing = jest.spyOn(reanimated, 'withTiming');
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const urutan = jest.spyOn(reanimated, 'withSequence');
    const titik = jest.spyOn(presets, 'deretTitik');
    const onSelesai = jest.fn();

    const pohon = render(<Pembuka mode="penuh" onSelesai={onSelesai} />);
    layout(pohon, LEBAR, TINGGI);

    expect(pohon.UNSAFE_queryByType(RiderArt)).toBeNull();
    expect(pohon.UNSAFE_getByType(Logo)).toBeTruthy();
    expect(pohon.getByText('M Delivery')).toBeTruthy();
    expect(gaya(pohon, 'pembuka-merek').opacity).toBe(1);
    expect(timing).not.toHaveBeenCalled();
    expect(jeda).not.toHaveBeenCalled();
    expect(urutan).not.toHaveBeenCalled();
    expect(titik).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1199);
    });
    expect(onSelesai).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onSelesai).toHaveBeenCalledTimes(1);

    pohon.unmount();

    const onSelesaiPendek = jest.fn();
    const pohonPendek = render(<Pembuka mode="pendek" onSelesai={onSelesaiPendek} />);
    layout(pohonPendek, LEBAR, TINGGI);

    act(() => {
      jest.advanceTimersByTime(599);
    });
    expect(onSelesaiPendek).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onSelesaiPendek).toHaveBeenCalledTimes(1);
  });

  it('mode pembuka dibaca sekali', () => {
    const onSelesai = jest.fn();
    const pohon = render(<Pembuka mode="penuh" onSelesai={onSelesai} />);
    renderUlang(pohon, 'pendek', onSelesai);
    layout(pohon, LEBAR, TINGGI);

    expect(pohon.UNSAFE_getByType(RiderArt)).toBeTruthy();

    act(() => {
      jest.advanceTimersByTime(600);
    });
    expect(onSelesai).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(2080);
    });
    expect(onSelesai).toHaveBeenCalledTimes(1);
  });

  it('fungsi selesai terbaru yang dipakai', () => {
    const lama = jest.fn();
    const baru = jest.fn();
    const pohon = render(<Pembuka mode="penuh" onSelesai={lama} />);
    layout(pohon, LEBAR, TINGGI);

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    renderUlang(pohon, 'penuh', baru);

    act(() => {
      jest.advanceTimersByTime(1680);
    });
    expect(baru).toHaveBeenCalledTimes(1);
    expect(lama).not.toHaveBeenCalled();
  });

  it('dibongkar sebelum waktunya: tidak ada yang jalan lagi', () => {
    const onSelesai = jest.fn();
    const pohon = render(<Pembuka mode="penuh" onSelesai={onSelesai} />);
    layout(pohon, LEBAR, TINGGI);
    const geser = pohon.UNSAFE_getByType(RiderArt).props.geser;

    act(() => {
      jest.advanceTimersByTime(1000);
    });
    pohon.unmount();

    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(onSelesai).not.toHaveBeenCalled();
    expect(geser.value).toBe(0);
  });

  it('ukuran layar kedua diabaikan', () => {
    const onSelesai = jest.fn();
    const pohon = render(<Pembuka mode="penuh" onSelesai={onSelesai} />);
    layout(pohon, LEBAR, 500);
    layout(pohon, 500, TINGGI);

    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(pohon.UNSAFE_getByType(RiderArt).props.geser.value).toBe(300);

    act(() => {
      jest.advanceTimersByTime(680);
    });
    expect(onSelesai).toHaveBeenCalledTimes(1);
  });
});
