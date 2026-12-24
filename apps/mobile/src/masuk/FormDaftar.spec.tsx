/**
 * Tes form Daftar.
 *
 * Yang diuji: isi form yang tampil, aturan isian kolom, alur daftar, dan
 * gerak anak form saat form dipasang.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import {
  act,
  fireEvent,
  render,
  waitFor,
  type RenderResult,
} from '@testing-library/react-native';

import { FormDaftar, type FormDaftarProps } from './FormDaftar';
import * as presets from '../components/motion/presets';
import { CheckMark } from '../components/motion/CheckMark';
import { themes } from '../theme/tokens';

const mockRegister = jest.fn();
const mockLogin = jest.fn();
const mockCountUnsentData = jest.fn();
const mockStartLocalSession = jest.fn();
const mockHapticError = jest.fn();

// mockDatabase memakai var, bukan const. Babel Jest memindahkan jest.mock ke
// awal modul, jadi fungsi di dalam jest.mock berjalan sebelum const di tingkat
// modul sempat terisi.
var mockDatabase: { marker: string } = { marker: 'db' };
/** Berapa kali kotak kolom bergetar karena pengiriman gagal. */
var mockJumlahGetar = 0;

jest.mock('../sync/client', () => {
  const actual = jest.requireActual<typeof import('../sync/client')>(
    '../sync/client',
  );
  return {
    ...actual,
    register: (...args: unknown[]) => mockRegister(...args),
    login: (...args: unknown[]) => mockLogin(...args),
  };
});

jest.mock('../sync/localData', () => ({
  countUnsentData: (...args: unknown[]) => mockCountUnsentData(...args),
  startLocalSession: (...args: unknown[]) => mockStartLocalSession(...args),
  unsentDataBlockMessage: (count: number) =>
    `HP ini masih menyimpan ${count} data dari akun yang terakhir masuk, ` +
    'dan data itu belum terkirim.',
}));

// Pakai object getter sehingga referensi mockDatabase yang sebenarnya selalu
// diambil saat akses, bukan snapshot saat factory dijalankan.
jest.mock('../db', () => ({
  get database() {
    return mockDatabase;
  },
}));

jest.mock('../haptics', () => ({
  hapticError: (...args: unknown[]) => mockHapticError(...args),
}));

// Getaran kotak kolom dihitung sendiri, supaya tes bisa menghitung berapa
// kolom yang bergetar waktu pengiriman gagal.
jest.mock('../components/motion/useFieldShake', () => {
  const ReactMod = require('react');
  return {
    useFieldShake: () => {
      const shake = ReactMod.useCallback(() => {
        mockJumlahGetar += 1;
      }, []);
      return { style: { transform: [{ translateX: 0 }] }, shake };
    },
  };
});

interface HasilRender {
  pohon: RenderResult;
  onBerhasil: jest.Mock<void, []>;
  onKeMasuk: jest.Mock<void, []>;
}

/** Render form Daftar dengan props bawaan. */
function renderForm(props: Partial<FormDaftarProps> = {}): HasilRender {
  const onBerhasil = jest.fn<void, []>();
  const onKeMasuk = jest.fn<void, []>();
  const pohon = render(
    <FormDaftar
      arahMasuk="kanan"
      onBerhasil={onBerhasil}
      onKeMasuk={onKeMasuk}
      insetBawah={0}
      {...props}
    />,
  );
  return { pohon, onBerhasil, onKeMasuk };
}

/** Isi ketiga kolom dengan isi yang benar. */
function isiBenar(pohon: RenderResult): void {
  fireEvent.changeText(pohon.getByTestId('daftar-nama'), 'Budi');
  fireEvent.changeText(pohon.getByTestId('daftar-hp'), '0812 3456 7890');
  fireEvent.changeText(pohon.getByTestId('daftar-sandi'), 'password123');
}

/** Warna tepi kotak sebuah kolom. */
function warnaTepi(pohon: RenderResult, testID: string): unknown {
  const kotak = pohon.getByTestId(testID).parent?.parent;
  const gaya = StyleSheet.flatten(kotak?.props.style) as
    | { borderColor?: unknown }
    | undefined;
  return gaya?.borderColor;
}

/** Tanda benar yang tampil, termasuk yang disembunyikan dari pembaca layar. */
function tandaBenar(pohon: RenderResult) {
  return pohon.getAllByTestId('tanda-benar', { includeHiddenElements: true });
}

/** Jawaban server yang dipakai saat daftar berhasil. */
const JAWABAN_SUKSES = {
  token: 'token-abc',
  user: {
    id: 'user-abc',
    role: 'DRIVER',
    name: 'Budi',
    phone: '081234567890',
  },
};

