/**
 * Tes baris wilayah peta offline.
 *
 * Satu baris menampilkan keadaan unduhan satu wilayah: belum, sedang
 * mengunduh, terputus, atau tersimpan. Tiap keadaan punya keterangan dan
 * tombolnya sendiri.
 */

import React from 'react';
import { View } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { BarisWilayah } from './BarisWilayah';
import type { BarisWilayah as DataWilayah } from './useWilayahPeta';
import { Icon } from '../theme/Icon';

/** Baris wilayah untuk tes, bisa diubah sebagian. */
function baris(ubah: Partial<DataWilayah> = {}): DataWilayah {
  return {
    nama: 'kuta-badung',
    label: 'Kuta',
    jenis: 'belum',
    persen: 0,
    ukuran: '',
    tersendat: false,
    bisaBatal: false,
    ...ubah,
  };
}

interface Opsi {
  wilayah?: DataWilayah;
  online?: boolean;
  tanpaSinyal?: boolean;
  onUnduh?: jest.Mock;
  onBatal?: jest.Mock;
  onLanjutkan?: jest.Mock;
  onHapus?: jest.Mock;
}

/** Pasang satu baris wilayah dengan keadaan bawaan. */
function tampilkan(opsi: Opsi = {}) {
  const onUnduh = opsi.onUnduh ?? jest.fn();
  const onBatal = opsi.onBatal ?? jest.fn();
  const onLanjutkan = opsi.onLanjutkan ?? jest.fn();
  const onHapus = opsi.onHapus ?? jest.fn();

  const pohon = render(
    <BarisWilayah
      wilayah={opsi.wilayah ?? baris()}
      online={opsi.online ?? true}
      tanpaSinyal={opsi.tanpaSinyal ?? false}
      onUnduh={onUnduh}
      onBatal={onBatal}
      onLanjutkan={onLanjutkan}
      onHapus={onHapus}
    />,
  );

  return { pohon, onUnduh, onBatal, onLanjutkan, onHapus };
}

