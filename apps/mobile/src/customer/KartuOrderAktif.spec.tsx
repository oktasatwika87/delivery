/**
 * Tes kartu order aktif di kepala beranda.
 *
 * Rute di dalam kartu ditiru, jadi tes bisa memeriksa langkah yang
 * diteruskan ke komponen rute tanpa menggambar rute sungguhan.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

const mockRute: { props: Record<string, unknown> | null } = { props: null };

jest.mock('../components/TrackRoute', () => ({
  TrackRoute: (props: Record<string, unknown>) => {
    mockRute.props = props;
    return null;
  },
}));

import { KartuOrderAktif } from './KartuOrderAktif';

const TITIK_TENGAH = '\u00b7';

interface Props {
  orderNumber?: string;
  status?: 'ASSIGNED' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  statusText?: string;
  street?: string | null;
  kotaKodePos?: string;
  langkah?: 1 | 2 | 3 | 4 | null;
  timeText?: string;
  amountText?: string;
  goyang?: boolean;
  denyut?: boolean;
  onPress?: () => void;
}

function renderKartu(ubah: Props = {}): ReturnType<typeof render> & {
  onPress: jest.Mock;
} {
  const onPress = jest.fn();
  const tampilan = render(
    <KartuOrderAktif
      orderNumber="#ABCD1234"
      status={ubah.status ?? 'ASSIGNED'}
      statusText={ubah.statusText ?? 'Mencari driver'}
      street={ubah.street === undefined ? 'Jl. Merdeka 10' : ubah.street}
      kotaKodePos={ubah.kotaKodePos}
      langkah={ubah.langkah === undefined ? 2 : ubah.langkah}
      timeText={ubah.timeText ?? '09.55'}
      amountText={ubah.amountText ?? 'Rp 50.000'}
      goyang={ubah.goyang}
      denyut={ubah.denyut}
      onPress={onPress}
    />,
  );
  return { onPress, ...tampilan };
}

beforeEach(() => {
  mockRute.props = null;
});

describe('KartuOrderAktif', () => {
  it('isi kartu menampilkan label status, jalan, kota, baris order, dan total', () => {
    const { queryByText } = renderKartu({ kotaKodePos: 'Denpasar 80111' });

    expect(queryByText('Mencari driver')).not.toBeNull();
    expect(queryByText('Jl. Merdeka 10')).not.toBeNull();
    expect(queryByText('Denpasar 80111')).not.toBeNull();
    expect(queryByText(`Order #ABCD1234 ${TITIK_TENGAH} 09.55`)).not.toBeNull();
    expect(queryByText('Rp 50.000')).not.toBeNull();
  });

  it('tanpa kota dan kode pos tidak ada baris kedua', () => {
    const { queryByText } = renderKartu();

    expect(queryByText('Jl. Merdeka 10')).not.toBeNull();
    expect(queryByText('Denpasar 80111')).toBeNull();
  });

  it('jalan kosong ditulis sebagai alamat tidak tersedia', () => {
    const { queryByText } = renderKartu({ street: null });

    expect(queryByText('Alamat tidak tersedia')).not.toBeNull();
  });

  it('kartu punya label pembaca layar', () => {
    const { queryByLabelText } = renderKartu({ statusText: 'Dalam perjalanan' });

    expect(
      queryByLabelText('Order aktif, Dalam perjalanan. Buka status order'),
    ).not.toBeNull();
  });

  it('ketuk kartu memanggil onPress', () => {
    const { onPress, queryByLabelText } = renderKartu();

    fireEvent.press(queryByLabelText('Order aktif, Mencari driver. Buka status order'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('rute di dalam kartu menerima langkah order', () => {
    renderKartu({ langkah: 3 });

    expect(mockRute.props).not.toBeNull();
    expect(mockRute.props?.langkah).toBe(3);
  });

  it('rute di dalam kartu menerima jeda datang dan cahaya datang', () => {
    renderKartu();

    expect(mockRute.props?.jedaDatang).toBe(320);
    expect(mockRute.props?.cahayaDatang).toBe(true);
  });

  it('goyang dan denyut diteruskan ke rute', () => {
    renderKartu({ goyang: true, denyut: true });

    expect(mockRute.props?.goyang).toBe(true);
    expect(mockRute.props?.denyut).toBe(true);
  });

  it('tanpa goyang dan denyut, rute meneruskan keduanya apa adanya', () => {
    renderKartu();

    expect(mockRute.props?.goyang).toBeUndefined();
    expect(mockRute.props?.denyut).toBeUndefined();
  });

  it('teks kiri baris bawah boleh menyusut supaya total tidak terpotong', () => {
    const { getByTestId } = renderKartu();

    const gayaTeksKiri = StyleSheet.flatten(getByTestId('baris-order-kartu').props.style);
    const gayaTotal = StyleSheet.flatten(getByTestId('total-kartu').props.style);

    expect(gayaTeksKiri.flexShrink).toBe(1);
    expect(gayaTotal.flexShrink).toBe(0);
  });
});