describe('FormDaftar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockJumlahGetar = 0;
    mockRegister.mockReset();
    mockLogin.mockReset();
    mockCountUnsentData.mockReset();
    mockStartLocalSession.mockReset();
    mockCountUnsentData.mockResolvedValue(0);
    mockStartLocalSession.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('isi form tampil: judul, peran, label kolom, dan tautan Masuk', () => {
    const { pohon } = renderForm();

    expect(pohon.getAllByText('Daftar')).toHaveLength(2);
    expect(pohon.getByText('Daftar sebagai')).toBeTruthy();
    expect(pohon.getByText('Customer')).toBeTruthy();
    expect(pohon.getByText('Driver')).toBeTruthy();
    expect(pohon.getByText('Nama')).toBeTruthy();
    expect(pohon.getByText('Nomor HP')).toBeTruthy();
    expect(pohon.getByText('Kata sandi')).toBeTruthy();
    expect(pohon.getByText('Sudah punya akun?')).toBeTruthy();
    expect(pohon.getByText('Masuk')).toBeTruthy();
  });

  it('data belum terkirim: pesan tolak menyebut jumlahnya, register tidak dipanggil', async () => {
    mockCountUnsentData.mockResolvedValue(7);

    const { pohon, onBerhasil } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(
        pohon.getByText(/HP ini masih menyimpan 7 data dari akun/),
      ).toBeTruthy();
    });
    expect(mockRegister).not.toHaveBeenCalled();
    expect(onBerhasil).not.toHaveBeenCalled();
  });

  it('kirim kosong: tiga kolom bergetar, tiga galat tampil, register tidak dipanggil', async () => {
    const { pohon } = renderForm();

    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(pohon.getByText('Nama wajib diisi')).toBeTruthy();
    });
    expect(pohon.getByText('Nomor HP wajib diisi')).toBeTruthy();
    expect(pohon.getByText('Kata sandi wajib diisi')).toBeTruthy();
    expect(mockRegister).not.toHaveBeenCalled();
    expect(mockHapticError).toHaveBeenCalledTimes(1);
    expect(mockJumlahGetar).toBe(3);
  });

  it('nomor salah lalu ditinggalkan: pesan format nomor HP tampil', () => {
    const { pohon } = renderForm();

    fireEvent.changeText(pohon.getByTestId('daftar-hp'), '0712345678');
    fireEvent(pohon.getByTestId('daftar-hp'), 'blur');

    expect(
      pohon.getByText('Nomor HP diawali 08, 10 sampai 13 angka'),
    ).toBeTruthy();
  });

  it('isi benar: tanda benar muncul di nomor HP dan kata sandi, bukan di nama', () => {
    const { pohon } = renderForm();

    isiBenar(pohon);

    expect(tandaBenar(pohon)).toHaveLength(2);
  });

  it('berhasil: peran Driver, nama dipangkas, dan register dipanggil', async () => {
    mockRegister.mockResolvedValueOnce(JAWABAN_SUKSES);

    const { pohon, onBerhasil } = renderForm();

    fireEvent.press(pohon.getByLabelText('Driver'));
    fireEvent.changeText(pohon.getByTestId('daftar-nama'), ' Budi ');
    fireEvent.changeText(pohon.getByTestId('daftar-hp'), '0812 3456 7890');
    fireEvent.changeText(pohon.getByTestId('daftar-sandi'), 'password123');
    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(onBerhasil).toHaveBeenCalledTimes(1);
    });
    expect(mockRegister).toHaveBeenCalledWith({
      phone: '081234567890',
      password: 'password123',
      name: 'Budi',
      role: 'DRIVER',
    });
    expect(mockStartLocalSession).toHaveBeenCalledWith(
      'token-abc',
      'user-abc',
      mockDatabase,
    );
    expect(pohon.UNSAFE_getByType(CheckMark)).toBeTruthy();
  });

  it('peran bawaan adalah Customer kalau tidak ada yang dipilih', async () => {
    mockRegister.mockResolvedValueOnce(JAWABAN_SUKSES);

    const { pohon } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledTimes(1);
    });
    expect(mockRegister).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'CUSTOMER' }),
    );
  });

  it('nomor sudah terdaftar: galat ada di kolom nomor HP, tanpa banner', async () => {
    const { RegisterError } = jest.requireActual<
      typeof import('../sync/client')
    >('../sync/client');
    mockRegister.mockRejectedValueOnce(
      new RegisterError('Nomor HP ini sudah terdaftar', 409),
    );

    const { pohon, onBerhasil } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(pohon.getByText('Nomor HP ini sudah terdaftar')).toBeTruthy();
    });
    expect(pohon.getAllByText('Nomor HP ini sudah terdaftar')).toHaveLength(1);
    expect(onBerhasil).not.toHaveBeenCalled();
    expect(mockLogin).not.toHaveBeenCalled();
    expect(mockHapticError).toHaveBeenCalledTimes(1);
    expect(mockJumlahGetar).toBe(1);
    expect(tandaBenar(pohon)).toHaveLength(1);

    fireEvent.changeText(pohon.getByTestId('daftar-hp'), '0812 3456 7891');

    expect(pohon.queryByText('Nomor HP ini sudah terdaftar')).toBeNull();
  });

  it('galat server lain: banner berisi pesan dari server', async () => {
    const { RegisterError } = jest.requireActual<
      typeof import('../sync/client')
    >('../sync/client');
    mockRegister.mockRejectedValueOnce(new RegisterError('Nama wajib diisi', 400));

    const { pohon } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(pohon.getByText('Nama wajib diisi')).toBeTruthy();
    });
    expect(pohon.getAllByText('Nama wajib diisi')).toHaveLength(1);
  });

  it('galat jaringan: banner menyebut gagal terhubung ke server', async () => {
    mockRegister.mockRejectedValueOnce(new Error('jaringan putus'));

    const { pohon } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(pohon.getByText('Gagal terhubung ke server. Coba lagi.')).toBeTruthy();
    });
  });

  describe('kiriman pertama tidak dijawab, padahal akunnya sudah jadi', () => {
    const { InvalidCredentialsError, RegisterError } = jest.requireActual<
      typeof import('../sync/client')
    >('../sync/client');
    const AKUN = { ...JAWABAN_SUKSES, user: { ...JAWABAN_SUKSES.user, role: 'CUSTOMER' } };

    /** Kirim sekali tanpa jawaban, lalu siapkan jawaban 409 untuk kiriman kedua. */
    async function kirimTanpaJawaban(galat: Error): Promise<HasilRender> {
      mockRegister
        .mockRejectedValueOnce(galat)
        .mockRejectedValue(new RegisterError('Nomor HP ini sudah terdaftar', 409));
      const hasil = renderForm();
      isiBenar(hasil.pohon);
      fireEvent.press(hasil.pohon.getByTestId('daftar-kirim'));
      await waitFor(() => {
        expect(mockHapticError).toHaveBeenCalledTimes(1);
      });
      return hasil;
    }

    it.each([
      ['habis waktu', Object.assign(new Error('dibatalkan'), { name: 'AbortError' })],
      ['galat jaringan', new TypeError('Network request failed')],
      ['server 500', new RegisterError('Pendaftaran gagal. Coba lagi.', 500)],
    ])('%s: kirim lagi langsung masuk ke akun itu', async (_sebab, galat) => {
      mockLogin.mockResolvedValueOnce(AKUN);
      const { pohon, onBerhasil } = await kirimTanpaJawaban(galat);

      fireEvent.press(pohon.getByTestId('daftar-kirim'));

      await waitFor(() => {
        expect(onBerhasil).toHaveBeenCalledTimes(1);
      });
      expect(mockLogin).toHaveBeenCalledWith('081234567890', 'password123');
      expect(mockStartLocalSession).toHaveBeenCalledWith('token-abc', 'user-abc', mockDatabase);
      expect(pohon.queryByText('Nomor HP ini sudah terdaftar')).toBeNull();
    });

    it.each([
      ['kata sandinya beda', () => mockLogin.mockRejectedValueOnce(new InvalidCredentialsError('salah'))],
      ['perannya beda', () => mockLogin.mockResolvedValueOnce(JAWABAN_SUKSES)],
    ])('%s: nomor itu milik akun lain, galat nomor HP tetap tampil', async (_sebab, siapkan) => {
      siapkan();
      const { pohon, onBerhasil } = await kirimTanpaJawaban(new Error('putus'));

      fireEvent.press(pohon.getByTestId('daftar-kirim'));

      await waitFor(() => {
        expect(pohon.getByText('Nomor HP ini sudah terdaftar')).toBeTruthy();
      });
      expect(mockStartLocalSession).not.toHaveBeenCalled();
      expect(onBerhasil).not.toHaveBeenCalled();
    });

    it('masuknya juga tidak dijawab: banner jaringan, lalu kirim berikutnya berhasil', async () => {
      mockLogin.mockRejectedValueOnce(new Error('putus')).mockResolvedValueOnce(AKUN);
      const { pohon, onBerhasil } = await kirimTanpaJawaban(new Error('putus'));

      fireEvent.press(pohon.getByTestId('daftar-kirim'));
      await waitFor(() => {
        expect(mockHapticError).toHaveBeenCalledTimes(2);
      });
      expect(pohon.getByText('Gagal terhubung ke server. Coba lagi.')).toBeTruthy();

      fireEvent.press(pohon.getByTestId('daftar-kirim'));
      await waitFor(() => {
        expect(onBerhasil).toHaveBeenCalledTimes(1);
      });
    });

    it('kiriman kedua ditolak karena sebab lain: pesannya tampil, tidak mencoba masuk', async () => {
      const { pohon } = await kirimTanpaJawaban(new Error('putus'));
      mockRegister.mockRejectedValueOnce(new RegisterError('Nama terlalu panjang', 400));

      fireEvent.press(pohon.getByTestId('daftar-kirim'));

      await waitFor(() => {
        expect(pohon.getByText('Nama terlalu panjang')).toBeTruthy();
      });
      expect(mockLogin).not.toHaveBeenCalled();
    });

    it('nomornya diganti dulu: tidak mencoba masuk', async () => {
      const { pohon } = await kirimTanpaJawaban(new Error('putus'));

      fireEvent.changeText(pohon.getByTestId('daftar-hp'), '0812 3456 7891');
      fireEvent.press(pohon.getByTestId('daftar-kirim'));

      await waitFor(() => {
        expect(pohon.getByText('Nomor HP ini sudah terdaftar')).toBeTruthy();
      });
      expect(mockLogin).not.toHaveBeenCalled();
    });
  });

  it('hitung data belum terkirim gagal: daftar tetap diteruskan', async () => {
    const peringatan = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockCountUnsentData.mockRejectedValueOnce(new Error('basis data mati'));
    mockRegister.mockResolvedValueOnce(JAWABAN_SUKSES);

    const { pohon, onBerhasil } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(onBerhasil).toHaveBeenCalledTimes(1);
    });
    expect(mockRegister).toHaveBeenCalledTimes(1);
    expect(peringatan).toHaveBeenCalledWith(
      '[FormDaftar] countUnsentData failed:',
      expect.any(Error),
    );
  });

  it('pilihan peran tidak bisa diganti selama mengirim', async () => {
    let selesai: ((nilai: unknown) => void) | null = null;
    mockRegister.mockImplementationOnce(
      () =>
        new Promise((selesaiDaftar) => {
          selesai = selesaiDaftar;
        }),
    );

    const { pohon } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('daftar-kirim'));

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledTimes(1);
    });
    expect(pohon.getByLabelText('Driver').props.accessibilityState).toEqual({
      checked: false,
      disabled: true,
    });

    await act(async () => {
      selesai?.(JAWABAN_SUKSES);
    });
  });

  it('fokus berantai: next di nama memfokus nomor HP, next di nomor HP memfokus sandi', () => {
    const { pohon } = renderForm();

    expect(warnaTepi(pohon, 'daftar-hp')).not.toBe(themes.gelap.focus);

    fireEvent(pohon.getByTestId('daftar-nama'), 'submitEditing');

    expect(warnaTepi(pohon, 'daftar-hp')).toBe(themes.gelap.focus);
    expect(warnaTepi(pohon, 'daftar-sandi')).not.toBe(themes.gelap.focus);

    fireEvent(pohon.getByTestId('daftar-hp'), 'submitEditing');

    expect(warnaTepi(pohon, 'daftar-sandi')).toBe(themes.gelap.focus);
  });

  it('go di kata sandi mengirim form', async () => {
    mockRegister.mockResolvedValueOnce(JAWABAN_SUKSES);

    const { pohon, onBerhasil } = renderForm();

    isiBenar(pohon);
    fireEvent(pohon.getByTestId('daftar-sandi'), 'submitEditing');

    await waitFor(() => {
      expect(onBerhasil).toHaveBeenCalledTimes(1);
    });
  });

  it('tautan Masuk memanggil onKeMasuk', () => {
    const { pohon, onKeMasuk } = renderForm();

    fireEvent.press(pohon.getByTestId('ke-masuk'));

    expect(onKeMasuk).toHaveBeenCalledTimes(1);
  });

  it('anak form masuk dari kanan dengan jeda yang bertingkat', () => {
    const kanan = jest.spyOn(presets, 'masukDariKanan');
    const bawah = jest.spyOn(presets, 'enterFromBelow');

    renderForm({ arahMasuk: 'kanan' });

    expect(kanan.mock.calls.map((panggilan) => panggilan[0])).toEqual([
      200, 250, 300, 350, 400, 450, 500,
    ]);
    expect(bawah).not.toHaveBeenCalled();
  });

  it('arah diam tidak memanggil preset gerak apa pun', () => {
    const kanan = jest.spyOn(presets, 'masukDariKanan');
    const bawah = jest.spyOn(presets, 'enterFromBelow');

    renderForm({ arahMasuk: 'diam' });

    expect(kanan).not.toHaveBeenCalled();
    expect(bawah).not.toHaveBeenCalled();
  });
});
