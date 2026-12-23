/**
 * Tes hook keadaan wilayah peta offline.
 *
 * Layanan unduhan dipalsukan, jadi tiap keadaan bisa dibuat dari luar:
 * daftar paket, progres unduhan, dan galatnya.
 */

import { act, renderHook, waitFor } from '@testing-library/react-native';

import {
  offlineStorage,
  type DownloadProgress,
  type ErrorListener,
  type PackInfo,
} from './offlineStorage';
import { useWilayahPeta, type BarisWilayah } from './useWilayahPeta';

jest.mock('./offlineStorage', () => ({
  offlineStorage: {
    listPacks: jest.fn(),
    downloadRegion: jest.fn(),
    pantau: jest.fn(),
    lanjutkan: jest.fn(),
    deletePack: jest.fn(),
  },
}));

/** Pendengar progres dari unduhan yang sedang jalan. */
let progresTiruan: ((progress: DownloadProgress) => void) | undefined;
/** Pendengar galat dari unduhan yang sedang jalan. */
let galatTiruan: ErrorListener | undefined;
/** Pendengar progres dari pemantauan unduhan yang lagi jalan. */
let pantauTiruan: ((progress: DownloadProgress) => void) | undefined;
/** Pendengar progres dari unduhan yang dilanjutkan. */
let lanjutkanTiruan: ((progress: DownloadProgress) => void) | undefined;

/** Bentuk paket untuk daftar. */
function paket(
  nama: string,
  state: 'inactive' | 'active' | 'complete',
  percentage = 0,
  ukuran = 0,
  potongan = 10,
): PackInfo {
  return {
    name: nama,
    bounds: [
      [0, 0],
      [0, 0],
    ],
    state,
    percentage,
    completedTileCount: potongan,
    completedTileSize: ukuran,
    requiredResourceCount: 0,
  };
}

/** Bentuk progres unduhan. */
function progres(
  state: 'active' | 'complete',
  percentage: number,
  ukuran = 0,
  potongan = 10,
): DownloadProgress {
  return {
    name: 'denpasar',
    bounds: [
      [0, 0],
      [0, 0],
    ],
    state,
    percentage,
    completedTileCount: potongan,
    completedTileSize: ukuran,
    requiredResourceCount: 0,
  };
}

/** Ambil satu baris wilayah dari hasil hook. */
function baris(wilayah: BarisWilayah[] | null, nama: string): BarisWilayah {
  const ketemu = wilayah?.find((satu) => satu.nama === nama);
  if (!ketemu) throw new Error(`baris ${nama} tidak ada`);
  return ketemu;
}

