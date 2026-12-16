/**
 * Tes form Masuk.
 *
 * Yang diuji: isi form yang tampil, aturan isian kolom, alur kirim, dan
 * gerak anak form saat form dipasang.
 */

import React from 'react';
import { Keyboard } from 'react-native';
import {
  act,
  fireEvent,
  render,
  waitFor,
  type RenderResult,
} from '@testing-library/react-native';

import { FormMasuk, type FormMasukProps } from './FormMasuk';
import * as presets from '../components/motion/presets';
import { CheckMark } from '../components/motion/CheckMark';

const mockLogin = jest.fn();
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
    login: (...args: unknown[]) => mockLogin(...args),
  };
});

jest.mock('../sync/localData', () => ({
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

/** Panggil dari tes yang butuh menutup panggilan yang belum selesai. */
type Selesaikan = (nilai: unknown) => void;

interface HasilRender {
  pohon: RenderResult;
  onTutupBannerSesi: jest.Mock<void, []>;
  onBerhasil: jest.Mock<void, []>;
  onKeDaftar: jest.Mock<void, []>;
  onTenangBerubah: jest.Mock<void, [boolean]>;
}

/** Render form Masuk dengan props bawaan. */
function renderForm(props: Partial<FormMasukProps> = {}): HasilRender {
  const onTutupBannerSesi = jest.fn<void, []>();
  const onBerhasil = jest.fn<void, []>();
  const onKeDaftar = jest.fn<void, []>();
  const onTenangBerubah = jest.fn<void, [boolean]>();
  const pohon = render(
    <FormMasuk
      arahMasuk="bawah"
      bannerSesi={false}
      onTutupBannerSesi={onTutupBannerSesi}
      onBerhasil={onBerhasil}
      onKeDaftar={onKeDaftar}
      onTenangBerubah={onTenangBerubah}
      insetBawah={0}
      {...props}
    />,
  );
  return {
    pohon,
    onTutupBannerSesi,
    onBerhasil,
    onKeDaftar,
    onTenangBerubah,
  };
}

/** Isi kedua kolom dengan isi yang benar. */
function isiBenar(pohon: RenderResult): void {
  fireEvent.changeText(pohon.getByTestId('masuk-hp'), '0812 3456-7890');
  fireEvent.changeText(pohon.getByTestId('masuk-sandi'), 'password123');
}

/** Nilai tenang yang terakhir dilaporkan. */
function tenangTerakhir(onTenangBerubah: jest.Mock<void, [boolean]>): boolean {
  const panggilan = onTenangBerubah.mock.calls;
  return panggilan[panggilan.length - 1][0];
}

describe('FormMasuk', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockJumlahGetar = 0;
    mockLogin.mockReset();
    mockStartLocalSession.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('isi form tampil: judul, label, placeholder, tombol, dan tautan Daftar', () => {
    const { pohon } = renderForm();

    expect(pohon.getAllByText('Masuk')).toHaveLength(2);
    expect(pohon.getByText('Nomor HP')).toBeTruthy();
    expect(pohon.getByPlaceholderText('Contoh: 0812 3456 7890')).toBeTruthy();
    expect(pohon.getByText('Kata sandi')).toBeTruthy();
    expect(pohon.getByPlaceholderText('Kata sandi Anda')).toBeTruthy();
    expect(pohon.getByTestId('masuk-kirim')).toBeTruthy();
    expect(pohon.getByText('Belum punya akun?')).toBeTruthy();
    expect(pohon.getByText('Daftar')).toBeTruthy();
  });

  it('kirim kosong: dua kolom bergetar, galat tampil, dan login tidak dipanggil', async () => {
    const { pohon } = renderForm();

    fireEvent.press(pohon.getByTestId('masuk-kirim'));

    await waitFor(() => {
      expect(pohon.getByText('Nomor HP wajib diisi')).toBeTruthy();
    });
    expect(pohon.getByText('Kata sandi wajib diisi')).toBeTruthy();
    expect(mockLogin).not.toHaveBeenCalled();
    expect(mockHapticError).toHaveBeenCalledTimes(1);
    expect(Keyboard.dismiss).toHaveBeenCalled();
    expect(mockJumlahGetar).toBe(2);
  });

  it('kirim dengan nomor pendek dan sandi pendek: hanya galat sandi yang tampil', async () => {
    const { pohon } = renderForm();

    fireEvent.changeText(pohon.getByTestId('masuk-hp'), '0812');
    fireEvent.changeText(pohon.getByTestId('masuk-sandi'), '1234567');
    fireEvent.press(pohon.getByTestId('masuk-kirim'));

    await waitFor(() => {
      expect(pohon.getByText('Kata sandi minimal 8 karakter')).toBeTruthy();
    });
    expect(pohon.queryByText('Nomor HP wajib diisi')).toBeNull();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('galat kolom belum tampil sebelum kolom ditinggalkan, tampil sesudah blur', () => {
    const { pohon } = renderForm();

    fireEvent.changeText(pohon.getByTestId('masuk-sandi'), 'abc');
    expect(pohon.queryByText('Kata sandi minimal 8 karakter')).toBeNull();

    fireEvent(pohon.getByTestId('masuk-sandi'), 'blur');
    expect(pohon.getByText('Kata sandi minimal 8 karakter')).toBeTruthy();
  });

  it('isi benar lalu blur tidak memunculkan tanda benar', () => {
    const { pohon } = renderForm();

    isiBenar(pohon);
    fireEvent(pohon.getByTestId('masuk-hp'), 'blur');
    fireEvent(pohon.getByTestId('masuk-sandi'), 'blur');

    expect(pohon.queryByTestId('tanda-benar')).toBeNull();
  });

  it('berhasil: nomor dibersihkan, sesi lokal dimulai, dan tombol jadi selesai', async () => {
    mockLogin.mockResolvedValueOnce({
      token: 'token-abc',
      user: { id: 'user-abc', role: 'CUSTOMER', name: 'A', phone: '08123' },
    });
    mockStartLocalSession.mockResolvedValueOnce({ ok: true });

    const { pohon, onBerhasil } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('masuk-kirim'));

    await waitFor(() => {
      expect(onBerhasil).toHaveBeenCalledTimes(1);
    });
    expect(mockLogin).toHaveBeenCalledWith('081234567890', 'password123');
    expect(mockStartLocalSession).toHaveBeenCalledWith(
      'token-abc',
      'user-abc',
      mockDatabase,
    );
    expect(pohon.UNSAFE_getByType(CheckMark)).toBeTruthy();

    fireEvent.press(pohon.getByTestId('masuk-kirim'));
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  it('sesi lokal ditolak: banner memuat jumlah data yang belum terkirim', async () => {
    mockLogin.mockResolvedValueOnce({
      token: 'token-abc',
      user: { id: 'user-abc', role: 'CUSTOMER', name: 'A', phone: '08123' },
    });
    mockStartLocalSession.mockResolvedValueOnce({ ok: false, unsentCount: 4 });

    const { pohon, onBerhasil } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('masuk-kirim'));

    await waitFor(() => {
      expect(
        pohon.getByText(/HP ini masih menyimpan 4 data dari akun yang terakhir masuk/),
      ).toBeTruthy();
    });
    expect(onBerhasil).not.toHaveBeenCalled();
    expect(mockHapticError).toHaveBeenCalledTimes(1);
  });

  it('kredensial salah: banner tampil, kirim berikutnya hilangkan banner', async () => {
    const { InvalidCredentialsError } = jest.requireActual<
      typeof import('../sync/client')
    >('../sync/client');
    mockLogin.mockRejectedValueOnce(
      new InvalidCredentialsError('Nomor HP atau kata sandi salah'),
    );

    const { pohon } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('masuk-kirim'));

    await waitFor(() => {
      expect(pohon.getByText('Nomor HP atau kata sandi salah')).toBeTruthy();
    });

    mockLogin.mockImplementationOnce(() => new Promise(() => {}));
    fireEvent.press(pohon.getByTestId('masuk-kirim'));

    await waitFor(() => {
      expect(pohon.queryByText('Nomor HP atau kata sandi salah')).toBeNull();
    });
  });

  it('galat lain: banner menyebut gagal terhubung ke server', async () => {
    mockLogin.mockRejectedValueOnce(new Error('jaringan putus'));

    const { pohon } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('masuk-kirim'));

    await waitFor(() => {
      expect(pohon.getByText('Gagal terhubung ke server. Coba lagi.')).toBeTruthy();
    });
  });

  it('banner sesi tampil dan tombolnya menutup banner', () => {
    const { pohon, onTutupBannerSesi } = renderForm({ bannerSesi: true });

    expect(pohon.getByText('Sesi Anda berakhir')).toBeTruthy();
    expect(
      pohon.getByText(
        'Masuk lagi untuk melanjutkan. Data yang belum terkirim tetap ' +
          'tersimpan dan dikirim setelah Anda masuk dengan akun yang sama.',
      ),
    ).toBeTruthy();

    fireEvent.press(pohon.getByLabelText('Tutup'));
    expect(onTutupBannerSesi).toHaveBeenCalledTimes(1);
  });

  it('banner sesi tidak tampil kalau tidak diminta', () => {
    const { pohon } = renderForm({ bannerSesi: false });

    expect(pohon.queryByText('Sesi Anda berakhir')).toBeNull();
  });

  it('kirim papan ketik di nomor HP memfokus kolom kata sandi', () => {
    const { pohon, onTenangBerubah } = renderForm();

    expect(tenangTerakhir(onTenangBerubah)).toBe(true);

    fireEvent(pohon.getByTestId('masuk-hp'), 'submitEditing');

    expect(tenangTerakhir(onTenangBerubah)).toBe(false);
  });

  it('kirim papan ketik di kata sandi dengan isi benar memanggil login', async () => {
    mockLogin.mockResolvedValueOnce({
      token: 'token-abc',
      user: { id: 'user-abc', role: 'CUSTOMER', name: 'A', phone: '08123' },
    });
    mockStartLocalSession.mockResolvedValueOnce({ ok: true });

    const { pohon } = renderForm();

    isiBenar(pohon);
    fireEvent(pohon.getByTestId('masuk-sandi'), 'submitEditing');

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledTimes(1);
    });
  });

  it('propsi kolom sesuai dengan kegunaan tiap kolom', () => {
    const { pohon } = renderForm();

    const nomor = pohon.getByTestId('masuk-hp').props as {
      returnKeyType: string;
      blurOnSubmit: boolean;
      autoComplete: string;
      textContentType: string;
      keyboardType: string;
    };
    expect(nomor.returnKeyType).toBe('next');
    expect(nomor.blurOnSubmit).toBe(false);
    expect(nomor.autoComplete).toBe('tel');
    expect(nomor.textContentType).toBe('telephoneNumber');
    expect(nomor.keyboardType).toBe('phone-pad');

    const sandi = pohon.getByTestId('masuk-sandi').props as {
      returnKeyType: string;
      autoComplete: string;
      textContentType: string;
      autoCapitalize: string;
      autoCorrect: boolean;
      secureTextEntry: boolean;
    };
    expect(sandi.returnKeyType).toBe('go');
    expect(sandi.autoComplete).toBe('password');
    expect(sandi.textContentType).toBe('password');
    expect(sandi.autoCapitalize).toBe('none');
    expect(sandi.autoCorrect).toBe(false);
    expect(sandi.secureTextEntry).toBe(true);
  });

  it('keadaan tenang berubah sesuai isi dan fokus kolom', () => {
    const { pohon, onTenangBerubah } = renderForm();

    expect(tenangTerakhir(onTenangBerubah)).toBe(true);

    fireEvent(pohon.getByTestId('masuk-hp'), 'focus');
    expect(tenangTerakhir(onTenangBerubah)).toBe(false);

    fireEvent(pohon.getByTestId('masuk-hp'), 'blur');
    expect(tenangTerakhir(onTenangBerubah)).toBe(true);

    fireEvent.changeText(pohon.getByTestId('masuk-hp'), '0812');
    expect(tenangTerakhir(onTenangBerubah)).toBe(false);

    fireEvent.changeText(pohon.getByTestId('masuk-hp'), '');
    expect(tenangTerakhir(onTenangBerubah)).toBe(true);
  });

  it('keadaan tenang salah selama sedang kirim', async () => {
    let selesai: Selesaikan | null = null;
    mockLogin.mockImplementationOnce(
      () =>
        new Promise((selesaiKirim) => {
          selesai = selesaiKirim;
        }),
    );

    const { pohon, onTenangBerubah } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('masuk-kirim'));

    await waitFor(() => {
      expect(pohon.getByTestId('masuk-kirim').props.accessibilityState).toEqual({
        disabled: true,
        busy: true,
      });
    });
    expect(tenangTerakhir(onTenangBerubah)).toBe(false);

    await act(async () => {
      selesai?.({ token: 'token-abc', user: { id: 'user-abc' } });
    });
  });

  it('mata kata sandi membalik tampilan dan label tombolnya', () => {
    const { pohon } = renderForm();

    expect(pohon.getByTestId('masuk-sandi').props.secureTextEntry).toBe(true);

    fireEvent.press(pohon.getByLabelText('Tampilkan kata sandi'));

    expect(pohon.getByTestId('masuk-sandi').props.secureTextEntry).toBe(false);
    expect(pohon.getByLabelText('Sembunyikan kata sandi')).toBeTruthy();
  });

  it('selama kirim tautan Daftar tidak bisa ditekan', async () => {
    let selesai: Selesaikan | null = null;
    mockLogin.mockImplementationOnce(
      () =>
        new Promise((selesaiKirim) => {
          selesai = selesaiKirim;
        }),
    );

    const { pohon, onKeDaftar } = renderForm();

    isiBenar(pohon);
    fireEvent.press(pohon.getByTestId('masuk-kirim'));
    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledTimes(1);
    });

    fireEvent.press(pohon.getByTestId('ke-daftar'));
    expect(onKeDaftar).not.toHaveBeenCalled();

    await act(async () => {
      selesai?.({ token: 'token-abc', user: { id: 'user-abc' } });
    });
  });

  it('tautan Daftar bisa ditekan saat tidak sedang kirim', () => {
    const { pohon, onKeDaftar } = renderForm();

    fireEvent.press(pohon.getByTestId('ke-daftar'));

    expect(onKeDaftar).toHaveBeenCalledTimes(1);
  });

  it('anak form masuk dari bawah dengan jeda yang bertingkat', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');
    const kiri = jest.spyOn(presets, 'masukDariKiri');

    renderForm({ arahMasuk: 'bawah' });

    expect(bawah.mock.calls.map((panggilan) => panggilan[0])).toEqual([
      380, 430, 480, 530, 580,
    ]);
    expect(kiri).not.toHaveBeenCalled();
  });

  it('anak form masuk dari kiri dengan jeda yang bertingkat', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');
    const kiri = jest.spyOn(presets, 'masukDariKiri');

    renderForm({ arahMasuk: 'kiri' });

    expect(kiri.mock.calls.map((panggilan) => panggilan[0])).toEqual([
      200, 250, 300, 350, 400,
    ]);
    expect(bawah).not.toHaveBeenCalled();
  });

  it('anak form menunggu pembuka', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');

    renderForm({ arahMasuk: 'bawah', jedaMuncul: 3380 });

    expect(bawah.mock.calls.map((panggilan) => panggilan[0])).toEqual([
      3380, 3430, 3480, 3530, 3580,
    ]);
  });

  it('arah diam tidak memanggil preset gerak apa pun', () => {
    const bawah = jest.spyOn(presets, 'enterFromBelow');
    const kiri = jest.spyOn(presets, 'masukDariKiri');

    renderForm({ arahMasuk: 'diam' });

    expect(bawah).not.toHaveBeenCalled();
    expect(kiri).not.toHaveBeenCalled();
  });
});
