/**
 * Tes struk rincian.
 *
 * Struk naik dari bawah layar di atas latar yang redup, lalu isinya terbuka
 * dari atas ke bawah seperti kertas yang dicetak, dan keluar lagi ke bawah.
 */

import React from 'react';
import { Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { fireEvent, render, within } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { Path } from 'react-native-svg';
import type { Order } from '@delivery/shared';

import { StrukRincian, TITIK_TENGAH, jalurGerigi, jumlahGigi } from './StrukRincian';
import type { StrukRincianProps } from './StrukRincian';
import type { CustomerTrackView } from './customerTrackView';
import { SPASI_TAK_PUTUS, TANDA_KALI } from './isiStruk';
import * as presets from '../components/motion/presets';
import { ThemeProvider } from '../theme/ThemeProvider';
import { formatCurrency } from '../formatCurrency';
import { motion } from '../theme/tokens';

const ORDER: Order = {
  id: '12345678-0000-0000-0000-000000000000',
  customerId: 'customer-1',
  status: 'OUT_FOR_DELIVERY',
  items: [
    {
      id: 'item-1',
      productId: 'produk-1',
      name: 'Mie Goreng',
      quantity: 2,
      unitPriceCents: 23000,
    },
    {
      id: 'item-2',
      productId: 'produk-2',
      name: 'Nasi Goreng',
      quantity: 1,
      unitPriceCents: 20000,
    },
  ],
  deliveryAddress: {
    recipientName: 'Budi Santoso',
    phone: '081234567890',
    street: 'Jl. Merdeka No. 1',
    city: 'Denpasar',
    postalCode: '80111',
  },
  totalCents: 66000,
  currency: 'IDR',
  notes: 'Tolong dibungkus rapi',
  createdAt: '2026-08-30T00:00:00.000Z',
  updatedAt: '2026-08-30T00:00:00.000Z',
  version: 1,
};

/** Waktu uji, dibuat dari waktu lokal supaya tidak bergantung zona waktu. */
const WAKTU = new Date(2026, 11, 2, 14, 32);
const SEKARANG = WAKTU.getTime();
/** Waktu tunerima tunai, dalam ISO 8601 seperti yang dikirim server. */
const DITERIMA = WAKTU.toISOString();

function tampilan(ubah: Partial<CustomerTrackView> = {}): CustomerTrackView {
  return {
    statusTampil: 'perjalanan',
    langkah: 3,
    judul: 'Driver sedang menuju alamat Anda',
    jamDibuat: '14.32',
    barisOrang: 'driver',
    bolehChat: true,
    kotakTunai: 'siapkan',
    bolehCariDriverLain: false,
    bannerTerputus: null,
    bannerLepas: null,
    bannerHpDriver: null,
    ...ubah,
  };
}

/** Order yang pembayarannya sudah tertangkap, jadi tunainya sudah diterima. */
function orderLunas(): Order {
  return {
    ...ORDER,
    payment: { method: 'CASH', status: 'CAPTURED', collectedAt: DITERIMA },
  };
}

function elemen(ubah: Partial<StrukRincianProps> = {}): React.JSX.Element {
  return (
    <ThemeProvider name="terang">
      <StrukRincian
        visible
        order={ORDER}
        view={tampilan()}
        onTutup={jest.fn()}
        {...ubah}
      />
    </ThemeProvider>
  );
}

describe('StrukRincian', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(SEKARANG);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('belum terlihat: tidak ada Modal yang dipasang', () => {
    const pohon = render(elemen({ visible: false }));

    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('terlihat: struk berisi judul, nomor jam, barang, subtotal, total, pil, dan catatan', () => {
    const pohon = render(elemen());

    expect(pohon.getByText('Rincian')).toBeTruthy();
    expect(pohon.getByText(`#12345678 ${TITIK_TENGAH} 14.32`)).toBeTruthy();
    expect(pohon.getByText('Mie Goreng')).toBeTruthy();
    expect(pohon.getByText(formatCurrency(46000, 'IDR'))).toBeTruthy();
    expect(
      pohon.getByText(
        `2${SPASI_TAK_PUTUS}${TANDA_KALI}${SPASI_TAK_PUTUS}` +
          formatCurrency(23000, 'IDR'),
      ),
    ).toBeTruthy();
    expect(pohon.getByText('Nasi Goreng')).toBeTruthy();
    expect(pohon.getByText('Subtotal')).toBeTruthy();
    expect(pohon.getByText('Total')).toBeTruthy();
    expect(pohon.getByText('Tunai ke driver')).toBeTruthy();
    expect(pohon.getByText('Tolong dibungkus rapi')).toBeTruthy();
  });

  it('order dibatalkan: tidak ada baris Bayar', () => {
    const pohon = render(elemen({ view: tampilan({ kotakTunai: null }) }));

    expect(pohon.queryByText('Bayar')).toBeNull();
    expect(pohon.queryByText('Tunai ke driver')).toBeNull();
  });

  it('lunas waktu dibuka: pil Tunai diterima dan stempel besar muncul tanpa gerak', () => {
    const deret = jest.spyOn(presets, 'deretTitik');

    const pohon = render(
      elemen({
        order: orderLunas(),
        view: tampilan({ kotakTunai: 'diterima' }),
      }),
    );

    expect(pohon.getByText('Tunai diterima')).toBeTruthy();
    expect(
      pohon.getByTestId('stempel-besar', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(
      pohon.getByTestId('stempel-jam', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(deret).not.toHaveBeenCalled();
  });

  it('belum lunas waktu dibuka lalu jadi lunas: stempel besar muncul dan jatuh dengan rem', () => {
    const deret = jest.spyOn(presets, 'deretTitik');
    const onTutup = jest.fn();

    const pohon = render(elemen({ onTutup }));
    expect(
      pohon.queryByTestId('stempel-besar', { includeHiddenElements: true }),
    ).toBeNull();

    pohon.rerender(
      elemen({
        onTutup,
        order: orderLunas(),
        view: tampilan({ kotakTunai: 'diterima' }),
      }),
    );

    expect(
      pohon.getByTestId('stempel-besar', { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(deret).toHaveBeenCalledWith(
      presets.TITIK_STEMPEL_SKALA,
      420,
      expect.anything(),
    );
    expect(deret).toHaveBeenCalledWith(
      presets.titikDentum(2),
      260,
      expect.anything(),
    );
  });

  it('tombol tutup, ketuk latar, tombol kembali, dan escape memanggil onTutup', () => {
    const onTutup = jest.fn();
    const pohon = render(elemen({ onTutup }));

    fireEvent.press(pohon.getByTestId('tombol-tutup-struk'));
    expect(onTutup).toHaveBeenCalledTimes(1);

    fireEvent.press(pohon.getByTestId('latar-struk'));
    expect(onTutup).toHaveBeenCalledTimes(2);

    fireEvent(pohon.UNSAFE_getByType(Modal), 'requestClose');
    expect(onTutup).toHaveBeenCalledTimes(3);

    fireEvent(pohon.getByTestId('kolom-struk'), 'accessibilityEscape');
    expect(onTutup).toHaveBeenCalledTimes(4);
  });

  it('sesudah ditutup dari luar: Modal dilepas setelah gerak keluar selesai', () => {
    const onTutup = jest.fn();
    const pohon = render(elemen({ onTutup }));
    expect(pohon.UNSAFE_queryByType(Modal)).not.toBeNull();

    pohon.rerender(elemen({ onTutup, visible: false }));

    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('keluar: kolom turun ke bawah layar lalu struk dilepas', () => {
    const onTutup = jest.fn();
    const waktu = jest.spyOn(reanimated, 'withTiming');

    const pohon = render(elemen({ onTutup }));
    waktu.mockClear();

    pohon.rerender(elemen({ onTutup, visible: false }));

    expect(waktu).toHaveBeenCalledWith(useWindowDimensions().height, {
      duration: motion.duration.exit,
      easing: presets.exitEasing,
    });
    expect(pohon.UNSAFE_queryByType(Modal)).toBeNull();
  });

  it('kolom struk mulai dari bawah layar lalu naik ke tempatnya', () => {
    const waktu = jest.spyOn(reanimated, 'withTiming');

    const pohon = render(elemen());

    const kolom = StyleSheet.flatten(
      pohon.getByTestId('kolom-struk').props.style,
    );
    expect(kolom.transform).toEqual([{ translateY: useWindowDimensions().height }]);
    expect(waktu).toHaveBeenCalledWith(0, {
      duration: motion.duration.lembarNaik,
      easing: presets.standardEasing,
    });
  });

  it('kolom struk tidak punya animasi opasitas', () => {
    const pohon = render(elemen());

    const kolom = StyleSheet.flatten(
      pohon.getByTestId('kolom-struk').props.style,
    );
    expect(kolom.opacity).toBeUndefined();
  });

  it('penutup cetak menyingkir dengan kecepatan tetap', () => {
    const tunda = jest.spyOn(reanimated, 'withDelay');
    const waktu = jest.spyOn(reanimated, 'withTiming');

    render(elemen());

    expect(tunda).toHaveBeenCalledWith(360, expect.anything());
    expect(waktu).toHaveBeenCalledWith(0, {
      duration: motion.duration.cetak,
      easing: reanimated.Easing.linear,
    });
  });

  it('baris dan garis struk langsung tampil tanpa gerak sendiri', () => {
    const pohon = render(elemen());

    const baris = StyleSheet.flatten(
      pohon.getAllByTestId('baris-cetak')[0].props.style,
    );
    expect(baris.opacity).toBe(1);

    const garis = StyleSheet.flatten(
      pohon.getAllByTestId('garis-cetak')[0].props.style,
    );
    expect(garis.transform).toEqual([{ scaleX: 1 }]);
  });

  it('penutup cetak menempel di bawah', () => {
    const pohon = render(elemen());

    const penutup = StyleSheet.flatten(
      pohon.getByTestId('penutup-cetak').props.style,
    );
    expect(penutup.transformOrigin).toBe('bottom');
  });

  it('tepi kertas bergerigi diukur dari lebar kertas', () => {
    const pohon = render(elemen());
    expect(pohon.queryByTestId('gerigi-struk')).toBeNull();

    fireEvent(pohon.getByTestId('kertas-struk'), 'layout', {
      nativeEvent: { layout: { width: 312, height: 400, x: 0, y: 0 } },
    });

    const gerigi = pohon.getByTestId('gerigi-struk');
    const gigi = jumlahGigi(312);
    expect(gerigi.props.width).toBe(312);
    expect(gerigi.props.viewBox).toBe(`0 0 ${12 * gigi} 8`);
    expect(gerigi.props.preserveAspectRatio).toBe('none');
    expect(within(gerigi).UNSAFE_getByType(Path).props.d).toBe(jalurGerigi(gigi));
  });

  it('kurangi gerakan: penutup langsung tertutup dan baris langsung terlihat', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);

    const pohon = render(elemen());

    const penutup = StyleSheet.flatten(
      pohon.getByTestId('penutup-cetak').props.style,
    );
    expect(penutup.transform).toEqual([{ scaleY: 0 }]);

    const baris = StyleSheet.flatten(
      pohon.getAllByTestId('baris-cetak')[0].props.style,
    );
    expect(baris.opacity).toBe(1);
  });

  it('latar disembunyikan dari pembaca layar dan judul jadi kepala', () => {
    const pohon = render(elemen());

    const latar = pohon.getByTestId('latar-struk');
    expect(latar.props.accessible).toBe(false);
    expect(latar.props.importantForAccessibility).toBe('no');
    expect(pohon.getByText('Rincian').props.accessibilityRole).toBe('header');
  });

  it('lunas: stempel besar di kiri nominal atau pil setelah keduanya diukur', () => {
    const pohon = render(
      elemen({
        order: orderLunas(),
        view: tampilan({ kotakTunai: 'diterima' }),
      }),
    );

    let gaya = StyleSheet.flatten(
      pohon.getByTestId('tempat-stempel-besar', {
        includeHiddenElements: true,
      }).props.style,
    );
    expect(gaya.opacity).toBe(0);

    fireEvent(pohon.getByTestId('nominal-total'), 'layout', {
      nativeEvent: { layout: { width: 110, height: 26, x: 0, y: 0 } },
    });
    fireEvent(pohon.getByTestId('pil-bayar'), 'layout', {
      nativeEvent: { layout: { width: 145, height: 28, x: 0, y: 0 } },
    });

    gaya = StyleSheet.flatten(
      pohon.getByTestId('tempat-stempel-besar', {
        includeHiddenElements: true,
      }).props.style,
    );
    expect(gaya.opacity).toBe(1);
    expect(gaya.right).toBe(153);
    expect(gaya.top).toBe(0);
    expect(gaya.bottom).toBe(0);
    expect(gaya.position).toBe('absolute');
  });

  it('lunas: nominal yang lebih lebar dari pil menentukan jarak stempel', () => {
    const pohon = render(
      elemen({
        order: orderLunas(),
        view: tampilan({ kotakTunai: 'diterima' }),
      }),
    );

    fireEvent(pohon.getByTestId('nominal-total'), 'layout', {
      nativeEvent: { layout: { width: 180, height: 26, x: 0, y: 0 } },
    });
    fireEvent(pohon.getByTestId('pil-bayar'), 'layout', {
      nativeEvent: { layout: { width: 145, height: 28, x: 0, y: 0 } },
    });

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('tempat-stempel-besar', {
        includeHiddenElements: true,
      }).props.style,
    );
    expect(gaya.right).toBe(188);
  });

  it('lunas belakangan: lebar pil yang baru masuk menggeser stempel', () => {
    const pohon = render(elemen());

    fireEvent(pohon.getByTestId('nominal-total'), 'layout', {
      nativeEvent: { layout: { width: 110, height: 26, x: 0, y: 0 } },
    });
    fireEvent(pohon.getByTestId('pil-bayar'), 'layout', {
      nativeEvent: { layout: { width: 150, height: 28, x: 0, y: 0 } },
    });

    pohon.rerender(
      elemen({
        order: orderLunas(),
        view: tampilan({ kotakTunai: 'diterima' }),
      }),
    );

    let gaya = StyleSheet.flatten(
      pohon.getByTestId('tempat-stempel-besar', {
        includeHiddenElements: true,
      }).props.style,
    );
    expect(gaya.right).toBe(158);
    expect(gaya.opacity).toBe(1);

    fireEvent(pohon.getByTestId('pil-bayar'), 'layout', {
      nativeEvent: { layout: { width: 140, height: 28, x: 0, y: 0 } },
    });

    gaya = StyleSheet.flatten(
      pohon.getByTestId('tempat-stempel-besar', {
        includeHiddenElements: true,
      }).props.style,
    );
    expect(gaya.right).toBe(148);
  });

  it('lunas: tempat stempel jadi anak pertama blok bayar', () => {
    const pohon = render(
      elemen({
        order: orderLunas(),
        view: tampilan({ kotakTunai: 'diterima' }),
      }),
    );

    const anak = pohon.getByTestId('blok-bayar').props.children;
    expect(anak[0].props.testID).toBe('tempat-stempel-besar');
  });

  it('belum lunas: tidak ada tempat stempel besar', () => {
    const pohon = render(elemen());

    expect(
      pohon.queryByTestId('tempat-stempel-besar', {
        includeHiddenElements: true,
      }),
    ).toBeNull();
  });
});

describe('jumlahGigi', () => {
  it('jumlah gigi mengikuti lebar kertas dan tidak pernah kosong', () => {
    expect(jumlahGigi(0)).toBe(1);
    expect(jumlahGigi(5)).toBe(1);
    expect(jumlahGigi(312)).toBe(26);
    expect(jumlahGigi(318)).toBe(27);
  });
});

describe('jalurGerigi', () => {
  it('jalur gigi segitiga turun di bawah tepi kertas', () => {
    expect(jalurGerigi(2)).toBe('M0 0 L6 8 L12 0 L18 8 L24 0 Z');
  });
});
