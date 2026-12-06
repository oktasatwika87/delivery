import {
  BATAS_WAKTU_BUKA,
  JEDA_YA_ADEGAN,
  KECEPATAN_JALAN,
  KELUAR_BELUM,
  KELUAR_TIDAK,
  KELUAR_YA,
  LAMA_WAKTU_KELUAR,
  MULAI_GERAK,
  PANJANG_LANGKAH,
  X_AKHIR_TIDAK,
  keadaanAwal,
  keadaanBuka,
  keadaanSosok,
  titikSosok,
} from './gerakSosok';

const ADEGAN = ['hitungUang', 'kesal', 'hore', 'lepasHelm'] as const;

function titikHarus(
  hasil: { x: number; y: number },
  x: number,
  y: number,
): void {
  expect(hasil.x).toBeCloseTo(x, 3);
  expect(hasil.y).toBeCloseTo(y, 3);
}

describe('hitungan gerak sosok driver', () => {
  it('nilai tetap untuk empat adegan dan batas waktu', () => {
    expect(KELUAR_BELUM).toBe(0);
    expect(KELUAR_YA).toBe(1);
    expect(KELUAR_TIDAK).toBe(2);
    expect(MULAI_GERAK).toBe(660);
    expect(BATAS_WAKTU_BUKA).toBe(600000);
    expect(LAMA_WAKTU_KELUAR).toBe(2000);
    expect(X_AKHIR_TIDAK).toBe(-40);
    expect(KECEPATAN_JALAN).toBe(0.16);
    expect(PANJANG_LANGKAH).toBe(48);
    expect(JEDA_YA_ADEGAN.hitungUang).toEqual({ lembar: 160, latar: 320 });
    expect(JEDA_YA_ADEGAN.kesal).toEqual({ lembar: 300, latar: 460 });
    expect(JEDA_YA_ADEGAN.hore).toEqual({ lembar: 1000, latar: 1160 });
    expect(JEDA_YA_ADEGAN.lepasHelm).toEqual({ lembar: 300, latar: 460 });
  });

  it('keadaan awal sama untuk semua adegan saat lembar baru dibuka', () => {
    ADEGAN.forEach((adegan) => {
      expect(keadaanBuka(adegan, 0)).toEqual(keadaanAwal());
    });
  });

  it('keadaan awal selalu mengembalikan objek baru', () => {
    const satu = keadaanAwal();
    const dua = keadaanAwal();
    expect(satu).not.toBe(dua);
    expect(satu).toEqual(dua);
  });

  it('sosok turun lalu berjalan ke kanan saat hitung uang', () => {
    const k = keadaanBuka('hitungUang', 865);
    expect(k.samping.x).toBeCloseTo(94, 3);
    expect(k.samping.langkah).toBeCloseTo(24, 3);
    expect(k.samping.naik).toBeCloseTo(-1.5, 3);

    const akhir = keadaanBuka('hitungUang', 1180);
    expect(akhir.orang).toBeCloseTo(0, 3);
    expect(akhir.samping.tampak).toBeCloseTo(1, 3);
    expect(akhir.samping.x).toBeCloseTo(160, 3);
    expect(akhir.samping.langkah).toBeCloseTo(0, 3);
  });

  it('jentikan uang berjalan berulang', () => {
    expect(keadaanBuka('hitungUang', 1540).samping.jentik).toBeCloseTo(0.5, 3);
    expect(keadaanBuka('hitungUang', 1700).samping.jentik).toBeCloseTo(0.25, 3);
    expect(keadaanBuka('hitungUang', 2360).samping.jentik).toBeCloseTo(0, 3);
    expect(keadaanBuka('hitungUang', 3940).samping.jentik).toBeCloseTo(0.5, 3);
  });

  it('sosok kesal berganti dari samping ke depan', () => {
    const awal = keadaanBuka('kesal', 1180);
    expect(awal.samping.tampak).toBeCloseTo(1, 3);
    expect(awal.depan.tampak).toBeCloseTo(0, 3);

    const ganti = keadaanBuka('kesal', 1300);
    expect(ganti.samping.tampak).toBeCloseTo(0, 3);
    expect(ganti.depan.tampak).toBeCloseTo(1, 3);
    expect(ganti.depan.x).toBeCloseTo(160, 3);

    expect(keadaanBuka('kesal', 1560).depan.urat).toBeCloseTo(1.25, 3);

    const hentak = keadaanBuka('kesal', 1780);
    expect(hentak.depan.hentak).toBeCloseTo(0.875, 3);
    expect(hentak.depan.debu).toBeCloseTo(0, 3);
    expect(hentak.depan.urat).toBeCloseTo(1, 3);

    const amid = keadaanBuka('kesal', 1920);
    expect(amid.depan.hentak).toBeCloseTo(0, 3);
    expect(amid.depan.debu).toBeCloseTo(0.981, 3);
    expect(amid.depan.naik).toBeCloseTo(0.785, 3);
    expect(amid.depan.urat).toBeCloseTo(1.196, 3);
  });

  it('adegan hore hanya membuka tutup bagasi', () => {
    const k = keadaanBuka('hore', 900);
    expect(k.tutup).toBeCloseTo(-75, 3);
    expect(k.orang).toBeCloseTo(1, 3);
  });

  it('adegan lepas helm mengangkat lengan lalu memindahkan helm', () => {
    const angkat = keadaanBuka('lepasHelm', 1440);
    expect(angkat.samping.angkat).toBeCloseTo(1, 3);
    expect(angkat.samping.helm).toBeCloseTo(0, 3);
    expect(angkat.ayun).toBeCloseTo(2.5, 3);

    expect(keadaanBuka('lepasHelm', 1600).samping.helm).toBeCloseTo(0.875, 3);
    expect(keadaanBuka('lepasHelm', 1760).samping.helm).toBeCloseTo(1, 3);
  });

  it('keluar ya pada adegan hore melompat lalu mendarat', () => {
    const lompat = keadaanSosok('hore', 3000, 310, KELUAR_YA);
    expect(lompat.depan.x).toBeCloseTo(94, 3);
    expect(lompat.depan.naik).toBeCloseTo(-12, 3);
    expect(lompat.orang).toBeCloseTo(0, 3);
    expect(lompat.tutup).toBeCloseTo(0, 3);

    const turun = keadaanSosok('hore', 3000, 970, KELUAR_YA);
    expect(turun.depan.x).toBeCloseTo(160, 3);
    expect(turun.depan.naik).toBeCloseTo(-10, 3);

    const mendarat = keadaanSosok('hore', 3000, 1200, KELUAR_YA);
    expect(mendarat.depan.x).toBeCloseTo(160, 3);
    expect(mendarat.depan.naik).toBeCloseTo(0, 3);
  });

  it('keluar ya pada adegan kesal menghentakkan kaki sekali', () => {
    const hentak = keadaanSosok('kesal', 3000, 60, KELUAR_YA);
    expect(hentak.depan.hentak).toBeCloseTo(0.936, 3);

    const hentakan = keadaanSosok('kesal', 3000, 200, KELUAR_YA);
    expect(hentakan.depan.debu).toBeCloseTo(0.924, 3);
    expect(hentakan.depan.urat).toBeCloseTo(1.394, 3);

    expect(keadaanSosok('kesal', 3000, 500, KELUAR_YA).depan.urat).toBeCloseTo(
      1,
      3,
    );
  });

  it('keluar ya pada adegan lepas helm berjalan jauh', () => {
    expect(
      keadaanSosok('lepasHelm', 3000, 990, KELUAR_YA).samping.x,
    ).toBeCloseTo(320, 3);
    expect(
      keadaanSosok('lepasHelm', 3000, 1920, KELUAR_YA).samping.x,
    ).toBeCloseTo(480, 3);
  });

  it('keluar ya saat sosok masih turun melanjutkannya', () => {
    const awal = keadaanSosok('lepasHelm', 700, 0, KELUAR_YA);
    expect(awal.orang).toBeCloseTo(0.364, 3);
    expect(awal.samping.tampak).toBeCloseTo(0.636, 3);
    expect(awal.samping.x).toBeCloseTo(72, 3);

    const lanjut = keadaanSosok('lepasHelm', 700, 140, KELUAR_YA);
    expect(lanjut.orang).toBeCloseTo(0, 3);
    expect(lanjut.samping.tampak).toBeCloseTo(1, 3);
    expect(lanjut.samping.x).toBeCloseTo(85.763, 3);

    expect(
      keadaanSosok('lepasHelm', 700, 500, KELUAR_YA).samping.x,
    ).toBeCloseTo(147.699, 3);
  });

  it('keluar ya sebelum sosok turun tidak memunculkan sosok', () => {
    const k = keadaanSosok('hitungUang', 600, 500, KELUAR_YA);
    expect(k.orang).toBeCloseTo(1, 3);
    expect(k.samping.tampak).toBeCloseTo(0, 3);
  });

  it('keluar ya pada adegan kesal memindahkan sosok dari samping ke depan', () => {
    const awal = keadaanSosok('kesal', 1200, 0, KELUAR_YA);
    expect(awal.samping.tampak).toBeCloseTo(0.579, 3);
    expect(awal.depan.tampak).toBeCloseTo(0.421, 3);

    const ganti = keadaanSosok('kesal', 1200, 140, KELUAR_YA);
    expect(ganti.samping.tampak).toBeCloseTo(0, 3);
    expect(ganti.depan.tampak).toBeCloseTo(1, 3);
  });

  it('keluar tidak membalikkan sosok lalu berjalan ke kiri', () => {
    const awal = keadaanSosok('hitungUang', 3000, 0, KELUAR_TIDAK);
    expect(awal.samping.x).toBeCloseTo(160, 3);
    expect(awal.samping.arah).toBeCloseTo(1, 3);
    expect(awal.samping.uang).toBeCloseTo(1, 3);

    expect(
      keadaanSosok('hitungUang', 3000, 119, KELUAR_TIDAK).samping.arah,
    ).toBeCloseTo(1, 3);
    expect(
      keadaanSosok('hitungUang', 3000, 120, KELUAR_TIDAK).samping.arah,
    ).toBeCloseTo(-1, 3);

    const jalan = keadaanSosok('hitungUang', 3000, 725, KELUAR_TIDAK);
    expect(jalan.samping.x).toBeCloseTo(60, 3);
    expect(jalan.geserGaris).toBeCloseTo(-100, 3);
    expect(jalan.samping.uang).toBeCloseTo(0, 3);

    const jauh = keadaanSosok('hitungUang', 3000, 1350, KELUAR_TIDAK);
    expect(jauh.samping.x).toBeCloseTo(-40, 3);
    expect(jauh.geserGaris).toBeCloseTo(-200, 3);
  });

  it('keluar tidak pada adegan hore berjalan ke kiri dari awal', () => {
    const awal = keadaanSosok('hore', 3000, 0, KELUAR_TIDAK);
    expect(awal.samping.arah).toBeCloseTo(-1, 3);
    expect(awal.samping.x).toBeCloseTo(72, 3);

    const jalan = keadaanSosok('hore', 3000, 450, KELUAR_TIDAK);
    expect(jalan.samping.x).toBeCloseTo(16, 3);
    expect(jalan.orang).toBeCloseTo(0, 3);
    expect(jalan.samping.tampak).toBeCloseTo(1, 3);
    expect(jalan.tutup).toBeCloseTo(0, 3);

    expect(
      keadaanSosok('hore', 3000, 800, KELUAR_TIDAK).samping.x,
    ).toBeCloseTo(-40, 3);
  });

  it('titik gambar saat keadaan awal', () => {
    const t = titikSosok('hitungUang', keadaanAwal());
    titikHarus(t.samping.pinggul, 72, 50);
    titikHarus(t.samping.bahu, 74, 24);
    titikHarus(t.samping.kakiDekat, 72, 88);
    titikHarus(t.samping.sikuDekat, 74, 36);
    titikHarus(t.samping.tanganDekat, 74, 48);
    expect(t.samping.uang).toEqual([45, 45, 45, 45]);
    titikHarus(t.samping.gantung, 73.7, -9.2);
    titikHarus(t.samping.kepala, 75, 15);
    expect(t.samping.putarHelm).toBeCloseTo(0, 3);
  });

  it('titik gambar saat hitung uang berjalan dan menghitung uang', () => {
    const t = titikSosok('hitungUang', keadaanBuka('hitungUang', 2360));
    titikHarus(t.samping.kakiDekat, 169.193, 86.871);
    titikHarus(t.samping.kakiJauh, 150.807, 86.871);
    titikHarus(t.samping.sikuDekat, 172, 32);
    titikHarus(t.samping.tanganDekat, 184, 36);
    titikHarus(t.samping.sikuJauh, 165, 37);
    titikHarus(t.samping.tanganJauh, 178, 37);
    expect(t.samping.uang).toEqual([15, 35, 55, 75]);

    const tengah = titikSosok('hitungUang', keadaanBuka('hitungUang', 1540));
    titikHarus(tengah.samping.tanganJauh, 176.478, 30.897);
    expect(tengah.samping.uang).toEqual([32.5, 52.5, 72.5, 22.5]);
  });

  it('titik gambar saat helm dilepas', () => {
    const t = titikSosok('lepasHelm', keadaanBuka('lepasHelm', 3000));
    titikHarus(t.samping.sikuDekat, 167, 35);
    titikHarus(t.samping.tanganDekat, 174, 44);
    titikHarus(t.samping.gantung, 174, 44);
    titikHarus(t.samping.kepala, 163, 15);
    expect(t.samping.tampakTali).toBeCloseTo(1, 3);
  });

  it('titik gambar depan untuk adegan kesal dengan kaki terangkat', () => {
    const dasar = keadaanBuka('kesal', 3000);
    const t = titikSosok('kesal', dasar);
    titikHarus(t.depan.kakiKiri, 150, 87);
    titikHarus(t.depan.kakiKanan, 170, 87);
    titikHarus(t.depan.sikuKiri, 148, 37);
    titikHarus(t.depan.tanganKiri, 156, 45);
    titikHarus(t.depan.sikuKanan, 172, 37);
    titikHarus(t.depan.tanganKanan, 164, 45);
    titikHarus(t.depan.leher, 160, 26);
    titikHarus(t.depan.bahu, 160, 28);
    titikHarus(t.depan.helm, 160, 0);
    titikHarus(t.depan.urat, 143, -3);
    titikHarus(t.depan.debu, 170, 86);

    const hentak = { ...dasar, depan: { ...dasar.depan, hentak: 1 } };
    const tHentak = titikSosok('kesal', hentak);
    titikHarus(tHentak.depan.kakiKanan, 174, 76);
  });

  it('titik gambar saat melompat hore', () => {
    const t = titikSosok('hore', keadaanSosok('hore', 3000, 310, KELUAR_YA));
    titikHarus(t.depan.pinggul, 94, 38);
    titikHarus(t.depan.kakiKiri, 84, 75);
    titikHarus(t.depan.sikuKiri, 85, 5);
    titikHarus(t.depan.tanganKiri, 80, -7);
    titikHarus(t.depan.tanganKanan, 108, -7);
    titikHarus(t.depan.helm, 94, -12);
  });

  it('titik gambar saat keluar tidak', () => {
    const t = titikSosok(
      'hitungUang',
      keadaanSosok('hitungUang', 3000, 300, KELUAR_TIDAK),
    );
    titikHarus(t.samping.pinggul, 128, 48.643);
    titikHarus(t.samping.bahu, 126, 22.643);
    titikHarus(t.samping.kakiDekat, 142.06, 83.946);
  });
});
