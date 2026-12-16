/**
 * Warna gambar adegan layar Masuk.
 *
 * Warna ini bukan token tema karena hanya dipakai gambar adegan ini. Opasitas
 * yang menempel di warna ditulis di komponen yang memakainya.
 */

/** Satu titik warna dalam gradien langit. */
export interface TitikWarna {
  /** Letak titik warna dalam gradien, dari nol sampai satu. */
  letak: number;
  /** Nilai warna di titik itu. */
  warna: string;
}

/** Titik warna langit dari atas ke bawah. */
export const TITIK_LANGIT: TitikWarna[] = [
  { letak: 0, warna: '#080A12' },
  { letak: 0.42, warna: '#0B1124' },
  { letak: 0.74, warna: '#12295E' },
  { letak: 0.84, warna: '#0F1A3A' },
  { letak: 1, warna: '#0B0D16' },
];

/** Warna gambar adegan layar Masuk. */
export const WARNA_ADEGAN = {
  cahayaLangit: '#105BFF',
  bintang: '#EEF1F8',
  bintangJatuh: '#FFFFFF',
  gunung: '#0E1733',
  punggungGunung: '#6F9BFF',
  bukit: '#0A1124',
  palem: '#0A1022',
  gerbang: '#080B16',
  batuGerbang: '#131A31',
  tepiGerbang: '#6F9BFF',
  cahayaPelita: '#FE8500',
  apiPelita: '#FFC46B',
  aspal: '#0A0C13',
  pantulanJalan: '#105BFF',
  garisPutus: '#F2F3F7',
  pantulanRem: '#FF3B3B',
  garisMotor: '#E3E7F1',
  isiKotak: '#1E2230',
  isiRoda: '#0A0D17',
  lampuDepan: '#FFF1D6',
  garisLaju: '#9FB9FF',
  bayangan: '#000000',
  sorot: '#FFE2AE',
  lampuRem: '#FF3B3B',
  titikRem: '#FF6B6B',
  kabur: '#C9D2E6',
  percikTengah: '#FFFFFF',
  percikTepi: '#DCE6FF',
  percikLuar: '#6F9BFF',
  debu: '#9AA2B8',
  asap: '#7A8199',
  jejak: '#6F9BFF',
  ujungJejak: '#DCE6FF',
  halo: '#105BFF',
  namaDasar: '#F2F3F7',
  kilauPutih: '#FFFFFF',
  kilauBiru: '#9FC0FF',
  penutup: '#080A12',
  /** Latar layar sewaktu adegan jauh masih gelap. */
  latarJauh: '#0B0C12',
  /** Warna aspal yang masih jauh di kejauhan. */
  aspalJauh: '#0E1018',
  /** Warna aspal yang sudah dekat. */
  aspalDekat: '#171A26',
  /** Warna terang lorong di sisi jalan. */
  lorong: '#9FB9FF',
  /** Warna garis tengah jalan. */
  garisTengah: '#6F9BFF',
  /** Warna tengah lampu motor. */
  lampuTengah: '#FFF4DE',
  /** Warna tepi lampu motor. */
  lampuJauh: '#FFE2AE',
  /** Warna tengah cahaya di sekitar lampu. */
  suar: '#9FC0FF',
  /** Warna tepi cahaya di sekitar lampu. */
  suarLuar: '#6F9BFF',
  /** Warna inti lampu motor. */
  intiLampu: '#FFFFFF',
  /** Warna pusat kilat. */
  kilat: '#FFFFFF',
  /** Warna kilat bagian dalam. */
  kilatDalam: '#EEF3FF',
  /** Warna kilat bagian tengah. */
  kilatTengah: '#A9C4FF',
  /** Warna kilat bagian luar. */
  kilatLuar: '#105BFF',
  /** Warna gelombang cahaya dari roda depan. */
  gelombang: '#EAF1FF',
  /** Warna cincin pertama dari hantaman helm. */
  cincinHangat: '#FFC37A',
  /** Warna cincin kedua dari hantaman helm. */
  cincinDingin: '#9FC0FF',
  /** Warna pijar dari hantaman helm. */
  pijar: '#FFD9A3',
} as const;