describe('baris wilayah peta', () => {
  it('wilayah yang belum diunduh menampilkan keterangan dan tombol unduh', () => {
    const { pohon } = tampilkan();

    expect(pohon.getByText('Kuta')).toBeTruthy();
    expect(pohon.getByText('Belum diunduh')).toBeTruthy();
    expect(pohon.getByText('Unduh')).toBeTruthy();
    expect(pohon.queryByText('Batal')).toBeNull();
    expect(pohon.queryByText('Lanjutkan')).toBeNull();
  });

  it('wilayah yang sedang mengunduh menampilkan keterangan dan tombol batal', () => {
    const { pohon } = tampilkan({ wilayah: baris({ jenis: 'mengunduh', persen: 40 }) });

    expect(pohon.getByText('Mengunduh')).toBeTruthy();
    expect(pohon.getByText('40%', { includeHiddenElements: true })).toBeTruthy();
    expect(pohon.getByText('Batal')).toBeTruthy();
    expect(pohon.queryByText('Unduh')).toBeNull();
  });

  it('unduhan yang kehilangan sinyal menyebut menunggu sinyal', () => {
    const { pohon } = tampilkan({
      wilayah: baris({ jenis: 'mengunduh', persen: 40 }),
      tanpaSinyal: true,
    });

    expect(pohon.getByText('Menunggu sinyal')).toBeTruthy();
  });

  it('unduhan yang tersendat menyebut dicoba lagi', () => {
    const { pohon } = tampilkan({
      wilayah: baris({ jenis: 'mengunduh', persen: 40, tersendat: true }),
    });

    expect(pohon.getByText('Tersendat, dicoba lagi')).toBeTruthy();
  });

  it('wilayah yang terputus menampilkan keterangan dan tombol lanjutkan', () => {
    const { pohon } = tampilkan({ wilayah: baris({ jenis: 'terputus', persen: 20 }) });

    expect(pohon.getByText('Belum selesai')).toBeTruthy();
    expect(pohon.getByText('Lanjutkan')).toBeTruthy();
    expect(pohon.queryByText('Unduh')).toBeNull();
  });

  it('wilayah yang tersimpan menampilkan ukuran dan tombol hapus', () => {
    const { pohon } = tampilkan({
      wilayah: baris({ jenis: 'tersimpan', persen: 100, ukuran: '2,9 MB' }),
    });

    expect(pohon.getByText('Tersimpan \u00b7 2,9 MB')).toBeTruthy();
    expect(pohon.queryByText('Unduh')).toBeNull();
    expect(pohon.queryByText('Lanjutkan')).toBeNull();
    const ikon = pohon.UNSAFE_getAllByType(Icon).map((el) => el.props.name);
    expect(ikon).toContain('delete');
  });

  it('tombol unduh mati waktu jaringan offline', () => {
    const { pohon } = tampilkan({ online: false });

    expect(pohon.getByLabelText('Unduh peta Kuta').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('tombol lanjutkan mati waktu jaringan offline', () => {
    const { pohon } = tampilkan({
      wilayah: baris({ jenis: 'terputus', persen: 20 }),
      online: false,
    });

    expect(pohon.getByLabelText('Lanjutkan unduhan Kuta').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('tombol batal mati kalau unduhan belum boleh dibatalkan', () => {
    const { pohon } = tampilkan({ wilayah: baris({ jenis: 'mengunduh', persen: 40 }) });

    expect(pohon.getByLabelText('Batalkan unduhan Kuta').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it('tombol batal hidup kalau unduhan boleh dibatalkan', () => {
    const { pohon } = tampilkan({
      wilayah: baris({ jenis: 'mengunduh', persen: 40, bisaBatal: true }),
    });

    expect(pohon.getByLabelText('Batalkan unduhan Kuta').props.accessibilityState).toMatchObject({
      disabled: false,
    });
  });

  it('tiap tombol punya label sendiri', () => {
    const belum = tampilkan();
    expect(belum.pohon.getByLabelText('Unduh peta Kuta')).toBeTruthy();

    const mengunduh = tampilkan({ wilayah: baris({ jenis: 'mengunduh', persen: 40 }) });
    expect(mengunduh.pohon.getByLabelText('Batalkan unduhan Kuta')).toBeTruthy();

    const terputus = tampilkan({ wilayah: baris({ jenis: 'terputus', persen: 20 }) });
    expect(terputus.pohon.getByLabelText('Lanjutkan unduhan Kuta')).toBeTruthy();

    const tersimpan = tampilkan({
      wilayah: baris({ jenis: 'tersimpan', persen: 100, ukuran: '2,9 MB' }),
    });
    expect(tersimpan.pohon.getByLabelText('Hapus peta Kuta')).toBeTruthy();
  });

  it('kolom teks dibaca sebagai satu kalimat', () => {
    const belum = tampilkan();
    expect(belum.pohon.getByLabelText('Kuta, Belum diunduh')).toBeTruthy();

    const mengunduh = tampilkan({ wilayah: baris({ jenis: 'mengunduh', persen: 40 }) });
    expect(mengunduh.pohon.getByLabelText('Kuta, Mengunduh, 40 persen')).toBeTruthy();

    const terputus = tampilkan({ wilayah: baris({ jenis: 'terputus', persen: 20 }) });
    expect(terputus.pohon.getByLabelText('Kuta, Belum selesai, 20 persen')).toBeTruthy();

    const tersimpan = tampilkan({
      wilayah: baris({ jenis: 'tersimpan', persen: 100, ukuran: '2,9 MB' }),
    });
    expect(tersimpan.pohon.getByLabelText('Kuta, Tersimpan \u00b7 2,9 MB')).toBeTruthy();
  });

  it('tombol unduh meneruskan nama wilayah', () => {
    const { pohon, onUnduh } = tampilkan();

    fireEvent.press(pohon.getByText('Unduh'));

    expect(onUnduh).toHaveBeenCalledWith('kuta-badung');
  });

  it('tombol batal meneruskan nama wilayah', () => {
    const { pohon, onBatal } = tampilkan({
      wilayah: baris({ jenis: 'mengunduh', persen: 40, bisaBatal: true }),
    });

    fireEvent.press(pohon.getByText('Batal'));

    expect(onBatal).toHaveBeenCalledWith('kuta-badung');
  });

  it('tombol lanjutkan meneruskan nama wilayah', () => {
    const { pohon, onLanjutkan } = tampilkan({
      wilayah: baris({ jenis: 'terputus', persen: 20 }),
    });

    fireEvent.press(pohon.getByText('Lanjutkan'));

    expect(onLanjutkan).toHaveBeenCalledWith('kuta-badung');
  });

  it('tombol hapus meneruskan nama wilayah', () => {
    const { pohon, onHapus } = tampilkan({
      wilayah: baris({ jenis: 'tersimpan', persen: 100, ukuran: '2,9 MB' }),
    });

    fireEvent.press(pohon.getByLabelText('Hapus peta Kuta'));

    expect(onHapus).toHaveBeenCalledWith('kuta-badung');
  });

  it('keterangan yang berganti masuk dengan gerak pudar', () => {
    const { pohon } = tampilkan();

    const gerakAwal = pohon
      .UNSAFE_getAllByType(View)
      .filter((el) => el.props.entering !== undefined);
    expect(gerakAwal).toHaveLength(0);

    pohon.rerender(
      <BarisWilayah
        wilayah={baris({ jenis: 'mengunduh', persen: 40 })}
        online
        tanpaSinyal={false}
        onUnduh={jest.fn()}
        onBatal={jest.fn()}
        onLanjutkan={jest.fn()}
        onHapus={jest.fn()}
      />,
    );

    const gerak = pohon
      .UNSAFE_getAllByType(View)
      .filter((el) => el.props.entering !== undefined);
    expect(gerak.length).toBeGreaterThan(0);
    expect(pohon.getByText('Mengunduh')).toBeTruthy();
  });
});
