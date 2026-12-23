import { parseIsoMsOrNull } from './parseIsoMs';

describe('parseIsoMsOrNull', () => {
  it('waktu ISO jadi milidetik', () => {
    expect(parseIsoMsOrNull('1970-01-01T00:00:01.500Z')).toBe(1500);
  });

  it.each([[''], ['bukan waktu'], [null], [undefined], [1500], [new Date(0)]])(
    '%p bukan waktu yang bisa dibaca',
    (nilai) => {
      expect(parseIsoMsOrNull(nilai)).toBeNull();
    },
  );
});