describe('hook keadaan wilayah peta', () => {
  beforeEach(() => {
    progresTiruan = undefined;
    galatTiruan = undefined;
    pantauTiruan = undefined;
    lanjutkanTiruan = undefined;
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    jest.mocked(offlineStorage.listPacks).mockReset();
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);
    jest.mocked(offlineStorage.downloadRegion).mockReset();
    jest.mocked(offlineStorage.downloadRegion).mockResolvedValue({
      name: 'denpasar',
      pack: null,
    });
    jest.mocked(offlineStorage.pantau).mockReset();
    jest.mocked(offlineStorage.pantau).mockResolvedValue(undefined);
    jest.mocked(offlineStorage.lanjutkan).mockReset();
    jest.mocked(offlineStorage.lanjutkan).mockResolvedValue(undefined);
    jest.mocked(offlineStorage.deletePack).mockReset();
    jest.mocked(offlineStorage.deletePack).mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('daftar kosong bikin tiga baris belum', async () => {
    const { result } = renderHook(() => useWilayahPeta());

    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(result.current.wilayah?.map((satu) => satu.jenis)).toEqual([
      'belum',
      'belum',
      'belum',
    ]);
  });

  test('daftar gagal bikin galat daftar dan tiga baris belum', async () => {
    jest.mocked(offlineStorage.listPacks).mockRejectedValue(new Error('pustaka mati'));

    const { result } = renderHook(() => useWilayahPeta());

    await waitFor(() => expect(result.current.galat).not.toBeNull());

    expect(result.current.galat?.jenis).toBe('daftar');
    expect(result.current.wilayah?.map((satu) => satu.jenis)).toEqual([
      'belum',
      'belum',
      'belum',
    ]);
  });

  test('paket selesai jadi baris tersimpan dengan ukuran', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('denpasar', 'complete', 100, 2.9 * 1024 * 1024)]);

    const { result } = renderHook(() => useWilayahPeta());

    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('tersimpan');
    expect(baris(result.current.wilayah, 'denpasar').ukuran).toBe('2,9 MB');
  });

  test('paket aktif jadi baris mengunduh lalu dipantau', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'active', 20)]);
    jest.mocked(offlineStorage.pantau).mockImplementation(async (_nama, onProgress) => {
      pantauTiruan = onProgress;
    });

    const { result } = renderHook(() => useWilayahPeta());

    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('mengunduh');
    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(20);
    expect(offlineStorage.pantau).toHaveBeenCalledWith(
      'denpasar',
      expect.any(Function),
      expect.any(Function),
    );
  });

  test('paket tidak aktif jadi baris terputus', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('ubud', 'inactive', 40)]);

    const { result } = renderHook(() => useWilayahPeta());

    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(baris(result.current.wilayah, 'ubud').jenis).toBe('terputus');
    expect(baris(result.current.wilayah, 'ubud').persen).toBe(40);
  });

  test('paket dengan nama lain diabaikan', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('bali', 'complete', 100, 1024)]);

    const { result } = renderHook(() => useWilayahPeta());

    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(result.current.wilayah?.map((satu) => satu.jenis)).toEqual([
      'belum',
      'belum',
      'belum',
    ]);
  });

  test('unduh mulai baris mengunduh dan pakai zoom 10 sampai 16', async () => {
    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    act(() => {
      result.current.unduh('denpasar');
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('mengunduh');
    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(0);
    // Sebelum unduhan terdaftar di native, batal belum boleh dipakai.
    expect(baris(result.current.wilayah, 'denpasar').bisaBatal).toBe(false);

    await act(async () => {
      await Promise.resolve();
    });

    expect(baris(result.current.wilayah, 'denpasar').bisaBatal).toBe(true);
    expect(offlineStorage.downloadRegion).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'denpasar', minZoom: 10, maxZoom: 16 }),
      expect.any(Function),
      expect.any(Function),
    );
  });

  test('unduh yang gagal balik ke belum dan muncul galat unduh', async () => {
    jest
      .mocked(offlineStorage.downloadRegion)
      .mockRejectedValue(new Error('sinyal hilang'));

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('belum');
    expect(result.current.galat).toEqual({ jenis: 'unduh', nama: 'denpasar' });
  });

  test('galat unduh hilang waktu aksi wilayah yang sama dijalankan lagi', async () => {
    jest
      .mocked(offlineStorage.downloadRegion)
      .mockRejectedValueOnce(new Error('sinyal hilang'));

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    expect(result.current.galat).toEqual({ jenis: 'unduh', nama: 'denpasar' });

    await act(async () => {
      result.current.unduh('denpasar');
    });

    expect(result.current.galat).toBeNull();
  });

  test('muatUlang menghapus galat daftar', async () => {
    jest.mocked(offlineStorage.listPacks).mockRejectedValueOnce(new Error('pustaka mati'));

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.galat).not.toBeNull());

    await act(async () => {
      result.current.muatUlang();
    });

    expect(result.current.galat).toBeNull();
  });

  test('muatUlang tidak menghapus galat hapus', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('denpasar', 'complete', 100, 1024)]);
    jest.mocked(offlineStorage.deletePack).mockRejectedValue(new Error('kunci'));

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.hapus('denpasar');
    });
    expect(result.current.galat).toEqual({ jenis: 'hapus', nama: 'denpasar' });

    await act(async () => {
      result.current.muatUlang();
    });

    expect(result.current.galat).toEqual({ jenis: 'hapus', nama: 'denpasar' });
  });

  test('galat kejadian cuma tandai tersendat, unduhan jalan', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, _onProgress, onError) => {
        galatTiruan = onError;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      galatTiruan?.({ message: 'sinyal hilang' });
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('mengunduh');
    expect(baris(result.current.wilayah, 'denpasar').tersendat).toBe(true);
    expect(result.current.galat).toBeNull();
  });

  test('progres berikutnya yang naiknya hilangin tersendat', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, onProgress, onError) => {
        progresTiruan = onProgress;
        galatTiruan = onError;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      galatTiruan?.({ message: 'sinyal hilang' });
    });
    await act(async () => {
      progresTiruan?.(progres('active', 30));
    });

    expect(baris(result.current.wilayah, 'denpasar').tersendat).toBe(false);
    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(30);
  });

  test('persen tidak turun dan mentok 99 sebelum selesai', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, onProgress) => {
        progresTiruan = onProgress;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      progresTiruan?.(progres('active', 40));
    });
    await act(async () => {
      progresTiruan?.(progres('active', 20));
    });
    await act(async () => {
      progresTiruan?.(progres('active', 100));
    });

    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(99);
  });

  test('persen dari progres bulat ke bawah', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, onProgress) => {
        progresTiruan = onProgress;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      progresTiruan?.(progres('active', 40.7));
    });

    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(40);
  });

  test('persen dari daftar paket bulat ke bawah', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('denpasar', 'active', 20.7)]);

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(20);
  });

  test('progres tanpa potongan peta dihitung nol', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, onProgress) => {
        progresTiruan = onProgress;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      progresTiruan?.(progres('active', 50, 0, 0));
    });

    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(0);

    await act(async () => {
      progresTiruan?.(progres('active', 12, 0, 2));
    });

    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(12);
  });

  test('paket aktif tanpa potongan peta dihitung nol', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('denpasar', 'active', 50, 0, 0)]);

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(0);
  });

  test('paket tidak aktif tanpa potongan peta dihitung nol', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('ubud', 'inactive', 50, 0, 0)]);

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(baris(result.current.wilayah, 'ubud').persen).toBe(0);
  });

  test('paket tidak aktif dengan potongan peta dihitung persennya', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('ubud', 'inactive', 12, 0, 2)]);

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(baris(result.current.wilayah, 'ubud').persen).toBe(12);
  });

  test('paket selesai tanpa potongan peta tetap tersimpan', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('denpasar', 'complete', 100, 1024, 0)]);

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('tersimpan');
  });

  test('selesai jadi baris tersimpan dengan ukuran dari kejadian', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, onProgress) => {
        progresTiruan = onProgress;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      progresTiruan?.(progres('complete', 100, 812 * 1024));
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('tersimpan');
    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(100);
    expect(baris(result.current.wilayah, 'denpasar').ukuran).toBe('812 KB');
  });

  test('selesai kedua diabaikan', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, onProgress) => {
        progresTiruan = onProgress;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      progresTiruan?.(progres('complete', 100, 812 * 1024));
    });
    await act(async () => {
      progresTiruan?.(progres('complete', 100, 5 * 1024 * 1024));
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('tersimpan');
    expect(baris(result.current.wilayah, 'denpasar').ukuran).toBe('812 KB');
  });

  test('batal kembalikan baris ke belum dan hapus paket', async () => {
    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      result.current.batal('denpasar');
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('belum');
    expect(offlineStorage.deletePack).toHaveBeenCalledWith('denpasar');
  });

  test('kejadian telat sesudah batal diabaikan', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, onProgress) => {
        progresTiruan = onProgress;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      result.current.batal('denpasar');
    });
    await act(async () => {
      progresTiruan?.(progres('complete', 100, 812 * 1024));
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('belum');
    expect(baris(result.current.wilayah, 'denpasar').ukuran).toBe('');
  });

  test('hapus dari tersimpan hapus paketnya', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('denpasar', 'complete', 100, 1024)]);

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.hapus('denpasar');
    });

    expect(offlineStorage.deletePack).toHaveBeenCalledWith('denpasar');
    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('belum');
  });

  test('hapus diabaikan kalau wilayahnya belum tersimpan', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('denpasar', 'inactive', 40, 1024)]);

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.hapus('denpasar');
    });

    expect(offlineStorage.deletePack).not.toHaveBeenCalled();
    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('terputus');
  });

  test('hapus gagal muncul galat hapus dan daftar dibaca ulang', async () => {
    jest
      .mocked(offlineStorage.listPacks)
      .mockResolvedValue([paket('denpasar', 'complete', 100, 1024)]);
    jest.mocked(offlineStorage.deletePack).mockRejectedValue(new Error('kunci'));

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.hapus('denpasar');
    });

    expect(result.current.galat).toEqual({ jenis: 'hapus', nama: 'denpasar' });
    expect(offlineStorage.listPacks).toHaveBeenCalledTimes(2);
  });

  test('lanjutkan dari terputus jadi mengunduh dari persen terakhir', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('ubud', 'inactive', 40)]);

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.lanjutkan('ubud');
    });

    expect(baris(result.current.wilayah, 'ubud').jenis).toBe('mengunduh');
    expect(baris(result.current.wilayah, 'ubud').persen).toBe(40);
    expect(offlineStorage.lanjutkan).toHaveBeenCalledWith(
      'ubud',
      expect.any(Function),
      expect.any(Function),
    );
  });

  test('lanjutkan dari 40 persen tahan waktu kabar pertama tanpa potongan peta', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('ubud', 'inactive', 40)]);
    jest.mocked(offlineStorage.lanjutkan).mockImplementation(async (_nama, onProgress) => {
      lanjutkanTiruan = onProgress;
    });

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.lanjutkan('ubud');
    });
    expect(baris(result.current.wilayah, 'ubud').persen).toBe(40);

    await act(async () => {
      lanjutkanTiruan?.(progres('active', 0, 0, 0));
    });

    expect(baris(result.current.wilayah, 'ubud').persen).toBe(40);
  });

  test('lanjutkan gagal balik ke terputus dan muncul galat unduh', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('ubud', 'inactive', 40)]);
    jest.mocked(offlineStorage.lanjutkan).mockRejectedValue(new Error('paket hilang'));

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.lanjutkan('ubud');
    });

    expect(baris(result.current.wilayah, 'ubud').jenis).toBe('terputus');
    expect(result.current.galat).toEqual({ jenis: 'unduh', nama: 'ubud' });
  });

  test('dua wilayah diunduh bersamaan', async () => {
    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      result.current.unduh('ubud');
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('mengunduh');
    expect(baris(result.current.wilayah, 'ubud').jenis).toBe('mengunduh');
    expect(offlineStorage.downloadRegion).toHaveBeenCalledTimes(2);
  });

  test('unduhan aktif yang selesai di sela pemantauan jadi tersimpan', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'active', 20)]);
    jest.mocked(offlineStorage.pantau).mockImplementation(async (_nama, onProgress) => {
      pantauTiruan = onProgress;
    });

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      pantauTiruan?.(progres('complete', 100, 1024));
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('tersimpan');
  });

  test('unduhan yang selesai saat daftar dibaca lagi tetap tersimpan', async () => {
    let bacaKedua: ((packs: PackInfo[]) => void) | undefined;
    let jumlahBaca = 0;
    jest.mocked(offlineStorage.listPacks).mockImplementation(() => {
      jumlahBaca += 1;
      if (jumlahBaca === 1) return Promise.resolve([paket('denpasar', 'active', 20)]);
      return new Promise<PackInfo[]>((resolve) => {
        bacaKedua = resolve;
      });
    });
    jest.mocked(offlineStorage.pantau).mockImplementation(async (_nama, onProgress) => {
      pantauTiruan = onProgress;
    });

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      pantauTiruan?.(progres('complete', 100, 1024));
    });
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => {
      bacaKedua?.([paket('denpasar', 'active', 30)]);
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('tersimpan');
  });

  test('daftar tidak menimpa wilayah yang sedang diunduh', async () => {
    let daftarSudahDibaca = false;
    jest.mocked(offlineStorage.listPacks).mockImplementation(async () => {
      if (!daftarSudahDibaca) return [];
      return [paket('denpasar', 'active', 60)];
    });
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      () => new Promise<{ name: string; pack: null }>(() => undefined),
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    expect(baris(result.current.wilayah, 'denpasar').bisaBatal).toBe(false);

    await act(async () => {
      daftarSudahDibaca = true;
      result.current.muatUlang();
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('mengunduh');
    expect(baris(result.current.wilayah, 'denpasar').persen).toBe(0);
    expect(baris(result.current.wilayah, 'denpasar').bisaBatal).toBe(false);
  });

  test('pembacaan daftar kedua menunggu pemantauan terpasang', async () => {
    let selesaikanPantau: (() => void) | undefined;
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'active', 20)]);
    jest.mocked(offlineStorage.pantau).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          selesaikanPantau = resolve;
        }),
    );

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());
    await act(async () => {
      await Promise.resolve();
    });

    expect(jest.mocked(offlineStorage.pantau)).toHaveBeenCalled();
    expect(jest.mocked(offlineStorage.listPacks).mock.calls.length).toBe(1);

    await act(async () => {
      selesaikanPantau?.();
    });

    await waitFor(() =>
      expect(jest.mocked(offlineStorage.listPacks).mock.calls.length).toBe(2),
    );
  });

  test('pemantauan yang gagal dicatat dan tidak menggagalkan pembacaan', async () => {
    jest.mocked(offlineStorage.listPacks).mockResolvedValue([paket('denpasar', 'active', 20)]);
    jest.mocked(offlineStorage.pantau).mockRejectedValue(new Error('langganan gagal'));

    const { result } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await waitFor(() =>
      expect(jest.mocked(offlineStorage.listPacks).mock.calls.length).toBe(2),
    );
    expect(jest.mocked(console.warn)).toHaveBeenCalled();
    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('mengunduh');
  });

  test('daftar yang selesai setelah unduh tidak menimpa baris', async () => {
    let selesaiBaca: ((packs: PackInfo[]) => void) | undefined;
    jest.mocked(offlineStorage.listPacks).mockImplementation(
      () =>
        new Promise<PackInfo[]>((resolve) => {
          selesaiBaca = resolve;
        }),
    );

    const { result } = renderHook(() => useWilayahPeta());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    await act(async () => {
      selesaiBaca?.([]);
    });

    expect(baris(result.current.wilayah, 'denpasar').jenis).toBe('mengunduh');
  });

  test('dibongkar tidak ada state yang berubah', async () => {
    jest.mocked(offlineStorage.downloadRegion).mockImplementation(
      async (_input, onProgress) => {
        progresTiruan = onProgress;
        return { name: 'denpasar', pack: null };
      },
    );

    const { result, unmount } = renderHook(() => useWilayahPeta());
    await waitFor(() => expect(result.current.wilayah).not.toBeNull());

    await act(async () => {
      result.current.unduh('denpasar');
    });
    const sebelum = result.current.wilayah;
    unmount();

    await act(async () => {
      progresTiruan?.(progres('complete', 100, 1024));
    });

    expect(result.current.wilayah).toBe(sebelum);
  });
});
