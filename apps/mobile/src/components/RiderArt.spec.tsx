/**
 * Tes komponen RiderArt.
 *
 * Gambar orang naik motor untuk lembar konfirmasi: badan motor, orangnya,
 * helm, dan jari-jari roda.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { render, within } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import {
  RiderArt,
  UKURAN_RIDER,
  opasitasLengan,
  pivotCondong,
  sudutCondong,
  sudutRoda,
  ukuranRider,
} from './RiderArt';
import { JALUR_CANGKANG, JALUR_KACA, JALUR_PET } from '../theme/Logo';
import { ThemeProvider } from '../theme/ThemeProvider';
import { themes } from '../theme/tokens';

const JALUR_KOTAK = 'M18 36 H48';
const JALUR_BADAN =
  'M22 70 C20 58 28 50 42 50 H74 C79 55 78 67 70 72 H100 C104 62 108 48 112 38 M106 36 H122 M112 40 L124 76';
const JALUR_ORANG = 'M64 46 L74 22 M74 24 C86 30 98 34 114 36 M64 46 L84 48 L88 70';
const JALUR_JARI = 'M0 -9 V9 M-9 0 H9';

function gambar(tema?: 'terang' | 'gelap'): React.JSX.Element {
  const isi = <RiderArt />;
  return tema ? <ThemeProvider name={tema}>{isi}</ThemeProvider> : isi;
}

/** Semua jalur gambar, apa adanya. */
function jalur(pohon: ReturnType<typeof render>) {
  return pohon.UNSAFE_getAllByType(Path).map((el) => el.props.d as string);
}

/** Jalur gambar dengan isi tertentu. */
function jalurSatu(pohon: ReturnType<typeof render>, isi: string) {
  return pohon.UNSAFE_getAllByType(Path).find((el) => el.props.d === isi);
}

/** Kelompok gambar yang tidak memakai transformasi. */
function kelompokUtama(pohon: ReturnType<typeof render>) {
  return pohon
    .UNSAFE_getAllByType(G)
    .find((el) => el.props.transform === undefined && el.props.stroke !== undefined);
}

/** Kelompok gambar yang memakai transformasi, yaitu helm. */
function kelompokHelm(pohon: ReturnType<typeof render>) {
  return pohon.UNSAFE_getAllByType(G).find((el) => el.props.transform !== undefined);
}

/**
 * Dua wadah jari-jari roda.
 *
 * Lapisan gambar juga memakai posisi absolut, jadi yang dicari di sini cuma
 * wadah yang lebarnya tidak ditentukan, yaitu wadah jari-jari.
 */
function wadahJari(pohon: ReturnType<typeof render>) {
  return pohon.UNSAFE_getAllByType(View).filter((el) => {
    const gaya = StyleSheet.flatten(el.props.style);
    return gaya?.position === 'absolute' && gaya?.width === undefined;
  });
}

/** Semua lapisan gambar, urut dari luar ke dalam. */
function lapisanGambar(pohon: ReturnType<typeof render>): string[] {
  return pohon
    .UNSAFE_getAllByType(View)
    .map((el) => el.props.testID)
    .filter((id): id is string => typeof id === 'string' && id.startsWith('lapisan-'));
}

/** Lapisan gambar di dalam satu lapis, urut dari atas. */
function lapisanDiDalam(pohon: ReturnType<typeof render>, induk: string): string[] {
  const pembungkus = pohon.getByTestId(induk, { includeHiddenElements: true });
  return within(pembungkus)
    .UNSAFE_getAllByType(View)
    .map((el) => el.props.testID)
    .filter(
      (id): id is string =>
        typeof id === 'string' && id.startsWith('lapisan-') && id !== induk,
    );
}

/** Anak gambar di dalam satu lapis svg, urut dari atas. */
function anakGambar(pohon: ReturnType<typeof render>, lapis: string): React.ReactElement[] {
  const svg = within(
    pohon.getByTestId(lapis, { includeHiddenElements: true }),
  ).UNSAFE_getAllByType(Svg)[0];
  const daftar: React.ReactElement[] = [];
  React.Children.forEach(svg.props.children, (anak) => {
    if (React.isValidElement(anak)) {
      daftar.push(anak);
    }
  });
  return daftar;
}

/** Gambar dengan nilai bersama yang dibuat sendiri. */
function Gambar({
  geserAwal = 0,
  arahAwal = 1,
}: {
  geserAwal?: number;
  arahAwal?: number;
}): React.JSX.Element {
  const geser = useSharedValue(geserAwal);
  const arah = useSharedValue(arahAwal);
  return <RiderArt geser={geser} arah={arah} />;
}

