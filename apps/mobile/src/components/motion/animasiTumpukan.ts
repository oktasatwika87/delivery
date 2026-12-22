/**
 * Animasi tumpukan layar driver dan customer.
 *
 * react-native-screens 3.37 menganggap 'slide_from_right' sebagai animasi
 * buatan, jadi gestur geser kembali dari tepi kiri tidak jalan di iOS.
 * Di iOS dipakai animasi bawaan (default) supaya gestur kembali jalan.
 */

import { type Platform } from 'react-native';

/** Macam animasi yang boleh dipakai native-stack. */
export type AnimasiTumpukan = 'none' | 'default' | 'slide_from_right';

/** Macam animasi yang boleh dipakai native-stack untuk lembar layar. */
export type AnimasiLembar = 'none' | 'slide_from_bottom';

export function animasiTumpukan(
  kurangiGerak: boolean,
  os: typeof Platform.OS,
): AnimasiTumpukan {
  if (kurangiGerak) return 'none';
  if (os === 'ios') return 'default';
  return 'slide_from_right';
}

/**
 * Animasi lembar layar.
 *
 * Lembar masuk dari bawah, seperti panel yang naik. Kalau pengguna minta
 * kurangi gerak, animasi dimatikan supaya layar langsung tampil.
 */
export function animasiLembar(kurangiGerak: boolean): AnimasiLembar {
  if (kurangiGerak) return 'none';
  return 'slide_from_bottom';
}
