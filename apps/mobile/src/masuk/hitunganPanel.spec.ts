/**
 * Tes hitungan panel layar Masuk.
 *
 * Semua angka di sini dihitung dari rumus di berkas hitunganPanel, jadi
 * tes ini memeriksa rumusnya, bukan hasil ukur di layar.
 */

import {
  JARAK_ATAS_LOGO,
  JARAK_DIAM_LEWAT_AWAL,
  LEBAR_DESAIN,
  POTONG_PANEL_MAKS,
  SAMPEL_PER_KURVA,
  TINGGI_FORM,
  TINGGI_PANEL,
  jalurPanel,
  tataPanel,
  titikDiJalur,
} from './hitunganPanel';

describe('tata panel', () => {
  it('tinggi layar cukup memuat panel dan form', () => {
    const hasil = tataPanel(800, 0, 0, 'masuk');

    expect(hasil.tinggi).toBe(384);
    expect(hasil.jarakAtas).toBe(64);
  });

  it('layar pendek mengurangi jarak logo dan tinggi panel', () => {
    const hasil = tataPanel(760, 0, 0, 'masuk');

    expect(hasil.tinggi).toBe(354);
    expect(hasil.jarakAtas).toBe(34);
  });

  it('pemotongan panel dibatasi empat puluh dp', () => {
    const hasil = tataPanel(700, 0, 0, 'masuk');

    expect(hasil.tinggi).toBe(344);
    expect(hasil.jarakAtas).toBe(24);
  });

  it('inset atas menambah tinggi panel dan jarak logo', () => {
    const hasil = tataPanel(852, 59, 34, 'masuk');

    expect(hasil.tinggi).toBe(412);
    expect(hasil.jarakAtas).toBe(92);
  });

  it('mode daftar memakai panel dan formnya sendiri', () => {
    const cukup = tataPanel(800, 0, 0, 'daftar');
    const pendek = tataPanel(700, 0, 0, 'daftar');

    expect(cukup.tinggi).toBe(262);
    expect(cukup.jarakAtas).toBe(64);
    expect(pendek.tinggi).toBe(222);
    expect(pendek.jarakAtas).toBe(24);
  });
});

describe('jalur panel', () => {
  it('data rute terlihat persis seperti desain', () => {
    const jalur = jalurPanel(360, 384);

    expect(jalur.dRute).toBe('M28 344 C92 344 110 304 170 314 C230 324 262 344 332 300');
  });

  it('titik awal dan akhir rute tepat', () => {
    const jalur = jalurPanel(360, 384);

    expect(jalur.titikAwal.x).toBeCloseTo(28, 5);
    expect(jalur.titikAwal.y).toBeCloseTo(344, 5);
    expect(jalur.titikAkhir.x).toBeCloseTo(332, 5);
    expect(jalur.titikAkhir.y).toBeCloseTo(300, 5);
  });

  it('sampel jalur berjumlah sembilan puluh delapan titik', () => {
    const jalur = jalurPanel(360, 384);

    expect(jalur.xs).toHaveLength(98);
    expect(jalur.ys).toHaveLength(98);
    expect(jalur.sudut).toHaveLength(98);
    expect(jalur.jarak).toHaveLength(98);
  });

  it('jarak mulai dari nol dan selalu naik', () => {
    const jalur = jalurPanel(360, 384);

    expect(jalur.jarak[0]).toBe(0);
    for (let i = 1; i < jalur.jarak.length; i += 1) {
      expect(jalur.jarak[i]).toBeGreaterThan(jalur.jarak[i - 1]);
    }
  });

  it('tempat diam delapan belas dp dari titik awal', () => {
    const jalur = jalurPanel(360, 384);

    expect(jalur.jarakDiam).toBeCloseTo(146, 5);
  });

  it('panjang rute terlihat dari titik awal sampai akhir rute', () => {
    const jalur = jalurPanel(360, 384);

    expect(jalur.panjangRute).toBeCloseTo(316.07, 1);
  });

  it('ujung jalur sudah lewat tepi kanan', () => {
    const jalur = jalurPanel(360, 384);

    expect(jalur.jarakAkhir).toBeCloseTo(597.84, 1);
  });

  it('lebar layar lain menyesuaikan jarak sepanjang jalur', () => {
    const jalur = jalurPanel(411, 384);

    expect(jalur.titikAwal.x).toBeCloseTo(31.97, 1);
    expect(jalur.jarakDiam).toBeCloseTo(164.13, 1);
    expect(jalur.jarakAkhir).toBeCloseTo(677.93, 1);
  });

  it('panel lebih pendek menggeser jalur ke atas', () => {
    const jalur = jalurPanel(360, 344);

    expect(jalur.titikAwal.y).toBeCloseTo(304, 5);
  });
});

