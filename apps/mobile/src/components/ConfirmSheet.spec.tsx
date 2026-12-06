/**
 * Tes komponen ConfirmSheet.
 *
 * Lembar konfirmasi dari bawah: judul, isi, dua tombol, dan aturan melepasnya
 * lembar setelah pilihan pertama.
 */

import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { act } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from './Button';
import { ConfirmSheet } from './ConfirmSheet';
import { PengendaraJalan } from './PengendaraJalan';
import { RiderArt, UKURAN_RIDER } from './RiderArt';
import { SosokDriver } from './SosokDriver';
import {
  BATAS_WAKTU_BUKA,
  JEDA_YA_ADEGAN,
  KELUAR_BELUM,
  KELUAR_TIDAK,
  LAMA_WAKTU_KELUAR,
  keadaanSosok,
  type AdeganDriver,
} from './gerakSosok';
import { exitEasing, standardEasing } from './motion/presets';
import { ThemeProvider } from '../theme/ThemeProvider';
import { elevation, themes } from '../theme/tokens';

interface Opsi {
  visible?: boolean;
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  tema?: 'terang' | 'gelap';
}

function lembar({
  visible = true,
  title = 'Batalkan order?',
  message = 'Order yang dibatalkan tidak bisa dikembalikan lagi.',
  confirmLabel = 'Ya, batalkan',
  cancelLabel = 'Tidak',
  tone = 'primary',
  tema,
}: Opsi = {}): React.JSX.Element {
  const isi = (
    <ConfirmSheet
      visible={visible}
      title={title}
      message={message}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      tone={tone}
      onConfirm={jest.fn()}
      onCancel={jest.fn()}
    />
  );
  return tema ? <ThemeProvider name={tema}>{isi}</ThemeProvider> : isi;
}

/** Mengukur lembar, supaya geraknya bisa dimulai. */
function ukur(
  pohon: ReturnType<typeof render>,
  lebar = 360,
  tinggi = 300,
): void {
  fireEvent(pohon.getByTestId('lembar-konfirmasi'), 'layout', {
    nativeEvent: {
      layout: { x: 0, y: 0, width: lebar, height: tinggi },
    },
  });
}

