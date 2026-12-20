/**
 * Tiruan sederhana @sayem314/react-native-keep-awake untuk tes.
 *
 * Pustaka aslinya butuh modul React Native, jadi di jest repo ini dipetakan ke
 * berkas ini lewat moduleNameMapper di jest.config.js.
 *
 * Yang ditiru cuma activateKeepAwake dan deactivateKeepAwake, jadi keduanya
 * dicatat sebagai jest.fn() supaya bisa diperiksa. useKeepAwake dan
 * KeepAwake ikut ada supaya bentuknya sama dengan pustaka.
 *
 * Polanya sama dengan tiruan react-native-haptic-feedback di src/__mocks__/.
 */

declare const module: { exports: unknown };

const activateKeepAwake = jest.fn();
const deactivateKeepAwake = jest.fn();
const useKeepAwake = jest.fn();

/** Komponen tiruan, sama seperti di pustaka: mengembalikan null. */
function KeepAwake(): null {
  return null;
}

module.exports = {
  __esModule: true,
  default: KeepAwake,
  activateKeepAwake,
  deactivateKeepAwake,
  useKeepAwake,
};

// Supaya berkas ini jadi modul, bukan skrip global yang menabrak variabel
// module bawaan Node.
export {};
