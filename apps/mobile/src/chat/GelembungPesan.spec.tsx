/**
 * Tes gelembung pesan chat.
 *
 * Gelembung pesan sendiri digaris putus selama pesan belum terkirim, lalu
 * isinya terisi penuh begitu terkirim.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render, within } from '@testing-library/react-native';

import { GelembungPesan, JALUR_CENTANG } from './GelembungPesan';
import type { KeadaanPesan, PesanChat } from './barisChat';
import { Icon } from '../theme/Icon';
import { themes } from '../theme/tokens';

/** Props centang yang dipakai DrawnPath, supaya tes bisa mengeceknya. */
interface PropsCentang {
  d: string;
  length: number;
  color: string;
  strokeWidth: number;
  animate?: boolean;
  delay?: number;
  viewBox: string;
  width: number;
  height: number;
}

/** Centang yang digambar, supaya tes bisa mengeceknya. */
var mockCentang: PropsCentang[] = [];

jest.mock('../components/motion/DrawnPath', () => {
  const mockReact = jest.requireActual<typeof import('react')>('react');
  return {
    DrawnPath: (props: PropsCentang) => {
      mockCentang.push(props);
      return mockReact.createElement('Path', { d: props.d });
    },
    DrawnStroke: (props: { d: string }) =>
      mockReact.createElement('Path', { d: props.d }),
  };
});

interface Opsi {
  keadaan: KeadaanPesan;
  milikSendiri?: boolean;
  tanpaSinyal?: boolean;
  lawan?: 'Driver' | 'Customer';
  dariDriverSebelumnya?: boolean;
}

function buatPesan(
  keadaan: KeadaanPesan,
  milikSendiri: boolean,
  dariDriverSebelumnya = false,
): PesanChat {
  return {
    id: 'pesan-1',
    isi: 'Halo',
    milikSendiri,
    dariDriverSebelumnya,
    keadaan,
    waktuMs: 1700000000000,
  };
}

function renderGelembung(opsi: Opsi) {
  const milikSendiri = opsi.milikSendiri ?? true;
  return render(
    <GelembungPesan
      pesan={buatPesan(opsi.keadaan, milikSendiri, opsi.dariDriverSebelumnya)}
      jam="10:30"
      urutanAntre={0}
      tanpaSinyal={opsi.tanpaSinyal ?? false}
      lawan={opsi.lawan ?? 'Driver'}
    />,
  );
}

