/**
 * Tes panel merek layar Masuk.
 *
 * Yang diuji: isi panel dan gambarnya, urutan gerak waktu pemasangan, dan
 * perubahan panel saat layar berganti ke Daftar lalu kembali.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { Circle, Path } from 'react-native-svg';

import { PanelMerek } from './PanelMerek';
import { jalurPanel, tataPanel, type ModePanel } from './hitunganPanel';
import * as presets from '../components/motion/presets';
import { ANGGUK_RIDER } from '../components/motion/presets';
import { Logo } from '../theme/Logo';
import { motion } from '../theme/tokens';

/** Keadaan lambai yang terakhir dipakai panel. */
var mockAktifLambai: boolean | null = null;
/** Berapa kali helm diminta berayun. */
var mockJumlahAyunkan = 0;
/** Jeda ayunan helm yang terakhir dipakai. */
var mockJedaAyunkan: number | null = null;
/** Sudut ayunan helm yang dipakai panel. */
var mockSudut: { value: number } | null = null;
/** Nilai jarak pengendara yang terakhir dikirim ke gambarnya. */
var mockJarakPengandar: { value: number } | null = null;

jest.mock('../components/motion/useLambai', () => {
  const reanimatedMod = require('react-native-reanimated');
  return {
    useLambai: (aktif: boolean): {
      lengan: unknown;
      tangan: unknown;
      badan: unknown;
    } => {
      mockAktifLambai = aktif;
      return {
        lengan: reanimatedMod.useSharedValue(0),
        tangan: reanimatedMod.useSharedValue(0),
        badan: reanimatedMod.useSharedValue(0),
      };
    },
  };
});

jest.mock('../components/motion/useAyunHelm', () => {
  const sudut = { value: 0 };
  const ayunkan = jest.fn((jeda?: number) => {
    mockJumlahAyunkan += 1;
    mockJedaAyunkan = jeda ?? 0;
  });
  return {
    useAyunHelm: () => {
      mockSudut = sudut;
      return { sudut, ayunkan };
    },
  };
});

jest.mock('./PengendaraDiJalur', () => ({
  PengendaraDiJalur: (props: { jarak: { value: number } }) => {
    mockJarakPengandar = props.jarak;
    return null;
  },
}));

/** Props dasar panel saat tes. */
const DASAR = {
  lebar: 360,
  tinggiMasuk: 384,
  jarakAtasMasuk: 64,
  tinggiDaftar: 262,
  jarakAtasDaftar: 64,
  mode: 'masuk' as ModePanel,
  pergi: false,
  bolehLambai: true,
};

/** Membaca gaya satu bagian panel. */
function gaya(pohon: RenderResult, testID: string): Record<string, unknown> {
  const gayaMentah = StyleSheet.flatten(
    pohon.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );
  return (gayaMentah ?? {}) as Record<string, unknown>;
}

/**
 * Render ulang panel supaya gaya animasinya ikut terbaca.
 *
 * Nilai animasi diubah di efek, jadi baru terbaca pada render berikutnya.
 */
function renderUlang(
  pohon: RenderResult,
  props: Partial<typeof DASAR>,
): RenderResult {
  pohon.rerender(<PanelMerek {...DASAR} {...props} />);
  return pohon;
}

