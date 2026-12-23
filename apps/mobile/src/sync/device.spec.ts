/**
 * Id HP dibuat sekali, disimpan, lalu dipakai terus.
 */

const POLA_UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

type ModulDevice = typeof import('./device');

/** Muat ulang modulnya, seperti app yang baru dibuka. */
function muatUlang(): ModulDevice {
  jest.resetModules();
  return jest.requireActual<ModulDevice>('./device');
}

function simpanan(): typeof import('@react-native-async-storage/async-storage').default {
  return jest.requireActual('@react-native-async-storage/async-storage').default;
}

describe('getDeviceId', () => {
  it('membuat id UUID v4 lalu menyimpannya', async () => {
    const { getDeviceId } = muatUlang();

    const id = await getDeviceId();

    expect(id).toMatch(POLA_UUID_V4);
    expect(await simpanan().getItem('sync_device_id')).toBe(id);
  });

  it('dipanggil lagi: id sama', async () => {
    const { getDeviceId } = muatUlang();

    expect(await getDeviceId()).toBe(await getDeviceId());
  });

  it('id yang sudah tersimpan dipakai, tidak dibuat baru', async () => {
    const { getDeviceId } = muatUlang();
    await simpanan().setItem('sync_device_id', 'id-lama');

    expect(await getDeviceId()).toBe('id-lama');
  });
});
