/**
 * Tes layar peta offline.
 *
 * Yang diuji: keadaan kosong dan petunjuknya, tiga galat beserta aksinya,
 * lembar konfirmasi hapus, dan aturan tombol waktu jaringan tidak ada.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { MapSettingsScreen } from './MapSettingsScreen';
import { IlustrasiPeta } from '../components/IlustrasiPeta';
import { offlineStorage } from '../map/offlineStorage';
import type { PackInfo } from '../map/offlineStorage';
import type { NetworkStatus } from '../map/networkMonitor';
import { space } from '../theme/tokens';

/** Status jaringan yang dipakai layar. */
const mockStatusJaringan: { nilai: NetworkStatus } = { nilai: 'online' };

/** Keadaan jendela awal yang dipakai layar. */
const mockJendela: { nilai: boolean } = { nilai: false };

/**
 * Pemicu selesai keluar lembar.
 *
 * Nilainya diisi tiruan lembar setiap kali layar merendernya, jadi tes bisa
 * memanggilnya waktu lembar dianggap sudah turun.
 */
let mockSelesaiKeluar: (() => void) | undefined;

jest.mock('../map/useNetworkStatus', () => ({
  useNetworkStatus: () => mockStatusJaringan.nilai,
}));

jest.mock('../components/motion/InitialWindow', () => {
  const asli = jest.requireActual<typeof import('../components/motion/InitialWindow')>(
    '../components/motion/InitialWindow',
  );

  return {
    __esModule: true,
    ...asli,
    // Jendela awal dikendalikan tes, jadi keadaan kosong yang muncul
    // belakangan bisa dibedakan dari yang tampil sejak layar dibuka.
    useInitialWindow: () => mockJendela.nilai,
  };
});

jest.mock('../components/ConfirmSheet', () => {
  const asli = jest.requireActual<typeof import('../components/ConfirmSheet')>(
    '../components/ConfirmSheet',
  );

  return {
    ConfirmSheet: (props: import('../components/ConfirmSheet').ConfirmSheetProps) => {
      // Lembar sungguhan tidak diberi tahu waktu selesai keluar, jadi tes
      // yang mengatur waktu lembar turun bisa memanggilnya sendiri.
      mockSelesaiKeluar = props.onSelesaiKeluar;
      return <asli.ConfirmSheet {...props} onSelesaiKeluar={undefined} />;
    },
  };
});

jest.mock('../map/offlineStorage', () => ({
  offlineStorage: {
    listPacks: jest.fn(),
    downloadRegion: jest.fn(),
    pantau: jest.fn(),
    lanjutkan: jest.fn(),
    deletePack: jest.fn(),
  },
}));

/** Bentuk paket untuk daftar. */
function paket(
  nama: string,
  state: 'inactive' | 'active' | 'complete',
  percentage = 0,
  ukuran = 0,
): PackInfo {
  return {
    name: nama,
    bounds: [
      [0, 0],
      [0, 0],
    ],
    state,
    percentage,
    completedTileCount: 0,
    completedTileSize: ukuran,
    requiredResourceCount: 0,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockStatusJaringan.nilai = 'online';
  mockJendela.nilai = false;
  jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);
  jest.mocked(offlineStorage.downloadRegion).mockResolvedValue({
    name: 'denpasar',
    pack: null,
  });
  jest.mocked(offlineStorage.pantau).mockResolvedValue(undefined);
  jest.mocked(offlineStorage.lanjutkan).mockResolvedValue(undefined);
  jest.mocked(offlineStorage.deletePack).mockResolvedValue(undefined);
});

