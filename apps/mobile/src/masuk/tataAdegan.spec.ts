/**
 * Tes tata letak adegan layar Masuk.
 *
 * Yang diuji: letak adegan dan merek di layar, jalur gunung yang ikut lebar,
 * dan letak bintang.
 */

import {
  bintangAdegan,
  garisPutusX,
  jalanJauh,
  jalurGunung,
  letakBintangJatuh,
  tataAdegan,
} from './tataAdegan';

const GUNUNG_360 =
  'M-200 360 H-10 L28 342 C70 318 112 280 150 250 C160 242 166 236 172 233 L188 233 ' +
  'C194 236 200 242 210 250 C248 280 290 318 332 342 L370 360 H560 V440 H-200 Z';

const PUNGGUNG_360 =
  'M28 342 C70 318 112 280 150 250 C160 242 166 236 172 233 L188 233 ' +
  'C194 236 200 242 210 250 C248 280 290 318 332 342';

const BUKIT_360 =
  'M-200 364 H-10 C40 346 80 342 120 350 C150 356 170 352 190 348 ' +
  'C230 340 280 338 320 348 C340 353 355 356 370 356 H560 V440 H-200 Z';

describe('tataAdegan', () => {
  it('tata 360 x 800 tanpa inset', () => {
    const tata = tataAdegan(360, 800, 0, 0);

    expect(tata.potong).toBe(0);
    expect(tata.nolAdegan).toBe(0);
    expect(tata.nolMerek).toBe(0);
    expect(tata.atasLembar.masuk).toBe(384);
    expect(tata.atasLembar.daftar).toBe(252);
    expect(tata.kiriMotor).toBe(105);
    expect(tata.rodaDepanX).toBe(221.25);
    expect(tata.geserDatang).toBe(-480);
    expect(tata.geserPergi).toBe(287);
  });

  it('inset atas 59 dan bawah 34 di 360 x 852', () => {
    const tata = tataAdegan(360, 852, 59, 34);

    expect(tata.potong).toBe(39);
    expect(tata.nolAdegan).toBe(20);
    expect(tata.nolMerek).toBe(39.5);
    expect(tata.atasLembar.masuk).toBe(404);
    expect(tata.atasLembar.daftar).toBe(272);
  });

  it('layar pendek dipotong paling banyak 40', () => {
    const tata = tataAdegan(360, 640, 24, 0);

    expect(tata.potong).toBe(40);
    expect(tata.nolAdegan).toBe(-16);
    expect(tata.nolMerek).toBe(4);
  });

  it('layar lebih lebar menengahkan motor', () => {
    const tata = tataAdegan(412, 800, 0, 0);

    expect(tata.kiriMotor).toBe(131);
    expect(tata.rodaDepanX).toBe(247.25);
    expect(tata.geserDatang).toBe(-506);
    expect(tata.geserPergi).toBe(313);
  });

  it('geser melesat sampai garis laju keluar layar', () => {
    expect(tataAdegan(360, 800, 0, 0).geserLesat).toBe(405);
    expect(tataAdegan(412, 800, 0, 0).geserLesat).toBe(431);
  });
});

describe('jalurGunung', () => {
  it('jalur gunung lebar 360', () => {
    const jalur = jalurGunung(360);

    expect(jalur.gunung).toBe(GUNUNG_360);
    expect(jalur.punggung).toBe(PUNGGUNG_360);
    expect(jalur.bukit).toBe(BUKIT_360);
  });

  it('jalur gunung lebar 393 digeser 16,5', () => {
    const jalur = jalurGunung(393);

    expect(jalur.gunung.startsWith('M-200 360 H6.5 L44.5 342 C86.5 318')).toBe(true);
    expect(jalur.gunung.endsWith('L386.5 360 H593 V440 H-200 Z')).toBe(true);
    expect(jalur.punggung.startsWith('M44.5 342 C86.5 318')).toBe(true);
    expect(jalur.bukit.startsWith('M-200 364 H6.5 C56.5 346')).toBe(true);
  });
});

describe('jalanJauh', () => {
  it('jalan jauh menyempit ke titik hilang', () => {
    const kecil = jalanJauh(360, 800, 330);

    expect(kecil.aspal).toBe('M172 330 L-193 800 H553 L188 330 Z');
    expect(kecil.tepi).toBe('M172 330 L-193 800 M188 330 L553 800');

    const besar = jalanJauh(412, 915, 354);

    expect(besar.aspal).toBe('M198 354 L-237.67 915 H649.67 L214 354 Z');
    expect(besar.tepi).toBe('M198 354 L-237.67 915 M214 354 L649.67 915');
  });
});

describe('bintangAdegan', () => {
  it('bintang', () => {
    const bintang = bintangAdegan(360);
    const berkelip = bintang.filter((satu) => satu.kelompok > 0);
    const diam = bintang.filter((satu) => satu.kelompok === 0);

    expect(bintang).toHaveLength(16);
    expect(berkelip).toHaveLength(10);
    expect(diam).toHaveLength(6);

    for (const kelompok of [1, 2, 3, 4, 5]) {
      expect(berkelip.filter((satu) => satu.kelompok === kelompok)).toHaveLength(2);
    }

    expect(bintang[0]).toEqual({ x: 24, y: 30, r: 1.2, kelompok: 1, opasitas: 1 });
    expect(bintang[2].kelompok).toBe(0);
    expect(bintang[2].opasitas).toBe(0.6);
  });

  it('bintang ikut lebar layar', () => {
    const bintang = bintangAdegan(720);

    expect(bintang[0].x).toBe(48);
    expect(bintang[0].y).toBe(30);
  });
});

describe('letakBintangJatuh', () => {
  it('bintang jatuh dan garis putus ikut lebar', () => {
    expect(letakBintangJatuh(360)).toEqual({ x: 300, y: 40 });
    expect(letakBintangJatuh(720)).toEqual({ x: 600, y: 40 });

    const putus = garisPutusX(360);
    expect(putus).toHaveLength(11);
    expect(putus[0]).toBe(-40);
    expect(putus[putus.length - 1]).toBe(360);

    const putusLebar = garisPutusX(412);
    expect(putusLebar).toHaveLength(13);
    expect(putusLebar[putusLebar.length - 1]).toBe(440);
  });
});
