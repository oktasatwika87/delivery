/**
 * Device ID generator dan storage.
 *
 * Generate UUID sekali, simpan ke AsyncStorage.
 * ID konsisten sepanjang install app (survive restart).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import reactNativeUUID from 'react-native-uuid';

const DEVICE_ID_KEY = 'sync_device_id';

let cachedDeviceId: string | null = null;

/**
 * Ambil atau generate device ID.
 * ID di-load dari AsyncStorage kalau sudah ada, otherwise di-generate dan disimpan.
 * Konsisten di setiap app launch, tidak di-generate ulang.
 */
export async function getDeviceId(): Promise<string> {
  if (cachedDeviceId) return cachedDeviceId;

  // Coba load dari AsyncStorage
  const stored = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (stored) {
    cachedDeviceId = stored;
    return cachedDeviceId;
  }

  // Generate baru dan simpan
  cachedDeviceId = reactNativeUUID.v4();
  await AsyncStorage.setItem(DEVICE_ID_KEY, cachedDeviceId);

  return cachedDeviceId;
}
