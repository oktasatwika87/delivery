/**
 * Tes komponen CashBox.
 *
 * Kotak tunai punya tiga bentuk, tagih, siapkan, dan diterima. Isinya berganti
 * di tempat waktu bentuknya berubah.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, within } from '@testing-library/react-native';
import { Circle, Path } from 'react-native-svg';
import * as reanimated from 'react-native-reanimated';

import { CashBox, type CashBoxVariant } from './CashBox';
import { DrawnStroke } from './motion/DrawnPath';
import { InitialWindowProvider } from './motion/InitialWindow';
import { Icon } from '../theme/Icon';
import { ThemeProvider } from '../theme/ThemeProvider';
import { iconPaths } from '../theme/icons';
import { themes, size, space } from '../theme/tokens';

const JUMLAH = 'Rp 25.000';

function kotak(variant: CashBoxVariant): React.JSX.Element {
  return <CashBox variant={variant} amountText={JUMLAH} />;
}

/** Kotak tunai di dalam tema terang, seperti layar customer. */
function kotakTerang(variant: CashBoxVariant): React.JSX.Element {
  return (
    <ThemeProvider name="terang">
      <CashBox variant={variant} amountText={JUMLAH} />
    </ThemeProvider>
  );
}

type Pohon = ReturnType<typeof render>;

/** Suntik lebar hasil tata letak, karena jest tidak menghitung tata letak. */
function suntikLebar(pohon: Pohon, testID: string, lebar: number): void {
  const elemen = pohon.getByTestId(testID, { includeHiddenElements: true });
  fireEvent(elemen, 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: lebar, height: 20 } },
  });
}

/** Isi semua ukuran yang dipakai untuk menentukan nominal turun atau tidak. */
function suntikUkuran(
  pohon: Pohon,
  lebarBaris: number,
  lebarLabel: number,
  lebarJumlah: number,
): void {
  suntikLebar(pohon, 'baris-teks', lebarBaris);
  suntikLebar(pohon, 'baris-teks-pengukur', lebarLabel);
  suntikLebar(pohon, 'baris-teks-jumlah', lebarJumlah);
}