describe('layar peta offline', () => {
  it('sebelum daftar terbaca isi layarnya kosong', () => {
    jest.mocked(offlineStorage.listPacks).mockReturnValue(new Promise<PackInfo[]>(() => {}));

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);

    expect(pohon.queryByText('Belum ada peta tersimpan')).toBeNull();
    expect(pohon.queryByText('Belum diunduh')).toBeNull();
    expect(pohon.getByText('Peta offline')).toBeTruthy();
  });

  it('ketiga wilayah yang belum diunduh menampilkan keadaan kosong', async () => {
    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);

    await waitFor(() => expect(pohon.getByText('Belum ada peta tersimpan')).toBeTruthy());

    expect(
      pohon.getByText('Unduh peta saat ada Wi-Fi supaya peta tetap tampil tanpa sinyal.'),
    ).toBeTruthy();
    expect(pohon.getByTestId('wadah-gambar')).toBeTruthy();
  });

  it('keadaan kosong sejak layar dibuka tidak bergerak', async () => {
    mockJendela.nilai = true;

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);

    await waitFor(() => expect(pohon.getByText('Belum ada peta tersimpan')).toBeTruthy());

    expect(pohon.getByTestId('keadaan-kosong').props.entering).toBeUndefined();
    expect(pohon.UNSAFE_getByType(IlustrasiPeta).props.jeda).toBeUndefined();
  });

  it('keadaan kosong yang muncul belakangan masuk dengan jeda', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'complete')]);

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Hapus peta Denpasar')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Hapus peta Denpasar'));
    });
    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Ya, Hapus'));
    });
    await act(async () => {
      mockSelesaiKeluar?.();
    });

    await waitFor(() => expect(pohon.getByText('Belum ada peta tersimpan')).toBeTruthy());

    expect(pohon.getByTestId('keadaan-kosong').props.entering).toBeTruthy();
    expect(pohon.UNSAFE_getByType(IlustrasiPeta).props.jeda).toBe(300);
  });

  it('keadaan kosong diberi jarak bawah supaya teksnya tidak rapat ke kartu', async () => {
    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);

    await waitFor(() => expect(pohon.getByText('Belum ada peta tersimpan')).toBeTruthy());

    const gaya = StyleSheet.flatten(pohon.getByTestId('keadaan-kosong').props.style);

    expect(gaya.paddingBottom).toBe(space[4]);
  });

  it('wilayah yang sudah ada menampilkan petunjuk lengkap', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'complete')]);

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);

    await waitFor(() =>
      expect(
        pohon.getByText(
          'Unduh peta saat ada Wi-Fi supaya peta tetap tampil tanpa sinyal. ' +
            'Di luar wilayah yang diunduh, peta hanya menampilkan jalan besar.',
        ),
      ).toBeTruthy(),
    );
    expect(pohon.queryByText('Belum ada peta tersimpan')).toBeNull();
  });

  it('galat unduhan tampil dengan aksi coba lagi', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockRejectedValue(new Error('sinyal hilang'));

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Unduh peta Denpasar')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Unduh peta Denpasar'));
    });

    await waitFor(() => expect(pohon.getByText('Peta Denpasar gagal diunduh')).toBeTruthy());
    expect(pohon.getByText('Coba lagi')).toBeTruthy();
  });

  it('coba lagi mengulang unduhan yang gagal', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockRejectedValue(new Error('sinyal hilang'));

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Unduh peta Denpasar')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Unduh peta Denpasar'));
    });
    await waitFor(() => expect(pohon.getByText('Coba lagi')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByText('Coba lagi'));
    });

    expect(jest.mocked(offlineStorage.downloadRegion).mock.calls.length).toBe(2);
  });

  it('galat hapus tampil tanpa aksi', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'complete')]);
    jest.mocked(offlineStorage.deletePack).mockRejectedValue(new Error('kunci'));

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Hapus peta Denpasar')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Hapus peta Denpasar'));
    });
    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Ya, Hapus'));
    });
    await act(async () => {
      mockSelesaiKeluar?.();
    });

    await waitFor(() => expect(pohon.getByText('Peta Denpasar belum terhapus')).toBeTruthy());
    expect(pohon.queryByText('Coba lagi')).toBeNull();
  });

  it('galat daftar tampil dengan aksi coba lagi', async () => {
    jest.mocked(offlineStorage.listPacks).mockRejectedValue(new Error('pustaka mati'));

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);

    await waitFor(() => expect(pohon.getByText('Daftar peta belum bisa dibaca')).toBeTruthy());
    expect(pohon.getByText('Coba lagi')).toBeTruthy();

    const sebelum = jest.mocked(offlineStorage.listPacks).mock.calls.length;
    await act(async () => {
      fireEvent.press(pohon.getByText('Coba lagi'));
    });

    expect(jest.mocked(offlineStorage.listPacks).mock.calls.length).toBeGreaterThan(sebelum);
  });

  it('lembar hapus menghapus wilayah yang dipilih', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'complete')]);

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Hapus peta Denpasar')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Hapus peta Denpasar'));
    });

    expect(pohon.getByText('Hapus peta Denpasar?')).toBeTruthy();
    expect(
      pohon.getByText(
        'Peta wilayah ini tidak tampil lagi waktu tidak ada sinyal, sampai diunduh ulang.',
      ),
    ).toBeTruthy();

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Ya, Hapus'));
    });
    await act(async () => {
      mockSelesaiKeluar?.();
    });

    await waitFor(() =>
      expect(jest.mocked(offlineStorage.deletePack)).toHaveBeenCalledWith('denpasar'),
    );
  });

  it('hapus jalan setelah lembar selesai turun', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'complete')]);

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Hapus peta Denpasar')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Hapus peta Denpasar'));
    });
    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Ya, Hapus'));
    });

    expect(jest.mocked(offlineStorage.deletePack)).not.toHaveBeenCalled();

    await act(async () => {
      mockSelesaiKeluar?.();
    });

    expect(jest.mocked(offlineStorage.deletePack)).toHaveBeenCalledWith('denpasar');
  });

  it('batal tidak menghapus apa-apa walau lembar dibuka lagi', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'complete')]);

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Hapus peta Denpasar')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Hapus peta Denpasar'));
    });
    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Tidak'));
    });
    await act(async () => {
      mockSelesaiKeluar?.();
    });

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Hapus peta Denpasar'));
    });
    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Ya, Hapus'));
    });

    expect(jest.mocked(offlineStorage.deletePack)).not.toHaveBeenCalled();

    await act(async () => {
      mockSelesaiKeluar?.();
    });

    expect(jest.mocked(offlineStorage.deletePack)).toHaveBeenCalledWith('denpasar');
  });

  it('lembar hapus dibatalkan tanpa menghapus wilayah', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'complete')]);

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Hapus peta Denpasar')).toBeTruthy());

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Hapus peta Denpasar'));
    });
    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Tidak'));
    });

    expect(jest.mocked(offlineStorage.deletePack)).not.toHaveBeenCalled();
  });

  it('jaringan offline mematikan tombol unduh dan menampilkan baris bantu', async () => {
    mockStatusJaringan.nilai = 'offline';

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Unduh peta Denpasar')).toBeTruthy());

    expect(pohon.getByText('Butuh koneksi internet untuk mengunduh peta')).toBeTruthy();
    expect(pohon.getByLabelText('Unduh peta Denpasar').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('status jaringan belum diketahui mematikan tombol unduh tanpa baris bantu', async () => {
    mockStatusJaringan.nilai = 'unknown';

    const pohon = render(<MapSettingsScreen onBack={jest.fn()} />);
    await waitFor(() => expect(pohon.getByLabelText('Unduh peta Denpasar')).toBeTruthy());

    expect(pohon.queryByText('Butuh koneksi internet untuk mengunduh peta')).toBeNull();
    expect(pohon.getByLabelText('Unduh peta Denpasar').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('tombol tutup mengembalikan ke layar sebelumnya', async () => {
    const onBack = jest.fn();

    const pohon = render(<MapSettingsScreen onBack={onBack} />);

    await act(async () => {
      fireEvent.press(pohon.getByLabelText('Tutup'));
    });

    expect(onBack).toHaveBeenCalled();
  });
});