beforeEach(() => {
  mockCentang = [];
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('gelembung pesan', () => {
  it('keterangan ada di dalam kotak pesan', () => {
    const terkirim = renderGelembung({ keadaan: 'terkirim' });
    expect(
      within(terkirim.getByTestId('kotak-pesan')).getByText('10:30'),
    ).toBeTruthy();

    const menunggu = renderGelembung({ keadaan: 'menunggu', tanpaSinyal: true });
    expect(
      within(menunggu.getByTestId('kotak-pesan')).getByText('Menunggu sinyal'),
    ).toBeTruthy();

    const gagal = renderGelembung({ keadaan: 'gagal' });
    expect(
      within(gagal.getByTestId('kotak-pesan')).getByText('Tidak terkirim'),
    ).toBeTruthy();

    const lawan = renderGelembung({ keadaan: 'terkirim', milikSendiri: false });
    expect(
      within(lawan.getByTestId('kotak-pesan')).getByText('10:30'),
    ).toBeTruthy();
  });

  it('pesan lawan menampilkan jam saja', () => {
    const pohon = renderGelembung({ keadaan: 'terkirim', milikSendiri: false });

    expect(pohon.getByText('10:30')).toBeTruthy();
    expect(pohon.queryByText('Menunggu sinyal')).toBeNull();
    expect(pohon.queryByTestId('lapis-isi')).toBeNull();
    expect(pohon.queryByTestId('lapis-putus')).toBeNull();
  });

  it('pesan terkirim menampilkan jam dan centang', () => {
    renderGelembung({ keadaan: 'terkirim' });

    expect(mockCentang).toHaveLength(1);
    expect(mockCentang[0].d).toBe(JALUR_CENTANG);
    expect(mockCentang[0].length).toBe(12.6);
    expect(mockCentang[0].strokeWidth).toBe(1.9);
    expect(mockCentang[0].width).toBe(14);
    expect(mockCentang[0].height).toBe(14);
    expect(mockCentang[0].delay).toBe(60);
    expect(mockCentang[0].animate).toBe(false);
    expect(mockCentang[0].color).toBe(themes.gelap.onInfoFill);
  });

  it('pesan menunggu tanpa sinyal menampilkan Menunggu sinyal', () => {
    const pohon = renderGelembung({ keadaan: 'menunggu', tanpaSinyal: true });

    expect(pohon.getByText('Menunggu sinyal')).toBeTruthy();
    const ikon = pohon.UNSAFE_getAllByType(Icon);
    expect(ikon.some((satu) => satu.props.name === 'schedule')).toBe(true);
  });

  it('pesan menunggu ada sinyal menampilkan jam dan ikon jadwal', () => {
    const pohon = renderGelembung({ keadaan: 'menunggu' });

    expect(pohon.getByText('10:30')).toBeTruthy();
    expect(pohon.queryByText('Menunggu sinyal')).toBeNull();
    const ikon = pohon.UNSAFE_getAllByType(Icon);
    expect(ikon.some((satu) => satu.props.name === 'schedule')).toBe(true);
  });

  it('pesan gagal menampilkan Tidak terkirim', () => {
    const pohon = renderGelembung({ keadaan: 'gagal' });

    expect(pohon.getByText('Tidak terkirim')).toBeTruthy();
    const ikon = pohon.UNSAFE_getAllByType(Icon);
    expect(ikon.some((satu) => satu.props.name === 'error')).toBe(true);
  });

  it('lapisan terisi dan garis putus mengikuti keadaan', () => {
    const menunggu = renderGelembung({ keadaan: 'menunggu' });
    const isiMenunggu = StyleSheet.flatten(
      menunggu.getByTestId('lapis-isi').props.style,
    );
    const putusMenunggu = StyleSheet.flatten(
      menunggu.getByTestId('lapis-putus').props.style,
    );
    expect(isiMenunggu.opacity).toBe(0);
    expect(putusMenunggu.opacity).toBe(1);
    expect(putusMenunggu.borderColor).toBe(themes.gelap.info);

    const terkirim = renderGelembung({ keadaan: 'terkirim' });
    const isiTerkirim = StyleSheet.flatten(
      terkirim.getByTestId('lapis-isi').props.style,
    );
    const putusTerkirim = StyleSheet.flatten(
      terkirim.getByTestId('lapis-putus').props.style,
    );
    expect(isiTerkirim.opacity).toBe(1);
    expect(putusTerkirim.opacity).toBe(0);

    const gagal = renderGelembung({ keadaan: 'gagal' });
    const putusGagal = StyleSheet.flatten(
      gagal.getByTestId('lapis-putus').props.style,
    );
    expect(putusGagal.borderColor).toBe(themes.gelap.danger);
  });

  it('warna teks isi mengikuti keadaan', () => {
    const terkirim = renderGelembung({ keadaan: 'terkirim' });
    const teksTerkirim = StyleSheet.flatten(terkirim.getByText('Halo').props.style);
    expect(teksTerkirim.color).toBe(themes.gelap.onInfoFill);

    const menunggu = renderGelembung({ keadaan: 'menunggu' });
    const teksMenunggu = StyleSheet.flatten(menunggu.getByText('Halo').props.style);
    expect(teksMenunggu.color).toBe(themes.gelap.text);
  });

  it('centang digambar hanya waktu terkirimnya berubah', () => {
    const pohon = renderGelembung({ keadaan: 'menunggu' });
    expect(mockCentang).toHaveLength(0);

    pohon.rerender(
      <GelembungPesan
        pesan={buatPesan('terkirim', true)}
        jam="10:30"
        urutanAntre={0}
        tanpaSinyal={false}
        lawan="Driver"
      />,
    );

    expect(mockCentang).toHaveLength(1);
    expect(mockCentang[0].animate).toBe(true);
  });

  it('label pembaca layar pesan sendiri mengikuti keadaan', () => {
    const terkirim = renderGelembung({ keadaan: 'terkirim' });
    expect(
      terkirim.getByLabelText('Anda, 10:30, terkirim: Halo'),
    ).toBeTruthy();

    const belum = renderGelembung({ keadaan: 'menunggu' });
    expect(
      belum.getByLabelText('Anda, 10:30, belum terkirim: Halo'),
    ).toBeTruthy();

    const tanpaSinyal = renderGelembung({ keadaan: 'menunggu', tanpaSinyal: true });
    expect(
      tanpaSinyal.getByLabelText('Anda, 10:30, menunggu sinyal: Halo'),
    ).toBeTruthy();

    const gagal = renderGelembung({ keadaan: 'gagal' });
    expect(
      gagal.getByLabelText('Anda, 10:30, tidak terkirim: Halo'),
    ).toBeTruthy();
  });

  it('label pembaca layar pesan lawan menyebut nama lawan', () => {
    const pohon = renderGelembung({
      keadaan: 'terkirim',
      milikSendiri: false,
      lawan: 'Customer',
    });

    expect(pohon.getByLabelText('Customer, 10:30: Halo')).toBeTruthy();
    expect(pohon.queryByText('Driver sebelumnya')).toBeNull();
  });

  it('pesan driver sebelumnya diberi nama di kotak dan di pembaca layar', () => {
    const pohon = renderGelembung({
      keadaan: 'terkirim',
      milikSendiri: false,
      lawan: 'Customer',
      dariDriverSebelumnya: true,
    });

    expect(
      within(pohon.getByTestId('kotak-pesan')).getByText('Driver sebelumnya'),
    ).toBeTruthy();
    expect(pohon.getByLabelText('Driver sebelumnya, 10:30: Halo')).toBeTruthy();
  });
});
