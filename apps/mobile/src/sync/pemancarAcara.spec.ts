import { PemancarAcara } from './pemancarAcara';

describe('PemancarAcara', () => {
  it('semua pendengar acara itu dapat datanya, acara lain tidak', () => {
    const pemancar = new PemancarAcara<'a' | 'b'>();
    const satu = jest.fn();
    const dua = jest.fn();
    const lain = jest.fn();
    pemancar.on('a', satu);
    pemancar.on('a', dua);
    pemancar.on('b', lain);

    pemancar.emit('a', 7);

    expect(satu).toHaveBeenCalledWith(7);
    expect(dua).toHaveBeenCalledWith(7);
    expect(lain).not.toHaveBeenCalled();
  });

  it('fungsi yang dipasang dua kali hanya dipanggil sekali', () => {
    const pemancar = new PemancarAcara<'a'>();
    const dengar = jest.fn();
    pemancar.on('a', dengar);
    pemancar.on('a', dengar);

    pemancar.emit('a', null);

    expect(dengar).toHaveBeenCalledTimes(1);
  });

  it('berhenti lewat fungsi hasil on maupun lewat off', () => {
    const pemancar = new PemancarAcara<'a'>();
    const satu = jest.fn();
    const dua = jest.fn();
    const berhenti = pemancar.on('a', satu);
    pemancar.on('a', dua);

    berhenti();
    pemancar.off('a', dua);
    pemancar.emit('a', null);

    expect(satu).not.toHaveBeenCalled();
    expect(dua).not.toHaveBeenCalled();
  });

  it('acara tanpa pendengar: tidak galat', () => {
    const pemancar = new PemancarAcara<'a'>();

    expect(() => pemancar.emit('a', null)).not.toThrow();
    expect(() => pemancar.off('a', jest.fn())).not.toThrow();
  });
});