describe('PanelMerek', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockAktifLambai = null;
    mockJumlahAyunkan = 0;
    mockJedaAyunkan = null;
    mockJarakPengandar = null;
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('nama dan kalimat merek tampil, logo disembunyikan dari pembaca layar', () => {
    const pohon = render(<PanelMerek {...DASAR} />);

    expect(pohon.getByText('M Delivery')).toBeTruthy();
    expect(pohon.getByText(/Sinyal boleh hilang/)).toBeTruthy();
    expect(pohon.getByText('order tetap jalan')).toBeTruthy();

    const logo = pohon.getByTestId('panel-logo', { includeHiddenElements: true });
    expect(logo.props.accessibilityElementsHidden).toBe(true);
    expect(logo.props.importantForAccessibility).toBe('no-hide-descendants');

    const gambar = pohon.UNSAFE_getByType(Logo);
    expect(gambar.props.height).toBe(129);
    expect(gambar.props.ayun).toBe(mockSudut);
  });

  it('lapisan rute disembunyikan dari pembaca layar', () => {
    const pohon = render(<PanelMerek {...DASAR} />);

    for (const testID of ['rute-cahaya', 'rute-garis', 'rute-titik']) {
      const lapisan = pohon.getByTestId(testID, { includeHiddenElements: true });
      expect(lapisan.props.accessibilityElementsHidden).toBe(true);
      expect(lapisan.props.importantForAccessibility).toBe('no-hide-descendants');
    }
  });

  it('rute digambar dengan jalur yang sama dan titik di ujungnya', () => {
    const pohon = render(<PanelMerek {...DASAR} />);
    const jalur = jalurPanel(360, 384);

    const semua = pohon.UNSAFE_getAllByType(Path);
    const paths = semua.filter((satu) => satu.props.d === jalur.dRute);
    expect(paths).toHaveLength(3);
    expect(paths.map((satu) => satu.props.strokeWidth)).toEqual([14, 9, 4]);
    expect(paths[2].props.strokeDasharray).toEqual([317, 317]);

    const lingkaran = pohon.UNSAFE_getAllByType(Circle);
    expect(lingkaran).toHaveLength(3);
    expect(lingkaran[0].props.cx).toBe(28);
    expect(lingkaran[0].props.cy).toBe(344);
    expect(lingkaran[0].props.r).toBe(8);
    expect(lingkaran[1].props.cx).toBe(332);
    expect(lingkaran[1].props.cy).toBe(300);
    expect(lingkaran[1].props.r).toBe(22);
    expect(lingkaran[2].props.r).toBe(8);
  });

  it('waktu pemasangan menjalankan jeda yang sudah ditentukan', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const titik = jest.spyOn(presets, 'deretTitik');

    render(<PanelMerek {...DASAR} />);

    const jedaDipakai = jeda.mock.calls.map((panggilan) => panggilan[0]);
    expect(jedaDipakai).toEqual(
      expect.arrayContaining([260, 340, 440, 250, 650, 700, 1600]),
    );
    expect(mockJumlahAyunkan).toBe(1);
    expect(mockJedaAyunkan).toBe(320);
    expect(titik).toHaveBeenCalledWith(
      presets.titikPanelTurun(384),
      560,
      presets.standardEasing,
    );
    expect(titik).toHaveBeenCalledWith(
      ANGGUK_RIDER,
      motion.duration.angguk,
      presets.standardEasing,
    );
    expect(mockJarakPengandar?.value).toBe(jalurPanel(360, 384).jarakDiam);
  });

  it('lambai jalan setelah waktunya, dan berhenti saat layar ganti atau pergi', () => {
    const pohon = render(<PanelMerek {...DASAR} />);
    expect(mockAktifLambai).toBe(false);

    act(() => {
      jest.advanceTimersByTime(2100);
    });
    expect(mockAktifLambai).toBe(true);

    const tanpaLambai = render(<PanelMerek {...DASAR} bolehLambai={false} />);
    act(() => {
      jest.advanceTimersByTime(2100);
    });
    expect(mockAktifLambai).toBe(false);
    tanpaLambai.unmount();

    renderUlang(pohon, { mode: 'daftar' });
    expect(mockAktifLambai).toBe(false);

    renderUlang(pohon, { mode: 'masuk' });
    act(() => {
      jest.advanceTimersByTime(1499);
    });
    expect(mockAktifLambai).toBe(false);
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(mockAktifLambai).toBe(true);

    renderUlang(pohon, { pergi: true });
    expect(mockAktifLambai).toBe(false);
  });

  it('ke daftar panel memendek, isinya pudar, dan pengendara ke kanan', () => {
    const pohon = render(<PanelMerek {...DASAR} />);
    renderUlang(pohon, { mode: 'daftar' });
    renderUlang(pohon, { mode: 'daftar' });

    expect(gaya(pohon, 'panel-merek').height).toBe(262);
    expect(gaya(pohon, 'panel-isi').paddingTop).toBe(64);
    expect(gaya(pohon, 'panel-kalimat').opacity).toBe(0);
    expect(gaya(pohon, 'rute-garis').opacity).toBe(0);
    expect(gaya(pohon, 'rute-cahaya').opacity).toBe(0);
    expect(mockJarakPengandar?.value).toBe(jalurPanel(360, 384).jarakAkhir);

    const transform = gaya(pohon, 'panel-gradasi').transform as {
      translateY: number;
      scaleY: number;
    }[];
    expect(transform[0].translateY).toBe(-61);
    expect(transform[1].scaleY).toBeCloseTo(262 / 384);
  });

  it('kembali ke masuk panel memanjang dan rute digambar lagi', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const pohon = render(<PanelMerek {...DASAR} />);
    renderUlang(pohon, { mode: 'daftar' });
    jeda.mockClear();
    renderUlang(pohon, { mode: 'masuk' });
    renderUlang(pohon, { mode: 'masuk' });

    const jedaDipakai = jeda.mock.calls.map((panggilan) => panggilan[0]);
    expect(jedaDipakai).toEqual(expect.arrayContaining([120, 150, 450, 1050]));
    expect(gaya(pohon, 'panel-merek').height).toBe(384);
    expect(gaya(pohon, 'panel-kalimat').opacity).toBe(1);
    const garis = pohon
      .UNSAFE_getAllByType(Path)
      .filter((satu) => satu.props.d === jalurPanel(360, 384).dRute)[2];
    expect(garis.props.animatedProps.strokeDashoffset).toBe(0);
    expect(mockJarakPengandar?.value).toBe(jalurPanel(360, 384).jarakDiam);
  });

  it('tinggi dan jarak atas panel mengikuti tata tiap mode', () => {
    const masuk = tataPanel(760, 0, 0, 'masuk');
    const daftar = tataPanel(760, 0, 0, 'daftar');
    const props = {
      ...DASAR,
      tinggiMasuk: masuk.tinggi,
      jarakAtasMasuk: masuk.jarakAtas,
      tinggiDaftar: daftar.tinggi,
      jarakAtasDaftar: daftar.jarakAtas,
    };
    const pohon = render(<PanelMerek {...props} />);

    pohon.rerender(<PanelMerek {...props} mode="daftar" />);
    pohon.rerender(<PanelMerek {...props} mode="daftar" />);
    expect(gaya(pohon, 'panel-merek').height).toBe(226);
    expect(gaya(pohon, 'panel-isi').paddingTop).toBe(28);

    pohon.rerender(<PanelMerek {...props} mode="masuk" />);
    pohon.rerender(<PanelMerek {...props} mode="masuk" />);
    expect(gaya(pohon, 'panel-merek').height).toBe(354);
    expect(gaya(pohon, 'panel-isi').paddingTop).toBe(34);
  });

  it('pergi: pengendara berjalan ke kanan', () => {
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const pohon = render(<PanelMerek {...DASAR} />);
    jeda.mockClear();

    renderUlang(pohon, { pergi: true });

    const jedaDipakai = jeda.mock.calls.map((panggilan) => panggilan[0]);
    expect(jedaDipakai).toEqual(expect.arrayContaining([700]));
    expect(mockJarakPengandar?.value).toBe(jalurPanel(360, 384).jarakAkhir);
  });

  it('kurangi gerakan: nilai langsung tanpa gerak', () => {
    jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
    const jeda = jest.spyOn(reanimated, 'withDelay');
    const timing = jest.spyOn(reanimated, 'withTiming');
    const titik = jest.spyOn(presets, 'deretTitik');

    const pohon = render(<PanelMerek {...DASAR} />);

    expect(jeda).not.toHaveBeenCalled();
    expect(timing).not.toHaveBeenCalled();
    expect(titik).not.toHaveBeenCalled();
    expect(mockJumlahAyunkan).toBe(0);
    expect(gaya(pohon, 'panel-logo').opacity).toBe(1);
    expect(gaya(pohon, 'panel-nama').opacity).toBe(1);
    expect(gaya(pohon, 'panel-kalimat').opacity).toBe(1);
    expect(gaya(pohon, 'rute-cahaya').opacity).toBe(1);
    expect(gaya(pohon, 'rute-garis').opacity).toBe(1);
    const transform = gaya(pohon, 'panel-merek').transform as {
      translateY: number;
    }[];
    expect(transform[0].translateY).toBe(0);
    expect(mockJarakPengandar?.value).toBe(jalurPanel(360, 384).jarakDiam);

    act(() => {
      jest.advanceTimersByTime(2100);
    });
    expect(mockAktifLambai).toBe(false);

    renderUlang(pohon, { mode: 'daftar' });
    renderUlang(pohon, { mode: 'daftar' });

    expect(timing).not.toHaveBeenCalled();
    expect(gaya(pohon, 'panel-merek').height).toBe(262);
    expect(gaya(pohon, 'panel-kalimat').opacity).toBe(0);
    expect(mockJarakPengandar?.value).toBe(jalurPanel(360, 384).jarakAkhir);
  });
});