/** Gambar dengan lengan yang sedang melambai. */
function GambarLengan({
  lenganAwal = 0,
  tanganAwal = 0,
  lenganDiDepan = false,
}: {
  lenganAwal?: number;
  tanganAwal?: number;
  lenganDiDepan?: boolean;
}): React.JSX.Element {
  const lengan = useSharedValue(lenganAwal);
  const tangan = useSharedValue(tanganAwal);
  return <RiderArt lengan={lengan} tangan={tangan} lenganDiDepan={lenganDiDepan} />;
}

/** Gambar dengan orang yang naik motor dan lengan yang sedang melambai. */
function GambarLenganOrang({
  lenganAwal = 0,
  tanganAwal = 0,
  orangAwal = 0.4,
  lenganDiDepan = false,
}: {
  lenganAwal?: number;
  tanganAwal?: number;
  orangAwal?: number;
  lenganDiDepan?: boolean;
}): React.JSX.Element {
  const lengan = useSharedValue(lenganAwal);
  const tangan = useSharedValue(tanganAwal);
  const orang = useSharedValue(orangAwal);
  return (
    <RiderArt
      lengan={lengan}
      tangan={tangan}
      orang={orang}
      lenganDiDepan={lenganDiDepan}
    />
  );
}

/** Gambar dengan badan yang sedang bergerak. */
function GambarBadan({ badanAwal = 0 }: { badanAwal?: number }): React.JSX.Element {
  const badan = useSharedValue(badanAwal);
  return <RiderArt badan={badan} />;
}

/** Gambar yang sedang condong. */
function GambarCondong({
  condongAwal = 0,
  arahAwal = 1,
}: {
  condongAwal?: number;
  arahAwal?: number;
}): React.JSX.Element {
  const condong = useSharedValue(condongAwal);
  const arah = useSharedValue(arahAwal);
  return <RiderArt condong={condong} arah={arah} />;
}

/** Gambar dengan tutup bagasi yang sedang bergerak. */
function GambarTutup({ tutupAwal = -75 }: { tutupAwal?: number }): React.JSX.Element {
  const tutup = useSharedValue(tutupAwal);
  return <RiderArt tutup={tutup} />;
}

/** Gambar dengan pengendara yang sedang pudar. */
function GambarOrang({ orangAwal = 0.4 }: { orangAwal?: number }): React.JSX.Element {
  const orang = useSharedValue(orangAwal);
  return <RiderArt orang={orang} />;
}

/** Gambar dengan jarak tempuh roda yang terpisah dari pergeseran gambar. */
function GambarJarakRoda({
  geserAwal = 0,
  arahAwal = 1,
  jarakAwal = 0,
}: {
  geserAwal?: number;
  arahAwal?: number;
  jarakAwal?: number;
}): React.JSX.Element {
  const geser = useSharedValue(geserAwal);
  const arah = useSharedValue(arahAwal);
  const jarakRoda = useSharedValue(jarakAwal);
  return <RiderArt geser={geser} arah={arah} jarakRoda={jarakRoda} />;
}

/** Gambar dengan kepala helm yang bisa berputar. */
function GambarKepala({
  sudut = 0,
  denganOrang = false,
}: {
  sudut?: number;
  denganOrang?: boolean;
}): React.JSX.Element {
  const kepala = useSharedValue(sudut);
  const orang = useSharedValue(0.4);
  return denganOrang ? (
    <RiderArt kepala={kepala} orang={orang} />
  ) : (
    <RiderArt kepala={kepala} />
  );
}

/** Gambar dengan jari roda yang bisa diredupkan. */
function GambarJari({ opasitas = 1 }: { opasitas?: number }): React.JSX.Element {
  const jari = useSharedValue(opasitas);
  return <RiderArt jari={jari} />;
}

/** Gambar dengan lengan di depan dan lampu depan yang menyala. */
function GambarLenganLampu(): React.JSX.Element {
  const lengan = useSharedValue(0);
  const tangan = useSharedValue(0);
  return (
    <RiderArt
      lengan={lengan}
      tangan={tangan}
      lenganDiDepan
      lampuDepan="#FFF1D6"
    />
  );
}

/** Gambar dengan bagasi yang menutupi kotak barang. */
function GambarTutupIsi({ isi }: { isi: string }): React.JSX.Element {
  const tutup = useSharedValue(-75);
  return <RiderArt tutup={tutup} isi={isi} />;
}