describe('ConfirmSheet', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('tidak terpasang tidak menggambar Modal', () => {
    const pohon = render(lembar({ visible: false }));

    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('Modal dipasang dengan prop yang benar', () => {
    const pohon = render(lembar());

    const modal = pohon.UNSAFE_getByType(Modal);
    expect(modal.props.visible).toBe(true);
    expect(modal.props.transparent).toBe(true);
    expect(modal.props.animationType).toBe('none');
    expect(modal.props.statusBarTranslucent).toBe(true);
    expect(typeof modal.props.onRequestClose).toBe('function');
  });

  it('judul, isi, dan dua tombol tampil', () => {
    const pohon = render(lembar());

    expect(pohon.getByText('Batalkan order?')).toBeTruthy();
    expect(
      pohon.getByText('Order yang dibatalkan tidak bisa dikembalikan lagi.'),
    ).toBeTruthy();
    expect(pohon.getByLabelText('Ya, batalkan')).toBeTruthy();
    expect(pohon.getByLabelText('Tidak')).toBeTruthy();
  });

  it('judul berperan sebagai kepala untuk pembaca layar', () => {
    const pohon = render(lembar());

    const judul = pohon.getByText('Batalkan order?');
    expect(judul.props.accessibilityRole).toBe('header');
  });

  it('Ya memanggil onConfirm sekali lalu lembar dilepas', () => {
    const onConfirm = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );

    fireEvent.press(pohon.getByLabelText('Ya'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('tombol Tidak memanggil onCancel sekali', () => {
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.press(pohon.getByLabelText('Tidak'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('ketuk latar memanggil onCancel sekali', () => {
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.press(pohon.getByTestId('latar-lembar'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('tombol kembali Android memanggil onCancel sekali', () => {
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent(pohon.UNSAFE_getByType(Modal), 'requestClose');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('gestur escape di lembar memanggil onCancel sekali', () => {
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent(pohon.getByTestId('lembar-konfirmasi'), 'accessibilityEscape');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('latar menutupi seluruh layar di belakang lembar', () => {
    const pohon = render(lembar());

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('pembungkus-latar').props.style,
    );
    expect(gaya.position).toBe('absolute');
    expect(gaya.top).toBe(0);
    expect(gaya.right).toBe(0);
    expect(gaya.bottom).toBe(0);
    expect(gaya.left).toBe(0);
  });

  it('latar tidak bisa difokus pembaca layar', () => {
    const pohon = render(lembar());

    const latar = pohon.getByTestId('latar-lembar');
    expect(latar.props.accessible).toBe(false);
    expect(latar.props.importantForAccessibility).toBe('no');
  });

  it('ditutup dari luar melepas lembar tanpa memanggil apa pun', () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    pohon.rerender(
      <ConfirmSheet
        visible={false}
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('dibuka lagi tampil lagi dan ketukannya aktif lagi', () => {
    const onConfirm = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );

    fireEvent.press(pohon.getByLabelText('Ya'));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    pohon.rerender(
      <ConfirmSheet
        visible={false}
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );
    pohon.rerender(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );

    expect(pohon.UNSAFE_queryByType(Modal)).not.toBeNull();
    fireEvent.press(pohon.getByLabelText('Ya'));
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it('ketukan kedua setelah pilihan pertama diabaikan', () => {
    jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    fireEvent.press(pohon.getByLabelText('Ya'));
    fireEvent.press(pohon.getByLabelText('Ya'));
    fireEvent.press(pohon.getByTestId('latar-lembar'));
    fireEvent(pohon.UNSAFE_getByType(Modal), 'requestClose');
    fireEvent(pohon.getByTestId('lembar-konfirmasi'), 'accessibilityEscape');

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('Tidak lalu Ya memanggil onCancel sekali dan tidak memanggil onConfirm', () => {
    jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    fireEvent.press(pohon.getByLabelText('Tidak'));
    fireEvent.press(pohon.getByLabelText('Ya'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('ditutup dari luar lalu ketukan berikutnya diabaikan', () => {
    jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    pohon.rerender(
      <ConfirmSheet
        visible={false}
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    fireEvent.press(pohon.getByLabelText('Ya'));
    fireEvent.press(pohon.getByLabelText('Tidak'));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('lembar yang dibuka lagi selagi keluar tidak hilang', () => {
    const timing = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const onConfirm = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Tidak'));
    pohon.rerender(
      <ConfirmSheet
        visible={false}
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );
    timing.mockClear();
    pohon.rerender(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );

    expect(pohon.UNSAFE_queryByType(Modal)).not.toBeNull();
    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lembar-konfirmasi').props.style,
    );
    expect(gaya.opacity).toBe(1);
    expect(timing).toHaveBeenCalledWith(1, {
      duration: 180,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(0, {
      duration: 380,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(1, {
      duration: 140,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(0, {
      duration: 450,
      easing: standardEasing,
    });

    fireEvent.press(pohon.getByLabelText('Ya'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('lembar yang ditutup dari luar lalu dibuka lagi tidak hilang', () => {
    const timing = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const onConfirm = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );
    ukur(pohon);

    pohon.rerender(
      <ConfirmSheet
        visible={false}
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );
    timing.mockClear();
    pohon.rerender(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );

    expect(pohon.UNSAFE_queryByType(Modal)).not.toBeNull();
    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lembar-konfirmasi').props.style,
    );
    expect(gaya.opacity).toBe(1);
    expect(timing).toHaveBeenCalledWith(1, {
      duration: 180,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(0, {
      duration: 380,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(1, {
      duration: 140,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(0, {
      duration: 450,
      easing: standardEasing,
    });

    fireEvent.press(pohon.getByLabelText('Ya'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('dengan kurangi gerakan lembar langsung tampil dan langsung hilang', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const timing = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const onConfirm = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );

    ukur(pohon);

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lembar-konfirmasi').props.style,
    );
    expect(gaya.opacity).toBe(1);
    expect(gaya.transform).toEqual([{ translateY: 0 }]);

    const motor = StyleSheet.flatten(
      pohon.getByTestId('gambar-motor', { includeHiddenElements: true }).props
        .style,
    );
    expect(motor.transform[0]).toEqual({ translateX: 0 });
    expect(motor.transform).toContainEqual({ rotate: '0deg' });
    expect(motor.transform).toContainEqual({ scaleX: 1 });

    const durasi = timing.mock.calls.map((panggilan) => panggilan[1]?.duration);
    expect(durasi).not.toContain(180);
    expect(durasi).not.toContain(380);
    expect(durasi).not.toContain(450);

    fireEvent.press(pohon.getByLabelText('Ya'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
    expect(timing).not.toHaveBeenCalledWith(348, expect.anything());
  });

  it('dengan kurangi gerakan memilih Tidak langsung menutup lembar', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const timing = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    ukur(pohon);
    fireEvent.press(pohon.getByLabelText('Tidak'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
    expect(timing).not.toHaveBeenCalledWith(-1, expect.anything());
  });

  it('dengan kurangi gerakan ditutup dari luar langsung menutup lembar', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const timing = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    ukur(pohon);
    pohon.rerender(
      <ConfirmSheet
        visible={false}
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
  });

  it('tone danger memakai tombol isi danger', () => {
    const pohon = render(lembar({ tone: 'danger' }));

    const tombol = pohon.UNSAFE_getAllByType(Button);
    expect(tombol[0].props.variant).toBe('dangerFill');
    expect(tombol[1].props.variant).toBe('ghost');
  });

  it('tombol utama memakai ukuran besar dan nada utama', () => {
    const pohon = render(lembar());

    const tombol = pohon.UNSAFE_getAllByType(Button);
    expect(tombol[0].props.variant).toBe('primary');
    expect(tombol[0].props.size).toBe('lg');
    expect(tombol[1].props.size).toBe('lg');
  });

  it('tema terang memakai latar putih dan elevasi', () => {
    const pohon = render(lembar({ tema: 'terang' }));

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lembar-konfirmasi').props.style,
    );
    expect(gaya.backgroundColor).toBe('#FFFFFF');
    expect(gaya.elevation).toBe(elevation.overlay);

    const latar = StyleSheet.flatten(pohon.getByTestId('latar-lembar').props.style);
    expect(latar.backgroundColor).toBe(themes.terang.scrim);
  });

  it('tema gelap tidak memakai elevasi', () => {
    const pohon = render(lembar({ tema: 'gelap' }));

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lembar-konfirmasi').props.style,
    );
    expect(gaya.backgroundColor).toBe(themes.gelap.surface);
    expect(gaya.elevation).toBeUndefined();
  });

  it('padding bawah menambah inset area aman', () => {
    jest
      .mocked(useSafeAreaInsets)
      .mockReturnValue({ top: 0, bottom: 34, left: 0, right: 0 });

    const pohon = render(lembar());

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lembar-konfirmasi').props.style,
    );
    expect(gaya.paddingBottom).toBe(50);

    jest
      .mocked(useSafeAreaInsets)
      .mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
  });

  it('baris gambar tersembunyi dari pembaca layar', () => {
    const pohon = render(lembar());

    const baris = pohon.getByTestId('baris-motor', {
      includeHiddenElements: true,
    });
    expect(baris.props.accessibilityElementsHidden).toBe(true);
    expect(baris.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('garis biru berhenti di roda depan', () => {
    const pohon = render(lembar());
    ukur(pohon);

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('garis-biru', { includeHiddenElements: true }).props
        .style,
    );
    expect(gaya.left).toBeCloseTo(-360, 2);
    expect(gaya.width).toBeCloseTo(466.55, 2);
    expect(gaya.transform[0].translateX).toBeCloseTo(0, 2);
    expect(gaya.left + gaya.width + gaya.transform[0].translateX).toBeCloseTo(
      106.55,
      2,
    );
    expect(gaya.backgroundColor).toBe(themes.gelap.info);
  });

  it('garis biru ikut motor saat keluar lewat Ya', () => {
    jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const pohon = render(lembar());
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Ya, batalkan'));
    pohon.rerender(lembar());

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('garis-biru', { includeHiddenElements: true }).props
        .style,
    );
    const geser = gaya.transform[0].translateX;
    expect(geser).toBeCloseTo(348, 2);
    expect(gaya.left + geser).toBeLessThanOrEqual(0);
    expect(gaya.left + gaya.width + geser).toBeGreaterThanOrEqual(360);
  });

  it('garis biru memendek saat keluar lewat Tidak', () => {
    jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const pohon = render(lembar());
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Tidak'));
    pohon.rerender(lembar());

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('garis-biru', { includeHiddenElements: true }).props
        .style,
    );
    const geser = gaya.transform[0].translateX;
    expect(geser).toBeCloseTo(-134, 2);
    expect(gaya.left + gaya.width + geser).toBeLessThan(0);
  });

  it('gambar motor diletakkan dua belas piksel dari tepi', () => {
    const pohon = render(lembar());

    const wadah = pohon
      .UNSAFE_getAllByType(View)
      .filter((el) => StyleSheet.flatten(el.props.style)?.left === 12);
    expect(wadah).toHaveLength(1);
    expect(StyleSheet.flatten(wadah[0].props.style).top).toBe(0);
  });

  it('baris gambar selebar lembar', () => {
    const pohon = render(lembar());

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('baris-motor', { includeHiddenElements: true }).props
        .style,
    );
    expect(gaya.height).toBe(80);
    expect(gaya.marginHorizontal).toBe(-24);
  });

  it('lembar transparan sampai ukurannya diketahui', () => {
    const pohon = render(lembar());

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lembar-konfirmasi').props.style,
    );
    expect(gaya.opacity).toBe(0);
  });

  it('setelah diukur lembar muncul dan motornya jalan ke tempatnya', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const pohon = render(lembar());

    ukur(pohon);

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lembar-konfirmasi').props.style,
    );
    expect(gaya.opacity).toBe(1);
    expect(gaya.transform).toEqual([{ translateY: 0 }]);

    const motor = StyleSheet.flatten(
      pohon.getByTestId('gambar-motor', { includeHiddenElements: true }).props
        .style,
    );
    expect(motor.transform[0]).toEqual({ translateX: 0 });
    expect(motor.transform).toContainEqual({ rotate: '0deg' });
    expect(motor.transform).toContainEqual({ scaleX: 1 });

    expect(timing).toHaveBeenCalledWith(1, {
      duration: 180,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(0, {
      duration: 380,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(0, {
      duration: 450,
      easing: standardEasing,
    });
    expect(tunda).toHaveBeenCalledWith(60, expect.anything());
  });

  it('Ya membuat motor jalan ke kanan keluar dari tepi lembar', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const pohon = render(lembar());
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Ya, batalkan'));

    expect(timing).toHaveBeenCalledWith(348, {
      duration: 260,
      easing: exitEasing,
    });
    expect(timing).toHaveBeenCalledWith(300, {
      duration: 260,
      easing: exitEasing,
    });
    expect(timing).toHaveBeenCalledWith(
      0,
      {
        duration: 120,
        easing: exitEasing,
      },
      expect.any(Function),
    );
    expect(tunda).toHaveBeenCalledWith(140, 300);
    expect(tunda).toHaveBeenCalledWith(300, 0);
    expect(timing).not.toHaveBeenCalledWith(-1, expect.anything());
  });

  it('Tidak membuat motor berbalik lalu jalan ke kiri', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const pohon = render(lembar());
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Tidak'));

    expect(timing).toHaveBeenCalledWith(-1, {
      duration: 140,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(-134, {
      duration: 260,
      easing: exitEasing,
    });
    expect(tunda).toHaveBeenCalledWith(100, -134);
    expect(tunda).toHaveBeenCalledWith(180, 300);
    expect(tunda).toHaveBeenCalledWith(360, 0);
  });

  it('ditutup dari luar motor keluar tanpa memanggil apa pun', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya, batalkan"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );
    ukur(pohon);

    pohon.rerender(
      <ConfirmSheet
        visible={false}
        title="Batalkan order?"
        message="Yakin?"
        confirmLabel="Ya, batalkan"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    expect(onCancel).not.toHaveBeenCalled();
    expect(timing).toHaveBeenCalledWith(-1, {
      duration: 140,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(-134, {
      duration: 260,
      easing: exitEasing,
    });
    expect(tunda).toHaveBeenCalledWith(100, -134);
    expect(tunda).toHaveBeenCalledWith(180, 300);
    expect(tunda).toHaveBeenCalledWith(360, 0);
  });

  it('ditutup dari luar saat sedang keluar lewat Ya tidak menjalankan jalur Tidak', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const onCancel = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Cari driver lain?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Ya'));

    pohon.rerender(
      <ConfirmSheet
        visible={false}
        title="Cari driver lain?"
        message="Yakin?"
        confirmLabel="Ya"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    // Motor tidak berbalik dan tidak geser ke kiri, jadi jalur Tidak tidak jalan.
    expect(timing).not.toHaveBeenCalledWith(-1, expect.anything());
    expect(timing).not.toHaveBeenCalledWith(-134, expect.anything());
    expect(tunda).not.toHaveBeenCalledWith(100, expect.anything());
    expect(tunda).not.toHaveBeenCalledWith(180, expect.anything());
    expect(tunda).not.toHaveBeenCalledWith(360, expect.anything());

    // Target geser tetap ke kanan.
    expect(timing).toHaveBeenCalledWith(348, {
      duration: 260,
      easing: exitEasing,
    });
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('orang di lembar mengangguk setelah motornya berhenti', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const pohon = render(lembar());

    ukur(pohon);

    expect(timing).toHaveBeenCalledWith(4, {
      duration: 152,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(-1.5, {
      duration: 121.6,
      easing: standardEasing,
    });
    expect(tunda).toHaveBeenCalledWith(510, expect.anything());
  });

  it('dengan kurangi gerakan orang di lembar tidak mengangguk', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const timing = jest.spyOn(reanimated, 'withTiming');
    const pohon = render(lembar());

    ukur(pohon);

    expect(timing).not.toHaveBeenCalledWith(4, expect.anything());
    expect(timing).not.toHaveBeenCalledWith(-1.5, expect.anything());
  });

  it('gambar orang menerima nilai condong', () => {
    const pohon = render(lembar());

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.condong).toBeDefined();
    expect(gambar.props.condong?.value).toBe(0);
  });
});

interface OpsiDriver {
  onConfirm?: () => void;
  onCancel?: () => void;
  bukaBagasi?: boolean;
}

/** Lembar konfirmasi untuk orang yang jadi driver. */
function lembarDriver({
  onConfirm = jest.fn(),
  onCancel = jest.fn(),
  bukaBagasi = false,
}: OpsiDriver = {}): React.JSX.Element {
  return (
    <ConfirmSheet
      visible
      title="Mulai antar?"
      message="Pastikan barangnya sudah kamu bawa."
      confirmLabel="Ya, mulai antar"
      peran="driver"
      bukaBagasi={bukaBagasi}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

describe('ConfirmSheet untuk driver', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('tanpa peran, gambar orang tidak menerima nilai lambaian dan bagasi', () => {
    const pohon = render(lembar());

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.lengan).toBeUndefined();
    expect(gambar.props.tangan).toBeUndefined();
    expect(gambar.props.badan).toBeUndefined();
    expect(gambar.props.tutup).toBeUndefined();
    expect(gambar.props.orang).toBeUndefined();
    expect(pohon.UNSAFE_queryByType(PengendaraJalan)).toBeNull();
  });

  it('peran driver memberi nilai lambaian dan bagasi ke gambar orang', () => {
    const pohon = render(lembarDriver());

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.lengan).toBeDefined();
    expect(gambar.props.tangan).toBeDefined();
    expect(gambar.props.badan).toBeDefined();
    expect(gambar.props.tutup).toBeDefined();
    expect(gambar.props.orang).toBeDefined();
    expect(pohon.UNSAFE_queryByType(PengendaraJalan)).not.toBeNull();
  });

  it('peran driver menggambar lengan lambai di depan helm', () => {
    const pohon = render(lembarDriver());

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.lenganDiDepan).toBe(true);
  });

  it('tanpa peran, lengan lambai tidak digambar di depan helm', () => {
    const pohon = render(lembar());

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.lenganDiDepan).toBeUndefined();
  });

  it('peran driver tanpa bagasi, Ya memanggil onConfirm sekali lalu lembar dilepas', () => {
    const onConfirm = jest.fn();
    const pohon = render(lembarDriver({ onConfirm }));
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Ya, mulai antar'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('peran customer dengan bagasi, Ya tetap membuat motor jalan ke kanan', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const onConfirm = jest.fn();
    const pohon = render(
      <ConfirmSheet
        visible
        title="Mulai antar?"
        message="Yakin?"
        confirmLabel="Ya, mulai antar"
        bukaBagasi
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );
    ukur(pohon);
    timing.mockClear();

    fireEvent.press(pohon.getByLabelText('Ya, mulai antar'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(timing).toHaveBeenCalledWith(348, {
      duration: 260,
      easing: exitEasing,
    });
    expect(timing).not.toHaveBeenCalledWith(-75, expect.anything());
  });

  it('driver dengan bagasi, Ya membuka bagasi lalu motornya jalan ke kanan', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const pohon = render(lembarDriver({ bukaBagasi: true }));
    ukur(pohon);
    timing.mockClear();
    tunda.mockClear();

    fireEvent.press(pohon.getByLabelText('Ya, mulai antar'));

    // Bagasi terbuka, ditahan sebentar, lalu ditutup lagi.
    expect(timing).toHaveBeenCalledWith(-75, {
      duration: 160,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(-75, {
      duration: 100,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(0, {
      duration: 140,
      easing: standardEasing,
    });
    // Motornya jalan ke kanan, lembar turun, lalu latar pudar.
    expect(tunda).toHaveBeenCalledWith(420, 348);
    expect(tunda).toHaveBeenCalledWith(540, 300);
    expect(tunda).toHaveBeenCalledWith(700, 0);
  });

  it('driver, Tidak membuat orang turun dari motor lalu jalan kaki ke kiri', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const onCancel = jest.fn();
    const pohon = render(lembarDriver({ onCancel }));
    ukur(pohon);
    timing.mockClear();
    tunda.mockClear();

    fireEvent.press(pohon.getByLabelText('Tidak'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
    // Motornya tidak berbalik dan tidak bergeser ke kiri.
    expect(timing).not.toHaveBeenCalledWith(-1, expect.anything());
    expect(timing).not.toHaveBeenCalledWith(-134, expect.anything());
    // Orangnya pudar dari motor dan sosoknya muncul.
    expect(timing).toHaveBeenCalledWith(0, {
      duration: 140,
      easing: standardEasing,
    });
    expect(timing).toHaveBeenCalledWith(1, {
      duration: 140,
      easing: standardEasing,
    });
    // Orangnya jalan kaki ke kiri.
    expect(timing).toHaveBeenCalledWith(1, {
      duration: 900,
      easing: reanimated.Easing.linear,
    });
    expect(tunda).toHaveBeenCalledWith(100, 1);
    expect(tunda).toHaveBeenCalledWith(450, 300);
    expect(tunda).toHaveBeenCalledWith(650, 0);
  });

  it('driver, ketuk latar memanggil onCancel sekali lalu lembar dilepas', () => {
    const onCancel = jest.fn();
    const pohon = render(lembarDriver({ onCancel }));
    ukur(pohon);

    fireEvent.press(pohon.getByTestId('latar-lembar'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('driver, tombol kembali Android memanggil onCancel sekali lalu lembar dilepas', () => {
    const onCancel = jest.fn();
    const pohon = render(lembarDriver({ onCancel }));
    ukur(pohon);

    fireEvent(pohon.UNSAFE_getByType(Modal), 'requestClose');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('driver, ketukan kedua setelah pilihan pertama diabaikan', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const pohon = render(lembarDriver({ onConfirm, onCancel }));
    ukur(pohon);

    const tombolYa = pohon.getByLabelText('Ya, mulai antar');
    const tombolTidak = pohon.getByLabelText('Tidak');
    const latar = pohon.getByTestId('latar-lembar');

    fireEvent.press(tombolYa);
    fireEvent.press(tombolTidak);
    fireEvent.press(latar);

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('driver dengan kurangi gerakan melepas lembar langsung dan tidak melambai', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const onConfirm = jest.fn();
    const pohon = render(lembarDriver({ onConfirm }));
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Ya, mulai antar'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
    expect(ulang).not.toHaveBeenCalled();
  });

  it('driver, orang melambai setelah motornya berhenti', () => {
    jest.useFakeTimers();
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const pohon = render(lembarDriver());
    ukur(pohon);

    expect(ulang).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(700);
    });

    expect(ulang).toHaveBeenCalled();
  });

  it('driver, timer lambaian dibuang saat komponen dilepas', () => {
    jest.useFakeTimers();
    const galat = jest.spyOn(console, 'error').mockImplementation(() => {});
    const pohon = render(lembarDriver());
    ukur(pohon);

    expect(jest.getTimerCount()).toBeGreaterThan(0);

    pohon.unmount();

    expect(jest.getTimerCount()).toBe(0);

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    const peringatan = galat.mock.calls.filter((baris) =>
      String(baris[0]).includes('not wrapped in act'),
    );
    expect(peringatan).toHaveLength(0);
  });
});

interface OpsiAdegan {
  adegan?: AdeganDriver;
  peran?: 'customer' | 'driver';
  onConfirm?: () => void;
  onCancel?: () => void;
  onMulaiKeluar?: () => void;
}

/** Lembar konfirmasi dengan adegan driver. */
function lembarAdegan({
  adegan = 'hitungUang',
  peran = 'driver',
  onConfirm = jest.fn(),
  onCancel = jest.fn(),
  onMulaiKeluar = jest.fn(),
}: OpsiAdegan = {}): React.JSX.Element {
  return (
    <ConfirmSheet
      visible
      title="Terima pembayaran?"
      message="Pastikan uangnya sudah kamu terima."
      confirmLabel="Ya, sudah terima"
      peran={peran}
      adegan={adegan}
      onConfirm={onConfirm}
      onCancel={onCancel}
      onMulaiKeluar={onMulaiKeluar}
    />
  );
}

describe('ConfirmSheet dengan adegan driver', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('customer dengan adegan tidak menggambar sosok driver', () => {
    const pohon = render(lembarAdegan({ peran: 'customer' }));

    expect(pohon.UNSAFE_queryByType(SosokDriver)).toBeNull();

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.lengan).toBeUndefined();
    expect(gambar.props.tutup).toBeUndefined();
    expect(gambar.props.orang).toBeUndefined();
  });

  it('driver dengan adegan menggambar sosok driver, bukan PengendaraJalan', () => {
    const pohon = render(lembarAdegan());

    expect(pohon.UNSAFE_queryByType(SosokDriver)).not.toBeNull();
    expect(pohon.UNSAFE_queryByType(PengendaraJalan)).toBeNull();

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.orang).toBeDefined();
    expect(gambar.props.tutup).toBeDefined();
  });

  it('adegan hitungUang membuat orangnya turun dari motor', () => {
    const pohon = render(lembarAdegan({ adegan: 'hitungUang' }));
    ukur(pohon);

    const keadaan = keadaanSosok('hitungUang', BATAS_WAKTU_BUKA, 0, KELUAR_BELUM);
    expect(keadaan.orang).toBe(0);

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.orang?.value).toBe(keadaan.orang);
  });

  it('adegan hore membuka bagasi', () => {
    const pohon = render(lembarAdegan({ adegan: 'hore' }));
    ukur(pohon);

    const keadaan = keadaanSosok('hore', BATAS_WAKTU_BUKA, 0, KELUAR_BELUM);
    expect(keadaan.tutup).toBe(-75);

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.tutup?.value).toBe(keadaan.tutup);
  });

  it('adegan menghitung waktu bukanya dengan jam yang berjalan lurus', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const pohon = render(lembarAdegan());
    ukur(pohon);

    expect(timing).toHaveBeenCalledWith(BATAS_WAKTU_BUKA, {
      duration: BATAS_WAKTU_BUKA,
      easing: reanimated.Easing.linear,
    });
  });

  it('tanpa adegan, driver biasa tidak menghitung waktu bukanya', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const pohon = render(lembarDriver());
    ukur(pohon);

    expect(timing).not.toHaveBeenCalledWith(BATAS_WAKTU_BUKA, expect.anything());
  });

  it('tanpa adegan, customer tidak menghitung waktu bukanya', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const pohon = render(lembar());
    ukur(pohon);

    expect(timing).not.toHaveBeenCalledWith(BATAS_WAKTU_BUKA, expect.anything());
  });

  it('adegan, Ya memanggil onConfirm dan onMulaiKeluar sekali lalu lembar dilepas', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const onConfirm = jest.fn();
    const onMulaiKeluar = jest.fn();
    const pohon = render(lembarAdegan({ onConfirm, onMulaiKeluar }));
    ukur(pohon);
    timing.mockClear();
    tunda.mockClear();

    fireEvent.press(pohon.getByLabelText('Ya, sudah terima'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onMulaiKeluar).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();

    // Motornya diam di tempat, jadi tidak jalan ke kanan.
    expect(timing).not.toHaveBeenCalledWith(348, expect.anything());

    // Lembar turun dan latar pudar, jeda diambil dari adegan.
    expect(tunda).toHaveBeenCalledWith(
      JEDA_YA_ADEGAN.hitungUang.lembar,
      expect.anything(),
    );
    expect(tunda).toHaveBeenCalledWith(
      JEDA_YA_ADEGAN.hitungUang.latar,
      expect.anything(),
    );
  });

  it('adegan, Tidak memanggil onCancel sekali lalu lembar dilepas', () => {
    const onCancel = jest.fn();
    const pohon = render(lembarAdegan({ onCancel }));
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Tidak'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('adegan, Tidak memendekkan garis biru sesuai jalan sosoknya', () => {
    jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);
    const pohon = render(lembarAdegan());
    ukur(pohon);

    fireEvent.press(pohon.getByLabelText('Tidak'));
    pohon.rerender(lembarAdegan());

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('garis-biru', { includeHiddenElements: true }).props
        .style,
    );
    const keadaan = keadaanSosok(
      'hitungUang',
      BATAS_WAKTU_BUKA,
      LAMA_WAKTU_KELUAR,
      KELUAR_TIDAK,
    );
    expect(gaya.transform[0].translateX).toBeCloseTo(
      keadaan.geserGaris * UKURAN_RIDER.skala,
      2,
    );
  });

  it('adegan, ketukan kedua setelah pilihan pertama diabaikan', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const pohon = render(lembarAdegan({ onConfirm, onCancel }));
    ukur(pohon);

    const tombolYa = pohon.getByLabelText('Ya, sudah terima');
    const tombolTidak = pohon.getByLabelText('Tidak');
    const latar = pohon.getByTestId('latar-lembar');

    fireEvent.press(tombolYa);
    fireEvent.press(tombolTidak);
    fireEvent.press(latar);

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('adegan, ketuk latar memanggil onCancel sekali lalu lembar dilepas', () => {
    const onCancel = jest.fn();
    const pohon = render(lembarAdegan({ onCancel }));
    ukur(pohon);

    fireEvent.press(pohon.getByTestId('latar-lembar'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('adegan, tombol kembali Android memanggil onCancel sekali lalu lembar dilepas', () => {
    const onCancel = jest.fn();
    const pohon = render(lembarAdegan({ onCancel }));
    ukur(pohon);

    fireEvent(pohon.UNSAFE_getByType(Modal), 'requestClose');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('adegan dengan kurangi gerakan melepas lembar langsung dan orangnya tetap duduk', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const pohon = render(lembarAdegan());
    ukur(pohon);

    const gambar = pohon.UNSAFE_getByType(RiderArt);
    expect(gambar.props.orang?.value).toBe(1);

    fireEvent.press(pohon.getByLabelText('Ya, sudah terima'));

    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
    expect(ulang).not.toHaveBeenCalled();
  });

  it('adegan hore melambai setelah motornya berhenti', () => {
    jest.useFakeTimers();
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const pohon = render(lembarAdegan({ adegan: 'hore' }));
    ukur(pohon);

    expect(ulang).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(700);
    });

    expect(ulang).toHaveBeenCalled();
  });

  it('adegan hitungUang tidak melambai', () => {
    jest.useFakeTimers();
    const ulang = jest.spyOn(reanimated, 'withRepeat');
    const pohon = render(lembarAdegan({ adegan: 'hitungUang' }));
    ukur(pohon);

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(ulang).not.toHaveBeenCalled();
  });

  it('adegan, timer lambaian dibuang saat komponen dilepas', () => {
    jest.useFakeTimers();
    const galat = jest.spyOn(console, 'error').mockImplementation(() => {});
    const pohon = render(lembarAdegan({ adegan: 'hore' }));
    ukur(pohon);

    expect(jest.getTimerCount()).toBeGreaterThan(0);

    pohon.unmount();

    expect(jest.getTimerCount()).toBe(0);

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    const peringatan = galat.mock.calls.filter((baris) =>
      String(baris[0]).includes('not wrapped in act'),
    );
    expect(peringatan).toHaveLength(0);
  });
});
