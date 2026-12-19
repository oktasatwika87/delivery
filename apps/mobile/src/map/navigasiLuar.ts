/**
 * Pembuka navigasi di aplikasi peta luar.
 *
 * Petunjuk belok demi belok tidak digambar di dalam aplikasi, jadi
 * driver diarahkan ke Google Maps untuk sisanya.
 */

import { Linking } from 'react-native';

/** Titik tujuan navigasi, latitude lalu longitude. */
export interface TitikNavigasi {
  lat: number;
  lng: number;
}

/**
 * Alamat halaman navigasi Google Maps.
 *
 * Angkanya ditulis apa adanya supaya alamatnya persis sama dengan yang
 * ditulis di aplikasi peta luar.
 */
export function urlNavigasi({ lat, lng }: TitikNavigasi): string {
  return (
    'https://www.google.com/maps/dir/?api=1&destination=' +
    `${String(lat)}%2C${String(lng)}` +
    '&travelmode=two-wheeler&dir_action=navigate'
  );
}

/**
 * Buka halaman navigasi di aplikasi peta luar.
 *
 * Gagal membuka tidak menggagalkan apa-apa, cuma dicatat di log, karena
 * driver masih bisa melihat tujuan di kartu rute.
 */
export function bukaNavigasi(titik: TitikNavigasi): void {
  Linking.openURL(urlNavigasi(titik)).catch((err: unknown) => {
    console.warn('[navigasiLuar] halaman navigasi gagal dibuka:', err);
  });
}
