/**
 * Tes kolom ketik chat.
 *
 * Kolom ketik menyimpan sendiri teksnya, jadi mengetik tidak merender
 * ulang daftar pesan. Tombol kirim hidup kalau ada teks dan layarnya siap.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KolomPesan } from './KolomPesan';
import { exitEasing } from '../components/motion/presets';
import { themes } from '../theme/tokens';

const mockInsets = jest.mocked(useSafeAreaInsets);

function renderKolom(siap = true, onKirim = jest.fn()) {
  const pohon = render(<KolomPesan siap={siap} onKirim={onKirim} />);
  return { pohon, onKirim };
}

beforeEach(() => {
  mockInsets.mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('kolom ketik chat', () => {
  it('teks kosong mematikan tombol kirim', () => {
    const { pohon } = renderKolom();

    expect(pohon.getByTestId('chat-kirim').props.disabled).toBe(true);
  });

  it('teks spasi saja mematikan tombol kirim', () => {
    const { pohon } = renderKolom();

    fireEvent.changeText(pohon.getByTestId('chat-ketik'), '   ');

    expect(pohon.getByTestId('chat-kirim').props.disabled).toBe(true);
  });

  it('belum siap mematikan tombol kirim', () => {
    const { pohon } = renderKolom(false);

    fireEvent.changeText(pohon.getByTestId('chat-ketik'), 'halo');

    expect(pohon.getByTestId('chat-kirim').props.disabled).toBe(true);
  });

  it('kirim memangkas teks dan mengosongkan kolom', () => {
    const { pohon, onKirim } = renderKolom();

    fireEvent.changeText(pohon.getByTestId('chat-ketik'), '  halo dunia  ');
    fireEvent.press(pohon.getByTestId('chat-kirim'));

    expect(onKirim).toHaveBeenCalledWith('halo dunia');
    expect(pohon.getByTestId('chat-ketik').props.value).toBe('');
  });

  it('ketukan kedua tidak mengirim lagi', () => {
    const { pohon, onKirim } = renderKolom();

    fireEvent.changeText(pohon.getByTestId('chat-ketik'), 'halo');
    fireEvent.press(pohon.getByTestId('chat-kirim'));
    fireEvent.press(pohon.getByTestId('chat-kirim'));

    expect(onKirim).toHaveBeenCalledTimes(1);
  });

  it('jarak inset bawah dipakai di kolom', () => {
    mockInsets.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });

    const { pohon } = renderKolom();

    const gaya = StyleSheet.flatten(pohon.getByTestId('chat-kolom').props.style);
    expect(gaya.paddingBottom).toBe(16 + 24);
  });

  it('warna tepi kolom berubah waktu difokus', () => {
    const { pohon } = renderKolom();

    const sebelum = StyleSheet.flatten(pohon.getByTestId('chat-ketik').props.style);
    expect(sebelum.borderColor).toBe(themes.gelap.lineStrong);

    fireEvent(pohon.getByTestId('chat-ketik'), 'focus');

    const sesudah = StyleSheet.flatten(pohon.getByTestId('chat-ketik').props.style);
    expect(sesudah.borderColor).toBe(themes.gelap.focus);
  });

  it('kedua ikon kirim di tengah tombol', () => {
    const { pohon } = renderKolom();

    const pergi = StyleSheet.flatten(pohon.getByTestId('ikon-pergi').props.style);
    const datang = StyleSheet.flatten(pohon.getByTestId('ikon-datang').props.style);

    expect(pergi.position).toBe('absolute');
    expect(pergi.top).toBe(0);
    expect(pergi.left).toBe(0);
    expect(pergi.right).toBe(0);
    expect(pergi.bottom).toBe(0);
    expect(pergi.alignItems).toBe('center');
    expect(pergi.justifyContent).toBe('center');

    expect(datang.position).toBe('absolute');
    expect(datang.top).toBe(0);
    expect(datang.left).toBe(0);
    expect(datang.right).toBe(0);
    expect(datang.bottom).toBe(0);
    expect(datang.alignItems).toBe('center');
    expect(datang.justifyContent).toBe('center');
  });

  it('kirim memainkan gerak ikon', () => {
    const spy = jest.spyOn(reanimated, 'withTiming');
    const { pohon } = renderKolom();

    fireEvent.changeText(pohon.getByTestId('chat-ketik'), 'halo');
    spy.mockClear();
    fireEvent.press(pohon.getByTestId('chat-kirim'));

    expect(spy).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: 180, easing: exitEasing }),
    );
    expect(spy).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ duration: 220 }),
    );
  });
});