describe('CashBox', () => {
  it('bentuk tagih menampilkan teks, ikon, dan jumlah', () => {
    const pohon = render(kotak('tagih'));

    const teks = StyleSheet.flatten(pohon.getByText('Tagih tunai ke customer').props.style);
    expect(teks.color).toBe(themes.gelap.textMuted);
    expect(teks.fontFamily).toBe('PlusJakartaSans-Regular');

    const jumlah = StyleSheet.flatten(pohon.getByText(JUMLAH).props.style);
    expect(jumlah.color).toBe(themes.gelap.text);
    expect(jumlah.fontFamily).toBe('PlusJakartaSans-Bold');

    const kotakGaya = StyleSheet.flatten(pohon.getByTestId('kotak-tunai').props.style);
    expect(kotakGaya.backgroundColor).toBe(themes.gelap.surface);
    expect(kotakGaya.borderColor).toBe(themes.gelap.accentLine);

    const path = pohon.UNSAFE_getAllByType(Path);
    expect(path.some((el) => el.props.d === iconPaths.payments.d)).toBe(true);
  });

  it('bentuk diterima menampilkan tanda centang tanpa digambar', () => {
    const pohon = render(kotak('diterima'));

    const teks = StyleSheet.flatten(pohon.getByText('Pembayaran tunai diterima').props.style);
    expect(teks.color).toBe(themes.gelap.text);
    expect(teks.fontFamily).toBe('PlusJakartaSans-Medium');

    const jumlah = StyleSheet.flatten(pohon.getByText(JUMLAH).props.style);
    expect(jumlah.fontFamily).toBe('PlusJakartaSans-SemiBold');

    const kotakGaya = StyleSheet.flatten(pohon.getByTestId('kotak-tunai').props.style);
    expect(kotakGaya.backgroundColor).toBe(themes.gelap.infoWash);
    expect(kotakGaya.borderColor).toBe(themes.gelap.infoLine);

    const lingkaran = pohon.UNSAFE_getAllByType(Circle);
    expect(lingkaran).toHaveLength(1);
    expect(lingkaran[0].props.fill).toBe(themes.gelap.infoFill);
    expect(lingkaran[0].props.r).toBe(11);

    const centang = pohon.UNSAFE_getAllByType(DrawnStroke);
    expect(centang).toHaveLength(1);
    expect(centang[0].props.animate).toBe(false);
  });

  it('kedua bentuk punya label aksesibel', () => {
    const pohon = render(kotak('tagih'));
    expect(pohon.getByLabelText(`Tagih tunai ke customer, ${JUMLAH}`)).toBeTruthy();

    const lain = render(kotak('diterima'));
    expect(lain.getByLabelText(`Pembayaran tunai diterima, ${JUMLAH}`)).toBeTruthy();
  });

  it('pergantian ke diterima menyisakan isi baru saja dan centang digambar', () => {
    const pohon = render(kotak('tagih'));
    pohon.rerender(kotak('diterima'));

    expect(pohon.queryByText('Tagih tunai ke customer')).toBeNull();
    expect(pohon.getByText('Pembayaran tunai diterima')).toBeTruthy();

    const centang = pohon.UNSAFE_getAllByType(DrawnStroke);
    expect(centang).toHaveLength(1);
    expect(centang[0].props.animate).toBe(true);
  });

  it('di dalam jendela awal pergantian tidak menyimpan isi lama', () => {
    const pohon = render(
      <InitialWindowProvider>{kotak('tagih')}</InitialWindowProvider>,
    );
    pohon.rerender(<InitialWindowProvider>{kotak('diterima')}</InitialWindowProvider>);

    expect(pohon.queryByText('Tagih tunai ke customer')).toBeNull();
    expect(pohon.getByText('Pembayaran tunai diterima')).toBeTruthy();

    const centang = pohon.UNSAFE_getAllByType(DrawnStroke);
    expect(centang).toHaveLength(1);
    expect(centang[0].props.animate).toBe(false);
  });

  it('kotak tunai tidak dikunci tinggi, jadi label panjang tidak terpotong', () => {
    const pohon = render(kotak('tagih'));

    const gaya = StyleSheet.flatten(pohon.getByTestId('kotak-tunai').props.style);
    expect(gaya.minHeight).toBe(size.cashbox);
    expect(gaya.paddingVertical).toBe(space[2]);
    expect(gaya.height).toBeUndefined();
  });

  it('isi kotak memakai susunan baris sebelum ukuran lengkap', () => {
    const pohon = render(kotak('tagih'));

    const lapisan = StyleSheet.flatten(pohon.getByTestId('isi-kotak').props.style);
    expect(lapisan.flexDirection).toBe('row');
    expect(lapisan.gap).toBe(space[3]);

    const baris = StyleSheet.flatten(pohon.getByTestId('baris-teks').props.style);
    expect(baris.flexDirection).toBe('row');
    expect(baris.alignItems).toBe('center');
    expect(baris.columnGap).toBe(space[3]);
    expect(baris.flexWrap).toBeUndefined();

    const teks = StyleSheet.flatten(
      pohon.getByText('Tagih tunai ke customer').props.style,
    );
    expect(teks.flexGrow).toBe(1);
    expect(teks.flexShrink).toBe(1);
    expect(teks.flexBasis).toBe('auto');

    const jumlah = StyleSheet.flatten(pohon.getByText(JUMLAH).props.style);
    expect(jumlah.flexShrink).toBe(0);
    expect(pohon.getByText(JUMLAH).props.numberOfLines).toBe(1);
  });

  it('lebar cukup, nominal tetap di samping label', () => {
    const pohon = render(kotak('tagih'));
    suntikUkuran(pohon, 400, 150, 100);

    const baris = StyleSheet.flatten(pohon.getByTestId('baris-teks').props.style);
    expect(baris.flexDirection).toBe('row');

    const isi = within(pohon.getByTestId('baris-teks'));
    expect(isi.getByText('Tagih tunai ke customer')).toBeTruthy();
    expect(isi.getByText(JUMLAH)).toBeTruthy();
  });

  it('lebar tidak cukup, nominal turun ke baris sendiri di bawah label', () => {
    const pohon = render(kotak('tagih'));
    suntikUkuran(pohon, 200, 150, 100);

    const baris = StyleSheet.flatten(pohon.getByTestId('baris-teks').props.style);
    expect(baris.flexDirection).toBe('column');
    expect(baris.alignItems).toBe('flex-start');
    expect(baris.rowGap).toBe(space[2]);

    const isi = within(pohon.getByTestId('baris-teks'));
    expect(isi.getByText('Tagih tunai ke customer')).toBeTruthy();
    expect(isi.getByText(JUMLAH)).toBeTruthy();
  });

  it('ukuran belum lengkap, susunan tetap baris', () => {
    const pohon = render(kotak('tagih'));
    suntikLebar(pohon, 'baris-teks', 200);
    suntikLebar(pohon, 'baris-teks-pengukur', 150);

    const baris = StyleSheet.flatten(pohon.getByTestId('baris-teks').props.style);
    expect(baris.flexDirection).toBe('row');
  });

  it('pengukur tersembunyi tidak terbaca pembaca layar', () => {
    const pohon = render(kotak('tagih'));

    const pengukur = pohon.getByTestId('baris-teks-pengukur', {
      includeHiddenElements: true,
    });
    expect(pengukur.props.accessibilityElementsHidden).toBe(true);
    expect(pengukur.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(pengukur.props.pointerEvents).toBe('none');

    // Label yang terbaca cuma teks yang terlihat, pengukur tidak ikut.
    expect(pohon.queryAllByText('Tagih tunai ke customer')).toHaveLength(1);
  });

  it('label dan nominal ada di baris yang sama, di sebelah ikon', () => {
    const pohon = render(kotak('tagih'));

    const lapisan = within(pohon.getByTestId('isi-kotak'));
    const baris = within(lapisan.getByTestId('baris-teks'));
    expect(baris.getByText('Tagih tunai ke customer')).toBeTruthy();
    expect(baris.getByText(JUMLAH)).toBeTruthy();
  });

  it('isi lama juga pakai baris teks yang sama', () => {
    const tahan = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);

    const pohon = render(kotak('tagih'));
    pohon.rerender(kotak('diterima'));

    expect(
      pohon.getByTestId('isi-kotak-lama', { includeHiddenElements: true }),
    ).toBeTruthy();

    const baris = within(
      pohon.getByTestId('baris-teks-lama', { includeHiddenElements: true }),
    );
    // Labelnya muncul dua kali, yang terlihat dan pengukur tersembunyi.
    expect(
      baris.getAllByText('Tagih tunai ke customer', { includeHiddenElements: true }),
    ).toHaveLength(2);
    expect(
      baris.getAllByText(JUMLAH, { includeHiddenElements: true }),
    ).toHaveLength(1);

    tahan.mockRestore();
  });

  it('pergantian isi tidak memunculkan peringatan console', () => {
    const galat = jest.spyOn(console, 'error');

    const pohon = render(kotak('tagih'));
    pohon.rerender(kotak('diterima'));

    expect(galat).not.toHaveBeenCalled();

    galat.mockRestore();
  });

  it('bentuk siapkan memakai warna aksen untuk isinya', () => {
    const pohon = render(kotakTerang('siapkan'));

    const teks = StyleSheet.flatten(pohon.getByText('Siapkan uang tunai').props.style);
    expect(teks.color).toBe(themes.terang.onAccent);
    expect(teks.fontFamily).toBe('PlusJakartaSans-Medium');
    expect(teks.fontSize).toBe(15);

    const jumlah = StyleSheet.flatten(pohon.getByText(JUMLAH).props.style);
    expect(jumlah.color).toBe(themes.terang.onAccent);
    expect(jumlah.fontFamily).toBe('PlusJakartaSans-Bold');
    expect(jumlah.fontSize).toBe(22);

    const ikon = pohon.UNSAFE_getByType(Icon);
    expect(ikon.props.name).toBe('payments');
    expect(ikon.props.color).toBe(themes.terang.onAccent);
  });

  it('bentuk siapkan memakai warna aksen untuk latar dan tepinya', () => {
    const pohon = render(kotakTerang('siapkan'));

    const gaya = StyleSheet.flatten(pohon.getByTestId('kotak-tunai').props.style);
    expect(gaya.backgroundColor).toBe(themes.terang.accent);
    expect(gaya.borderColor).toBe(themes.terang.accent);
  });

  it('bentuk siapkan punya label aksesibel', () => {
    const pohon = render(kotakTerang('siapkan'));
    expect(pohon.getByLabelText(`Siapkan uang tunai, ${JUMLAH}`)).toBeTruthy();
  });

  it('pergantian dari siapkan ke diterima menggambar centang', () => {
    const pohon = render(kotakTerang('siapkan'));
    pohon.rerender(kotakTerang('diterima'));

    expect(pohon.queryByText('Siapkan uang tunai')).toBeNull();
    expect(pohon.getByText('Pembayaran tunai diterima')).toBeTruthy();

    const centang = pohon.UNSAFE_getAllByType(DrawnStroke);
    expect(centang).toHaveLength(1);
    expect(centang[0].props.animate).toBe(true);
  });

  it('di dalam jendela awal pergantian dari siapkan ke diterima tidak menggambar centang', () => {
    const pohon = render(
      <InitialWindowProvider>{kotakTerang('siapkan')}</InitialWindowProvider>,
    );
    pohon.rerender(
      <InitialWindowProvider>{kotakTerang('diterima')}</InitialWindowProvider>,
    );

    expect(pohon.queryByText('Siapkan uang tunai')).toBeNull();
    expect(pohon.getByText('Pembayaran tunai diterima')).toBeTruthy();

    const centang = pohon.UNSAFE_getAllByType(DrawnStroke);
    expect(centang).toHaveLength(1);
    expect(centang[0].props.animate).toBe(false);
  });

  it('lapisan lama dari bentuk siapkan membawa latar dan tepi bentuk lama', () => {
    const tahan = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);

    const pohon = render(kotakTerang('siapkan'));
    pohon.rerender(kotakTerang('diterima'));

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('isi-kotak-lama', { includeHiddenElements: true }).props
        .style,
    );
    expect(gaya.backgroundColor).toBe(themes.terang.accent);
    expect(gaya.borderColor).toBe(themes.terang.accent);

    tahan.mockRestore();
  });

  it('lapisan lama dari bentuk tagih membawa latar dan tepi bentuk lama', () => {
    const tahan = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);

    const pohon = render(kotakTerang('tagih'));
    pohon.rerender(kotakTerang('diterima'));

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('isi-kotak-lama', { includeHiddenElements: true }).props
        .style,
    );
    expect(gaya.backgroundColor).toBe(themes.terang.surface);
    expect(gaya.borderColor).toBe(themes.terang.accentLine);

    tahan.mockRestore();
  });

  it('isi di lapisan lama tetap sejajar dengan isi baru', () => {
    const tahan = jest
      .spyOn(reanimated, 'withTiming')
      .mockImplementation((nilaiAkhir) => nilaiAkhir);

    const pohon = render(kotakTerang('siapkan'));
    pohon.rerender(kotakTerang('diterima'));

    const gayaLama = StyleSheet.flatten(
      pohon.getByTestId('isi-kotak-lama', { includeHiddenElements: true }).props
        .style,
    );
    const gayaKotak = StyleSheet.flatten(pohon.getByTestId('kotak-tunai').props.style);
    expect(gayaLama.paddingHorizontal).toBe(gayaKotak.paddingHorizontal);
    expect(gayaLama.paddingVertical).toBe(gayaKotak.paddingVertical);
    expect(gayaLama.borderRadius).toBe(gayaKotak.borderRadius);

    tahan.mockRestore();
  });

  it('pergantian dari siapkan tidak memunculkan peringatan console', () => {
    const galat = jest.spyOn(console, 'error');

    const pohon = render(kotakTerang('siapkan'));
    pohon.rerender(kotakTerang('diterima'));

    expect(galat).not.toHaveBeenCalled();

    galat.mockRestore();
  });
});
