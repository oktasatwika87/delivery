/**
 * Tes pembuka navigasi luar.
 *
 * Navigasi dibuka di Google Maps, jadi alamatnya harus persis supaya
 * tujuan dan mode jalannya benar.
 */

import { Linking } from 'react-native';

import { bukaNavigasi, urlNavigasi } from './navigasiLuar';

describe('urlNavigasi', () => {
  it('alamatnya menuju Google Maps dengan tujuan dan mode motor', () => {
    expect(urlNavigasi({ lat: -6.2, lng: 106.85 })).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-6.2%2C106.85' +
        '&travelmode=two-wheeler&dir_action=navigate',
    );
  });
});

describe('bukaNavigasi', () => {
  it('membuka alamat navigasi di luar aplikasi', () => {
    const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    try {
      bukaNavigasi({ lat: -6.2, lng: 106.85 });

      expect(spy).toHaveBeenCalledWith(
        'https://www.google.com/maps/dir/?api=1&destination=-6.2%2C106.85' +
          '&travelmode=two-wheeler&dir_action=navigate',
      );
    } finally {
      spy.mockRestore();
    }
  });

  it('gagal membuka tidak melempar galat', () => {
    const spy = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('gagal'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(() => bukaNavigasi({ lat: -6.2, lng: 106.85 })).not.toThrow();
    } finally {
      spy.mockRestore();
      warn.mockRestore();
    }
  });
});
