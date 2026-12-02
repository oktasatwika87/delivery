/**
 * Tes kartu ringkas rincian.
 *
 * Kartu ringkas cuma menampilkan jumlah barang dan total. Diketuk, kartu ini
 * membuka struk rincian. Kalau tunainya sudah diterima, stempel lunas kecil
 * ada di atas kartu.
 */

import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';

import { RincianRingkas } from './RincianRingkas';
import type { RincianRingkasProps } from './RincianRingkas';
import * as presets from '../components/motion/presets';
import { ThemeProvider } from '../theme/ThemeProvider';
import { formatCurrency } from '../formatCurrency';

const TOTAL = formatCurrency(23000, 'IDR');

function elemen(ubah: Partial<RincianRingkasProps> = {}): React.JSX.Element {
  return (
    <ThemeProvider name="terang">
      <RincianRingkas
        jumlahBarang={1}
        total={TOTAL}
        lunas={false}
        onBuka={jest.fn()}
        {...ubah}
      />
    </ThemeProvider>
  );
}

describe('RincianRingkas', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('kartu ringkas: judul, jumlah barang, total, dan label pembaca layar', () => {
    const pohon = render(elemen());
    const kartu = within(pohon.getByTestId('rincian-ringkas'));

    expect(kartu.getByText('Rincian')).toBeTruthy();
    expect(kartu.getByText('1 barang')).toBeTruthy();
    expect(kartu.getByText(TOTAL)).toBeTruthy();
    expect(pohon.getByTestId('rincian-ringkas').props.accessibilityLabel).toBe(
      `Rincian, 1 barang, total ${TOTAL}`,
    );
    expect(pohon.getByTestId('rincian-ringkas').props.accessibilityHint).toBe(
      'Membuka struk',
    );
  });

  it('belum lunas: tidak ada stempel kecil', () => {
    const pohon = render(elemen());

    expect(
      pohon.queryByTestId('stempel-kecil', { includeHiddenElements: true }),
    ).toBeNull();
  });

  it('lunas: label pembaca layar menambah lunas dan stempel kecil muncul', () => {
    const pohon = render(elemen({ lunas: true }));

    expect(pohon.getByTestId('rincian-ringkas').props.accessibilityLabel).toBe(
      `Rincian, 1 barang, total ${TOTAL}, lunas`,
    );
    expect(
      pohon.getByTestId('stempel-kecil', { includeHiddenElements: true }),
    ).toBeTruthy();
  });

  it('diketuk: aksi buka dipanggil', () => {
    const onBuka = jest.fn();
    const pohon = render(elemen({ onBuka }));

    fireEvent.press(pohon.getByTestId('rincian-ringkas'));

    expect(onBuka).toHaveBeenCalledTimes(1);
  });

  it('lunas sejak awal: stempel tidak bergerak', () => {
    const deret = jest.spyOn(presets, 'deretTitik');

    render(elemen({ lunas: true }));

    expect(deret).not.toHaveBeenCalled();
  });

  it('lunas belakangan: stempel jatuh dan kartu terdorong', () => {
    const deret = jest.spyOn(presets, 'deretTitik');

    const pohon = render(elemen());
    expect(deret).not.toHaveBeenCalled();

    pohon.rerender(elemen({ lunas: true }));

    expect(deret).toHaveBeenCalledWith(
      presets.TITIK_STEMPEL_SKALA,
      420,
      expect.anything(),
    );
    expect(deret).toHaveBeenCalledWith(
      presets.titikDentum(1),
      260,
      expect.anything(),
    );
  });
});
