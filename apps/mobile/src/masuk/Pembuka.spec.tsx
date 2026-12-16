/**
 * Tes pembuka singkat saat app dibuka.
 *
 * Yang diuji: isi pembuka, gerak pudar logo dan nama, selesai tepat waktu,
 * dan status bar yang tidak tembus.
 */

import React from 'react';
import { StatusBar, StyleSheet, type ViewStyle } from 'react-native';
import { act, render, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import * as presets from '../components/motion/presets';
import { Logo } from '../theme/Logo';
import { Pembuka } from './Pembuka';

/** Membaca gaya satu bagian pembuka. */
function gaya(pohon: RenderResult, testID: string): ViewStyle {
  return StyleSheet.flatten<ViewStyle>(
    pohon.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );
}

/** Menggambar ulang pembuka supaya nilai geraknya ikut terbaca. */
function renderUlang(pohon: RenderResult, onSelesai: () => void): RenderResult {
  pohon.rerender(<Pembuka onSelesai={onSelesai} />);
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

  it('pembuka pendek: logo dan nama pudar masuk lalu pudar keluar', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const urutan = jest.spyOn(reanimated, 'withSequence');
    const onSelesai = jest.fn();

    const pohon = render(<Pembuka onSelesai={onSelesai} />);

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

    renderUlang(pohon, onSelesai);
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
    const onSelesai = jest.fn();

    const pohon = render(<Pembuka onSelesai={onSelesai} />);

    expect(pohon.UNSAFE_getByType(Logo)).toBeTruthy();
    expect(pohon.getByText('M Delivery')).toBeTruthy();
    expect(gaya(pohon, 'pembuka-merek').opacity).toBe(1);
    expect(timing).not.toHaveBeenCalled();
    expect(jeda).not.toHaveBeenCalled();
    expect(urutan).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(599);
    });
    expect(onSelesai).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(onSelesai).toHaveBeenCalledTimes(1);
  });

  it('fungsi selesai terbaru yang dipakai', () => {
    const lama = jest.fn();
    const baru = jest.fn();
    const pohon = render(<Pembuka onSelesai={lama} />);

    act(() => {
      jest.advanceTimersByTime(100);
    });
    renderUlang(pohon, baru);

    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(baru).toHaveBeenCalledTimes(1);
    expect(lama).not.toHaveBeenCalled();
  });

  it('dibongkar sebelum waktunya: tidak ada yang jalan lagi', () => {
    const onSelesai = jest.fn();
    const pohon = render(<Pembuka onSelesai={onSelesai} />);

    act(() => {
      jest.advanceTimersByTime(300);
    });
    pohon.unmount();

    act(() => {
      jest.advanceTimersByTime(5000);
    });
    expect(onSelesai).not.toHaveBeenCalled();
  });

  it('bilah status tidak tembus', () => {
    const pohon = render(<Pembuka onSelesai={jest.fn()} />);

    const status = pohon.UNSAFE_getByType(StatusBar);
    expect(status.props.barStyle).toBe('light-content');
    expect(status.props.backgroundColor).toBe('#121319');
    expect(status.props.translucent).toBe(false);
  });
});
