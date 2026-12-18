/**
 * Teks buat layar rute.
 *
 * Jarak, durasi, sumber perkiraan, dan baris alamat ditulis di sini
 * supaya kartu dan pil di layar rute konsisten.
 */

import { formatOrderTime } from '../formatOrderTime';
import type { AlamatBaris } from '../screens/orderRowRead';

/** Pemisah antara jarak dan durasi. */
const TITIK_TENGAH = '\u00b7';

/** Batas jarak meter sebelum ditulis jadi kilometer. */
const BATAS_METER = 1000;

/** Batas kilometer sebelum ditulis jadi kilometer bulat. */
const BATAS_KM = 10;

/** Kata penanda waktu kemarin. */
const KEMARIN = 'Kemarin';

/**
 * Jarak rute jadi teks.
 *
 * Jarak dibulatkan dulu, baru satuannya dipilih. Bulat ke sepuluh meter,
 * kalau hasilnya di bawah 1000 meter ditulis dalam meter, jadi "990 m".
 * Selain itu dibulatkan ke sepersepuluh kilometer, kalau hasilnya di bawah
 * 10 kilometer ditulis dengan satu angka di belakang koma, jadi "9,9 km".
 * Sisanya dibulatkan jadi kilometer bulat, jadi "10 km".
 */
export function formatJarak(meter: number): string {
  const bulatMeter = Math.round(meter / 10) * 10;
  if (bulatMeter < BATAS_METER) {
    return `${bulatMeter} m`;
  }
  const bulatKm = Math.round(meter / 100) / 10;
  if (bulatKm < BATAS_KM) {
    return `${bulatKm.toFixed(1).replace('.', ',')} km`;
  }
  return `${Math.round(meter / 1000)} km`;
}

/**
 * Durasi rute jadi teks.
 *
 * Menit dibulatkan dan paling sedikit satu, jadi durasi sekecil apa pun
 * tetap terbaca. Di bawah satu jam ditulis dalam menit, sisanya ditulis
 * dalam jam dan menit.
 */
export function formatDurasi(detik: number): string {
  const menit = Math.max(1, Math.round(detik / 60));
  if (menit < 60) {
    return `${menit} menit`;
  }
  const jam = Math.floor(menit / 60);
  const sisa = menit % 60;
  if (sisa === 0) {
    return `${jam} jam`;
  }
  return `${jam} jam ${sisa} menit`;
}

/**
 * Judul kartu rute, gabungan jarak dan durasi.
 *
 * Kalau salah satu angka tidak ada, yang ada saja yang ditulis. Kalau
 * tidak ada angka sama sekali, hasilnya null.
 */
export function judulAngka(meter?: number, detik?: number): string | null {
  const jarak = typeof meter === 'number' ? formatJarak(meter) : null;
  const durasi = typeof detik === 'number' ? formatDurasi(detik) : null;

  if (jarak !== null && durasi !== null) {
    return `${jarak} ${TITIK_TENGAH} ${durasi}`;
  }
  if (jarak !== null) return jarak;
  if (durasi !== null) return durasi;
  return null;
}

/**
 * Keterangan sumber perkiraan rute.
 *
 * Kemarin ditulis dengan huruf kecil supaya menyambung dengan kata
 * "Perkiraan dari".
 */
export function baruDari(fetchedAt: number, nowMs: number): string {
  const teks = formatOrderTime(fetchedAt, nowMs);
  const kecil = teks.startsWith(KEMARIN)
    ? `kemarin${teks.slice(KEMARIN.length)}`
    : teks;
  return `Perkiraan dari ${kecil}`;
}

/**
 * Baris alamat tujuan, jalan lalu kota dan kode pos.
 *
 * Bagian yang kosong dilewati. Kalau semua bagian kosong, hasilnya null.
 */
export function barisAlamat(alamat: AlamatBaris): string | null {
  const kota = [alamat.city, alamat.postalCode]
    .filter((bagian): bagian is string =>
      typeof bagian === 'string' && bagian.length > 0,
    )
    .join(' ');
  const bagian = [alamat.street, kota].filter(
    (teks): teks is string => typeof teks === 'string' && teks.length > 0,
  );
  if (bagian.length === 0) return null;
  return bagian.join(` ${TITIK_TENGAH} `);
}