describe('titik di jalur', () => {
  it('jarak nol mengembalikan titik mulai', () => {
    const jalur = jalurPanel(360, 384);

    const titik = titikDiJalur(jalur, 0);

    expect(titik.x).toBeCloseTo(-100, 5);
    expect(titik.y).toBeCloseTo(344, 5);
    expect(titik.sudut).toBeCloseTo(0, 5);
  });

  it('jarak tepat di titik awal mengembalikan titik awal', () => {
    const jalur = jalurPanel(360, 384);

    const titik = titikDiJalur(jalur, 128);

    expect(titik.x).toBeCloseTo(28, 5);
    expect(titik.y).toBeCloseTo(344, 5);
    expect(titik.sudut).toBeCloseTo(0, 5);
  });

  it('jarak diam mengembalikan titik di dalam kurva', () => {
    const jalur = jalurPanel(360, 384);

    const titik = titikDiJalur(jalur, 146);

    expect(titik.x).toBeCloseTo(45.95, 1);
    expect(titik.y).toBeCloseTo(342.87, 1);
    expect(titik.sudut).toBeCloseTo(-7.29, 1);
  });

  it('jarak negatif dijepit ke titik mulai', () => {
    const jalur = jalurPanel(360, 384);

    const titik = titikDiJalur(jalur, -5);

    expect(titik.x).toBeCloseTo(-100, 5);
    expect(titik.y).toBeCloseTo(344, 5);
    expect(titik.sudut).toBeCloseTo(0, 5);
  });

  it('jarak terlalu besar dijepit ke ujung jalur', () => {
    const jalur = jalurPanel(360, 384);

    const titik = titikDiJalur(jalur, 9999);

    expect(titik.x).toBeCloseTo(480, 5);
    expect(titik.y).toBeCloseTo(262, 5);
    expect(titik.sudut).toBeCloseTo(-5.71, 1);
  });

  it('panel lebih pendek menurunkan titik di jalur', () => {
    const jalur = jalurPanel(360, 344);

    const titik = titikDiJalur(jalur, 146);

    expect(titik.x).toBeCloseTo(45.95, 1);
    expect(titik.y).toBeCloseTo(302.87, 1);
  });

  it('fungsi titik di jalur ditandai worklet', () => {
    expect(titikDiJalur.toString()).toContain("'worklet'");
  });
});

describe('konstanta desain', () => {
  it('konstanta sesuai desain papan', () => {
    expect(LEBAR_DESAIN).toBe(360);
    expect(TINGGI_PANEL.masuk).toBe(384);
    expect(TINGGI_PANEL.daftar).toBe(262);
    expect(TINGGI_FORM.masuk).toBe(406);
    expect(TINGGI_FORM.daftar).toBe(534);
    expect(JARAK_ATAS_LOGO).toBe(64);
    expect(POTONG_PANEL_MAKS).toBe(40);
    expect(JARAK_DIAM_LEWAT_AWAL).toBe(18);
    expect(SAMPEL_PER_KURVA).toBe(32);
  });
});