/** Gaya gambar motor yang sedang dirender. */
function gayaGambar(pohon: ReturnType<typeof render>) {
  return StyleSheet.flatten(
    pohon.getByTestId('gambar-motor', { includeHiddenElements: true }).props.style,
  );
}

describe('RiderArt', () => {
  it('ukuran gambar tetap dan viewBox-nya sesuai', () => {
    const pohon = render(gambar());

    const utama = pohon
      .UNSAFE_getAllByType(Svg)
      .find((el) => el.props.viewBox === '0 -8 160 104');
    expect(utama?.props.width).toBe(122);
    expect(utama?.props.height).toBeCloseTo(79.3, 1);
  });

  it('ukuran penting dihitung dari viewBox', () => {
    expect(UKURAN_RIDER.skala).toBeCloseTo(0.7625, 4);
    expect(UKURAN_RIDER.lebar).toBe(122);
    expect(UKURAN_RIDER.tinggi).toBeCloseTo(79.3, 1);
    expect(UKURAN_RIDER.dasarRodaY).toBeCloseTo(73.2, 1);
    expect(UKURAN_RIDER.ujungRodaDepanX).toBeCloseTo(94.55, 2);
    expect(UKURAN_RIDER.jariJariRoda).toBeCloseTo(9.15, 2);
  });

  it('isi jalur gambar utama persis', () => {
    const pohon = render(gambar());

    const daftar = jalur(pohon);
    expect(daftar).toContain(JALUR_KOTAK);
    expect(daftar).toContain(JALUR_BADAN);
    expect(daftar).toContain(JALUR_ORANG);
  });

  it('kotak barang digambar di tempatnya', () => {
    const pohon = render(gambar());

    const kotak = pohon.UNSAFE_getAllByType(Rect)[0];
    expect(kotak.props.x).toBe(18);
    expect(kotak.props.y).toBe(28);
    expect(kotak.props.width).toBe(30);
    expect(kotak.props.height).toBe(22);
    expect(kotak.props.rx).toBe(5);
  });

  it('dua roda digambar di titik yang benar', () => {
    const pohon = render(gambar());

    const roda = pohon.UNSAFE_getAllByType(Circle);
    expect(roda).toHaveLength(2);
    expect(roda[0].props.cx).toBe(40);
    expect(roda[0].props.cy).toBe(76);
    expect(roda[0].props.r).toBe(12);
    expect(roda[1].props.cx).toBe(124);
    expect(roda[1].props.cy).toBe(76);
    expect(roda[1].props.r).toBe(12);
  });

  it('gambar utama tanpa isi dan garisnya tebal', () => {
    const pohon = render(gambar());

    const utama = kelompokUtama(pohon);
    expect(utama?.props.fill).toBe('none');
    expect(utama?.props.strokeWidth).toBe(4);
    expect(utama?.props.strokeLinecap).toBe('round');
    expect(utama?.props.strokeLinejoin).toBe('round');
  });

  it('helm memakai jalur logo dan digeser ke kepala', () => {
    const pohon = render(gambar());

    expect(kelompokHelm(pohon)?.props.transform).toBe('translate(86 21) scale(-.3 .3)');

    const daftar = jalur(pohon);
    expect(daftar).toContain(JALUR_CANGKANG);
    expect(daftar).toContain(JALUR_KACA);
    expect(daftar).toContain(JALUR_PET);
  });

  it('warna gambar mengikuti tema gelap', () => {
    const pohon = render(gambar());

    expect(kelompokUtama(pohon)?.props.stroke).toBe(themes.gelap.textMuted);

    const cangkang = jalurSatu(pohon, JALUR_CANGKANG);
    expect(cangkang?.props.fill).toBe(themes.gelap.accent);
    expect(cangkang?.props.stroke).toBe(themes.gelap.accent);
    expect(cangkang?.props.strokeWidth).toBe(13.33);

    const kaca = jalurSatu(pohon, JALUR_KACA);
    expect(kaca?.props.fill).toBe('none');
    expect(kaca?.props.stroke).toBe(themes.gelap.logoVisor);
    expect(kaca?.props.strokeWidth).toBe(8);

    const pet = jalurSatu(pohon, JALUR_PET);
    expect(pet?.props.fill).toBe('none');
    expect(pet?.props.stroke).toBe(themes.gelap.accent);
    expect(pet?.props.strokeWidth).toBe(20);
  });

  it('warna gambar mengikuti tema terang', () => {
    const pohon = render(gambar('terang'));

    expect(kelompokUtama(pohon)?.props.stroke).toBe(themes.terang.textMuted);

    const cangkang = jalurSatu(pohon, JALUR_CANGKANG);
    expect(cangkang?.props.fill).toBe(themes.terang.accent);
    expect(cangkang?.props.stroke).toBe(themes.terang.accent);

    const kaca = jalurSatu(pohon, JALUR_KACA);
    expect(kaca?.props.stroke).toBe(themes.terang.logoVisor);
  });

  it('jari-jari roda berada di tengah kedua roda', () => {
    const pohon = render(gambar());

    const wadah = wadahJari(pohon);
    expect(wadah).toHaveLength(2);

    const belakang = StyleSheet.flatten(wadah[0].props.style);
    expect(belakang.left).toBeCloseTo(21.35, 2);
    expect(belakang.top).toBeCloseTo(54.9, 2);

    const depan = StyleSheet.flatten(wadah[1].props.style);
    expect(depan.left).toBeCloseTo(85.4, 2);
    expect(depan.top).toBeCloseTo(54.9, 2);
  });

  it('isi jari-jari roda berupa salib tegak', () => {
    const pohon = render(gambar());

    const jari = pohon
      .UNSAFE_getAllByType(Path)
      .filter((el) => el.props.d === JALUR_JARI);
    expect(jari).toHaveLength(2);
    expect(jari[0].props.stroke).toBe(themes.gelap.textMuted);
    expect(jari[0].props.strokeWidth).toBe(2.5);
    expect(jari[0].props.strokeLinecap).toBe('round');
  });

  it('gambar disembunyikan dari pembaca layar', () => {
    const pohon = render(gambar());

    const akar = pohon.getByTestId('gambar-motor', { includeHiddenElements: true });
    expect(akar.props.accessibilityElementsHidden).toBe(true);
    expect(akar.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('gambar diam menghadap kanan', () => {
    const pohon = render(gambar());

    expect(gayaGambar(pohon).transform).toEqual([
      { translateX: 0 },
      { scaleX: 1 },
    ]);
  });

  it('gambar bisa digeser dan dibalik', () => {
    const pohon = render(<Gambar geserAwal={30} arahAwal={-1} />);

    expect(gayaGambar(pohon).transform).toEqual([
      { translateX: 30 },
      { scaleX: -1 },
    ]);
  });

  it('jari-jari roda berputar sesuai pergeseran gambar', () => {
    const pohon = render(<Gambar geserAwal={30} />);

    const wadah = wadahJari(pohon);
    expect(wadah).toHaveLength(2);

    const gaya = StyleSheet.flatten(wadah[0].props.style);
    expect(gaya.transform).toEqual([
      { rotate: `${sudutRoda(30, 1, UKURAN_RIDER.jariJariRoda)}deg` },
    ]);
  });

  it('sudut roda dihitung dari pergeseran dan dibalik saat cermin', () => {
    expect(sudutRoda(0, 1, UKURAN_RIDER.jariJariRoda)).toBe(0);
    expect(sudutRoda(UKURAN_RIDER.jariJariRoda, 1, UKURAN_RIDER.jariJariRoda)).toBeCloseTo(57.2958, 3);
    expect(sudutRoda(UKURAN_RIDER.jariJariRoda, -1, UKURAN_RIDER.jariJariRoda)).toBeCloseTo(-57.2958, 3);
  });

  it('ukuran gambar bebas mengikuti lebar yang diminta', () => {
    const pohon = render(<RiderArt lebar={244} />);

    const utama = pohon
      .UNSAFE_getAllByType(Svg)
      .find((el) => el.props.viewBox === '0 -8 160 104');
    expect(utama?.props.width).toBe(244);
    expect(utama?.props.height).toBeCloseTo(158.6, 1);
  });

  it('ukuranRider menghitung semua ukuran dari lebar', () => {
    const ukuran = ukuranRider(244);

    expect(ukuran.skala).toBeCloseTo(1.525, 4);
    expect(ukuran.lebar).toBe(244);
    expect(ukuran.tinggi).toBeCloseTo(158.6, 1);
    expect(ukuran.dasarRodaY).toBeCloseTo(146.4, 1);
    expect(ukuran.ujungRodaDepanX).toBeCloseTo(189.1, 1);
    expect(ukuran.jariJariRoda).toBeCloseTo(18.3, 1);
  });

  it('opasitas lengan mengecil saat sudut lengan turun', () => {
    expect(opasitasLengan(0)).toBe(1);
    expect(opasitasLengan(25)).toBe(0.5);
    expect(opasitasLengan(50)).toBe(0);
    expect(opasitasLengan(70)).toBe(0);
    expect(opasitasLengan(-10)).toBe(1);
  });

  it('lengan tidak digambar kalau sudutnya tidak diberi', () => {
    const pohon = render(gambar());

    expect(pohon.queryByTestId('lapisan-lengan', { includeHiddenElements: true })).toBeNull();
  });

  it('lengan digambar sebagai dua ruas yang berputar di titik sambungan', () => {
    const pohon = render(<GambarLengan lenganAwal={10} tanganAwal={5} />);

    const daftar = jalur(pohon);
    expect(daftar).toContain('M74 24 L90 12');
    expect(daftar).toContain('M90 12 L94 -4');

    const atas = StyleSheet.flatten(
      pohon.getByTestId('lengan-atas', { includeHiddenElements: true }).props.style,
    );
    expect(atas.transform).toEqual([{ rotate: '10deg' }]);

    const bawah = StyleSheet.flatten(
      pohon.getByTestId('lengan-bawah', { includeHiddenElements: true }).props.style,
    );
    expect(bawah.transform).toEqual([{ rotate: '5deg' }]);
  });

  it('lengan jadi pudar saat sudutnya turun', () => {
    const pohon = render(<GambarLengan lenganAwal={25} />);

    const atas = StyleSheet.flatten(
      pohon.getByTestId('lengan-atas', { includeHiddenElements: true }).props.style,
    );
    expect(atas.opacity).toBe(0.5);
  });

  it('lapisan gambar ditumpuk di titik yang sama', () => {
    const pohon = render(<GambarLengan lenganAwal={0} />);

    for (const id of ['lapisan-badan', 'lapisan-lengan', 'lapisan-helm', 'lapisan-roda']) {
      const gaya = StyleSheet.flatten(
        pohon.getByTestId(id, { includeHiddenElements: true }).props.style,
      );
      expect(gaya.position).toBe('absolute');
      expect(gaya.left).toBe(0);
      expect(gaya.top).toBe(0);
    }
  });

  it('badan lengan dan helm berada di dalam lapisan yang ikut bergerak', () => {
    const pohon = render(<GambarLengan lenganAwal={0} />);

    const pembungkus = pohon.getByTestId('lapisan-ikut-badan', {
      includeHiddenElements: true,
    });
    const isi = within(pembungkus);

    expect(isi.getByTestId('lapisan-badan', { includeHiddenElements: true })).toBeTruthy();
    expect(isi.getByTestId('lapisan-lengan', { includeHiddenElements: true })).toBeTruthy();
    expect(isi.getByTestId('lapisan-helm', { includeHiddenElements: true })).toBeTruthy();
    expect(isi.queryByTestId('lapisan-roda', { includeHiddenElements: true })).toBeNull();
  });

  it('urutan gambar tetap badan lengan helm lalu roda', () => {
    const pohon = render(<GambarLengan lenganAwal={0} />);

    const urutan = lapisanGambar(pohon).filter(
      (id) => id !== 'lapisan-ikut-badan',
    );
    expect(urutan).toEqual(['lapisan-badan', 'lapisan-lengan', 'lapisan-helm', 'lapisan-roda']);
  });

  it('lengan digambar sebelum helm kalau tidak diminta maju', () => {
    const pohon = render(<GambarLengan lenganAwal={0} />);

    const urutan = lapisanGambar(pohon);
    expect(urutan.indexOf('lapisan-lengan')).toBeLessThan(urutan.indexOf('lapisan-helm'));
  });

  it('lengan digambar setelah helm kalau diminta maju', () => {
    const pohon = render(<GambarLengan lenganAwal={0} lenganDiDepan />);

    const urutan = lapisanGambar(pohon);
    expect(urutan.indexOf('lapisan-lengan')).toBeGreaterThan(urutan.indexOf('lapisan-helm'));
  });

  it('lengan digambar sebelum helm saat orang naik motor', () => {
    const pohon = render(<GambarLenganOrang lenganAwal={0} />);

    const urutan = lapisanGambar(pohon);
    expect(urutan.indexOf('lapisan-lengan')).toBeLessThan(urutan.indexOf('lapisan-helm'));
  });

  it('lengan digambar setelah helm saat orang naik motor dan diminta maju', () => {
    const pohon = render(<GambarLenganOrang lenganAwal={0} lenganDiDepan />);

    const urutan = lapisanGambar(pohon);
    expect(urutan.indexOf('lapisan-lengan')).toBeGreaterThan(urutan.indexOf('lapisan-helm'));
  });

  it('nilai badan menggeser lapisan yang menempel di badan', () => {
    const pohon = render(<GambarBadan badanAwal={-2} />);

    const gaya = StyleSheet.flatten(
      pohon.getByTestId('lapisan-ikut-badan', { includeHiddenElements: true }).props.style,
    );
    expect(gaya.transform).toEqual([{ translateY: -2 * UKURAN_RIDER.skala }]);
  });

  it('roda tidak bergeser saat badan bergerak', () => {
    const pohon = render(<GambarBadan badanAwal={-2} />);

    const roda = StyleSheet.flatten(
      pohon.getByTestId('lapisan-roda', { includeHiddenElements: true }).props.style,
    );
    expect(roda.transform).toBeUndefined();
  });

  it('condong memiringkan seluruh gambar dari bawah roda depan', () => {
    const pohon = render(<GambarCondong condongAwal={10} />);

    expect(gayaGambar(pohon).transform).toEqual([
      { translateX: 0 },
      { translateX: 124 * UKURAN_RIDER.skala },
      { translateY: 96 * UKURAN_RIDER.skala },
      { rotate: '10deg' },
      { translateX: -124 * UKURAN_RIDER.skala },
      { translateY: -96 * UKURAN_RIDER.skala },
      { scaleX: 1 },
    ]);
  });

  it('condong saat gambar dibalik memakai titik roda depan yang tercermin', () => {
    const pohon = render(<GambarCondong condongAwal={10} arahAwal={-1} />);

    expect(gayaGambar(pohon).transform).toEqual([
      { translateX: 0 },
      { translateX: 36 * UKURAN_RIDER.skala },
      { translateY: 96 * UKURAN_RIDER.skala },
      { rotate: '-10deg' },
      { translateX: -36 * UKURAN_RIDER.skala },
      { translateY: -96 * UKURAN_RIDER.skala },
      { scaleX: -1 },
    ]);
  });

  it('titik condong di bawah roda depan dan dicerminkan saat gambar dibalik', () => {
    expect(pivotCondong(1)).toEqual({ x: 124, y: 88 });
    expect(pivotCondong(-1)).toEqual({ x: 36, y: 88 });
    expect(sudutCondong(10, 1)).toBe(10);
    expect(sudutCondong(10, -1)).toBe(-10);
  });

  it('gambar tanpa prop bagasi dan orang tetap sama seperti sekarang', () => {
    const pohon = render(gambar());

    expect(pohon.queryByTestId('tutup-bagasi', { includeHiddenElements: true })).toBeNull();
    expect(pohon.queryByTestId('lapisan-orang', { includeHiddenElements: true })).toBeNull();
    expect(pohon.UNSAFE_getAllByType(Rect)).toHaveLength(1);
  });

  it('tutup bagasi menggantikan kotak barang dan berputar di engselnya', () => {
    const pohon = render(<GambarTutup />);

    expect(pohon.UNSAFE_queryAllByType(Rect)).toHaveLength(0);

    const tutup = StyleSheet.flatten(
      pohon.getByTestId('tutup-bagasi', { includeHiddenElements: true }).props.style,
    );
    expect(tutup.transform).toEqual([{ rotate: '-75deg' }]);
  });

  it('pengendaranya pudar jadi lapis sendiri dan motornya tetap tampil', () => {
    const pohon = render(<GambarOrang />);

    const orang = StyleSheet.flatten(
      pohon.getByTestId('lapisan-orang', { includeHiddenElements: true }).props.style,
    );
    expect(orang.opacity).toBe(0.4);

    const isi = within(pohon.getByTestId('lapisan-orang', { includeHiddenElements: true }));
    expect(isi.getByTestId('lapisan-helm', { includeHiddenElements: true })).toBeTruthy();

    const badan = StyleSheet.flatten(
      pohon.getByTestId('lapisan-badan', { includeHiddenElements: true }).props.style,
    );
    expect(badan.opacity).toBeUndefined();
  });
});

describe('roda motor bisa muter tanpa gambarnya ikut geser', () => {
  it('roda berputar dari jarak tempuh sendiri tanpa menggeser gambar', () => {
    const pohon = render(<GambarJarakRoda jarakAwal={50} />);

    const wadah = wadahJari(pohon);
    expect(wadah).toHaveLength(2);

    const gaya = StyleSheet.flatten(wadah[0].props.style);
    expect(gaya.transform).toEqual([
      { rotate: `${sudutRoda(50, 1, UKURAN_RIDER.jariJariRoda)}deg` },
    ]);

    expect(gayaGambar(pohon).transform).toEqual([
      { translateX: 0 },
      { scaleX: 1 },
    ]);
  });

  it('roda ikut jarak tempuh sendiri saat gambar digeser', () => {
    const pohon = render(<GambarJarakRoda geserAwal={30} jarakAwal={50} />);

    const wadah = wadahJari(pohon);
    const gaya = StyleSheet.flatten(wadah[0].props.style);
    expect(gaya.transform).toEqual([
      { rotate: `${sudutRoda(50, 1, UKURAN_RIDER.jariJariRoda)}deg` },
    ]);

    expect(gayaGambar(pohon).transform).toEqual([
      { translateX: 30 },
      { scaleX: 1 },
    ]);
  });

  it('tanpa jarak tempuh roda, roda tetap ikut pergeseran gambar', () => {
    const pohon = render(<Gambar geserAwal={30} />);

    const wadah = wadahJari(pohon);
    const gaya = StyleSheet.flatten(wadah[0].props.style);
    expect(gaya.transform).toEqual([
      { rotate: `${sudutRoda(30, 1, UKURAN_RIDER.jariJariRoda)}deg` },
    ]);
  });
});

describe('pilihan gambar untuk adegan', () => {
  it('warna garis bisa diganti', () => {
    const pohon = render(<RiderArt warna="#E3E7F1" />);

    expect(kelompokUtama(pohon)?.props.stroke).toBe('#E3E7F1');

    const roda = anakGambar(pohon, 'lapisan-roda');
    expect(roda[roda.length - 1].props.stroke).toBe('#E3E7F1');

    const jari = pohon
      .UNSAFE_getAllByType(Path)
      .find((el) => el.props.d === JALUR_JARI);
    expect(jari?.props.stroke).toBe('#E3E7F1');
  });

  it('isi kotak barang digambar di bawah garisnya', () => {
    const pohon = render(<RiderArt isi="#1E2230" />);

    const anak = anakGambar(pohon, 'lapisan-badan');
    expect(anak[0].type).toBe(Rect);
    expect(anak[0].props.x).toBe(18);
    expect(anak[0].props.y).toBe(28);
    expect(anak[0].props.width).toBe(30);
    expect(anak[0].props.height).toBe(22);
    expect(anak[0].props.rx).toBe(5);
    expect(anak[0].props.fill).toBe('#1E2230');
    expect(anak[1].type).toBe(G);
    expect(anak[1].props.stroke).toBe(themes.gelap.textMuted);
  });

  it('isi roda digambar di bawah garisnya', () => {
    const pohon = render(<RiderArt isi="#0A0D17" />);

    const anak = anakGambar(pohon, 'lapisan-roda');
    expect(anak).toHaveLength(3);
    expect(anak[0].type).toBe(Circle);
    expect(anak[0].props.cx).toBe(40);
    expect(anak[0].props.cy).toBe(76);
    expect(anak[0].props.r).toBe(12);
    expect(anak[0].props.fill).toBe('#0A0D17');
    expect(anak[1].type).toBe(Circle);
    expect(anak[1].props.cx).toBe(124);
    expect(anak[1].props.cy).toBe(76);
    expect(anak[1].props.r).toBe(12);
    expect(anak[1].props.fill).toBe('#0A0D17');
    expect(anak[2].type).toBe(G);
  });

  it('isi roda bisa beda dari isi kotak', () => {
    const pohon = render(<RiderArt isi="#1E2230" isiRoda="#0A0D17" />);

    const kotak = pohon
      .UNSAFE_getAllByType(Rect)
      .filter((el) => el.props.fill === '#1E2230');
    expect(kotak).toHaveLength(1);

    const roda = pohon
      .UNSAFE_getAllByType(Circle)
      .filter((el) => el.props.fill === '#0A0D17');
    expect(roda).toHaveLength(2);
  });

  it('isi roda saja tanpa isi kotak', () => {
    const pohon = render(<RiderArt isiRoda="#0A0D17" />);

    const kotak = pohon
      .UNSAFE_getAllByType(Rect)
      .filter((el) => el.props.fill !== undefined);
    expect(kotak).toHaveLength(0);

    const roda = pohon
      .UNSAFE_getAllByType(Circle)
      .filter((el) => el.props.fill === '#0A0D17');
    expect(roda).toHaveLength(2);
  });

  it('bagasi tidak diisi tapi roda tetap diisi', () => {
    const pohon = render(<GambarTutupIsi isi="#1E2230" />);

    const kotak = pohon
      .UNSAFE_queryAllByType(Rect)
      .filter((el) => el.props.fill === '#1E2230');
    expect(kotak).toHaveLength(0);

    const lingkar = pohon
      .UNSAFE_getAllByType(Circle)
      .filter((el) => el.props.fill === '#1E2230');
    expect(lingkar).toHaveLength(2);
  });

  it('tanpa isi jumlah gambar tetap', () => {
    const pohon = render(gambar());

    expect(pohon.UNSAFE_getAllByType(Rect)).toHaveLength(1);
    expect(pohon.UNSAFE_getAllByType(Circle)).toHaveLength(2);
  });

  it('lampu depan digambar di lapisan yang ikut badan', () => {
    const pohon = render(<RiderArt lampuDepan="#FFF1D6" />);

    const ikutBadan = pohon.getByTestId('lapisan-ikut-badan', {
      includeHiddenElements: true,
    });
    const lampu = within(ikutBadan).getByTestId('lapisan-lampu-depan', {
      includeHiddenElements: true,
    });
    const lingkar = within(lampu).UNSAFE_getAllByType(Circle)[0];
    expect(lingkar.props.cx).toBe(116);
    expect(lingkar.props.cy).toBe(44.5);
    expect(lingkar.props.r).toBe(3.4);
    expect(lingkar.props.fill).toBe('#FFF1D6');
  });

  it('tanpa lampu depan tidak ada lapis lampu', () => {
    const pohon = render(gambar());

    expect(
      pohon.queryByTestId('lapisan-lampu-depan', { includeHiddenElements: true }),
    ).toBeNull();
  });

  it('urutan lapis dengan lampu depan', () => {
    const pohon = render(<GambarLenganLampu />);

    expect(lapisanDiDalam(pohon, 'lapisan-ikut-badan')).toEqual([
      'lapisan-badan',
      'lapisan-helm',
      'lapisan-lampu-depan',
      'lapisan-lengan',
    ]);
  });

  it('kepala memutar helm dari leher', () => {
    const pohon = render(<GambarKepala sudut={12} />);

    const helm = pohon.getByTestId('lapisan-helm', { includeHiddenElements: true });
    const gaya = StyleSheet.flatten(helm.props.style);
    expect(gaya.transform).toEqual([
      { translateX: -6 * UKURAN_RIDER.skala },
      { translateY: -14 * UKURAN_RIDER.skala },
      { rotate: '12deg' },
      { translateX: 6 * UKURAN_RIDER.skala },
      { translateY: 14 * UKURAN_RIDER.skala },
    ]);
  });

  it('tanpa kepala helm tidak diputar', () => {
    const pohon = render(gambar());

    const helm = pohon.getByTestId('lapisan-helm', { includeHiddenElements: true });
    const gaya = StyleSheet.flatten(helm.props.style);
    expect(gaya.transform).toBeUndefined();
  });

  it('kepala juga berlaku saat orang dipisah', () => {
    const pohon = render(<GambarKepala sudut={5} denganOrang />);

    const orang = pohon.getByTestId('lapisan-orang', { includeHiddenElements: true });
    const helm = within(orang).getByTestId('lapisan-helm', {
      includeHiddenElements: true,
    });
    const gaya = StyleSheet.flatten(helm.props.style);
    expect(gaya.transform).toEqual([
      { translateX: -6 * UKURAN_RIDER.skala },
      { translateY: -14 * UKURAN_RIDER.skala },
      { rotate: '5deg' },
      { translateX: 6 * UKURAN_RIDER.skala },
      { translateY: 14 * UKURAN_RIDER.skala },
    ]);
  });

  it('jari roda bisa diredupkan', () => {
    const pohon = render(<GambarJari opasitas={0.15} />);

    const wadah = wadahJari(pohon);
    expect(wadah).toHaveLength(2);

    const gaya = StyleSheet.flatten(wadah[1].props.style);
    expect(gaya.opacity).toBe(0.15);
    expect(gaya.transform).toEqual([
      { rotate: `${sudutRoda(0, 1, UKURAN_RIDER.jariJariRoda)}deg` },
    ]);
  });

  it('tanpa nilai jari opasitas tidak diatur', () => {
    const pohon = render(gambar());

    const gaya = StyleSheet.flatten(wadahJari(pohon)[0].props.style);
    expect('opacity' in gaya).toBe(false);
  });
});
