/**
 * location, abstraksi tipis di atas LocationManager MapLibre (v10.2.1).
 *
 * MapLibre React Native sudah include LocationManager bawaan yang:
 *   - Foreground-only (start/stop saat app aktif)
 *   - Tidak butuh internet (GPS satelit)
 *   - Meng-update state internal + emit ke subscriber tiap ada location update
 *
 * Kita pakai itu, bukannya install @react-native-community/geolocation terpisah,
 * single source of truth untuk GPS, hemat dependensi.
 *
 * Runtime Permission:
 *   - Android API 23+ mewajibkan runtime permission request via PermissionsAndroid
 *     SEBELUM LocationManager.addListener() dipanggil.
 *   - Fallback-nya: request permission di dalam subscribe(), baru aktifkan listener.
 *   - Kalau permission ditolak, pendengar tetap ditambahkan lalu menunggu.
 *     Begitu izinnya diberikan, dari layar lain atau dari Pengaturan, semua
 *     pendengar mulai menerima posisi tanpa app perlu dibuka ulang.
 *
 * Catatan:
 *   - Lokasi TIDAK dikirim lewat socket.io chat, dua concern ini independen.
 *     Lokasi hanya dipakai untuk render di MapView & simpan ke routing service
 *     saat kurir butuh rute.
 *   - Saat offline, location update dari satelit GPS tetap jalan, yang
 *     butuh internet hanya sync data lain (chat, sync coordinator).
 */

import { LocationManager } from '@maplibre/maplibre-react-native';
import type { Location } from '@maplibre/maplibre-react-native';
import { AppState, Platform, PermissionsAndroid } from 'react-native';
import type { NativeEventSubscription } from 'react-native';

export type { Location } from '@maplibre/maplibre-react-native';

type Listener = (location: Location) => void;

export type PermissionStatus = 'granted' | 'denied' | 'blocked' | 'never_asked';

interface LocationService {
  /**
   * Subscribe ke location update. Return unsubscribe function.
   * Async karena request permission runtime jika belum ada.
   */
  subscribe(listener: Listener): Promise<() => void>;
  /** Ambil location terakhir (kalau ada). */
  getLastKnown(): Promise<Location | null>;
  /**
   * Request lokasi permission secara eksplisit.
   * return 'granted' | 'denied' | 'blocked' | 'never_asked' | (platform lain: 'granted')
   *
   * 'granted': permission sudah diberikan
   * 'denied': permission ditolak (bisa minta lagi)
   * 'blocked': permission permanently denied (NEVER_ASK_AGAIN, harus buka Settings)
   * 'never_asked': belum pernah diminta permission
   */
  requestPermission(): Promise<PermissionStatus>;
  /** Cek apakah permission sudah granted. */
  hasPermission(): boolean;
}

class LocationServiceImpl implements LocationService {
  private readonly listeners = new Set<Listener>();
  private readonly bridgeListener: Listener;
  private permissionStatus: PermissionStatus = 'never_asked';
  private isListening = false;
  private langgananAppState: NativeEventSubscription | null = null;

  constructor() {
    this.bridgeListener = (location) => {
      this.listeners.forEach((l) => l(location));
    };
  }

  hasPermission(): boolean {
    return this.permissionStatus === 'granted';
  }

  async requestPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'android') {
      // Platform lain (iOS, dll) tidak butuh runtime permission check di Android style
      this.permissionStatus = 'granted';
      return 'granted';
    }

    try {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Izin Lokasi',
          message: 'Aplikasi ini butuh akses lokasi untuk menampilkan posisi Anda di peta.',
          buttonNeutral: 'Tanya Nanti',
          buttonNegative: 'Tolak',
          buttonPositive: 'Izinkan',
        },
      );

      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        this.permissionStatus = 'granted';
        return 'granted';
      } else if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        this.permissionStatus = 'blocked';
        console.error('[location] Permission permanently blocked, user must enable in Settings');
        return 'blocked';
      } else {
        this.permissionStatus = 'denied';
        console.warn('[location] Location permission denied');
        return 'denied';
      }
    } catch (err) {
      console.error('[location] Permission request failed:', err);
      this.permissionStatus = 'denied';
      return 'denied';
    }
  }

  async subscribe(listener: Listener): Promise<() => void> {
    if (this.permissionStatus !== 'granted') {
      const status = await this.requestPermission();
      if (status !== 'granted') {
        console.warn('[location] izin lokasi belum ada, posisi dikirim setelah izinnya diberikan');
      }
    }

    this.listeners.add(listener);
    this.sesuaikanGps();

    return () => {
      this.listeners.delete(listener);
      this.sesuaikanGps();
    };
  }

  // Cocokkan GPS dengan keadaan sekarang: ada pendengar atau tidak, dan izinnya
  // sudah ada atau belum.
  private sesuaikanGps(): void {
    if (this.listeners.size === 0) {
      this.berhentiMenunggu();
      this.matikanGps();
      return;
    }

    if (!this.isListening && this.permissionStatus === 'granted') {
      this.nyalakanGps();
    }

    if (this.isListening) {
      this.berhentiMenunggu();
    } else {
      this.tungguAppKeDepan();
    }
  }

  private nyalakanGps(): void {
    try {
      LocationManager.addListener(this.bridgeListener);
      this.isListening = true;
    } catch (err) {
      console.error('[location] Failed to add location listener:', err);
    }
  }

  private matikanGps(): void {
    if (!this.isListening) {
      return;
    }
    try {
      LocationManager.removeListener(this.bridgeListener);
      this.isListening = false;
    } catch (err) {
      console.error('[location] Failed to remove location listener:', err);
    }
  }

  // Tunggu app kembali ke depan, izin lokasi bisa saja sudah diberikan lewat
  // Pengaturan sementara app ada di belakang.
  private tungguAppKeDepan(): void {
    if (this.langgananAppState) {
      return;
    }
    this.langgananAppState = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        void this.cekIzinLagi();
      }
    });
  }

  private berhentiMenunggu(): void {
    if (!this.langgananAppState) {
      return;
    }
    this.langgananAppState.remove();
    this.langgananAppState = null;
  }

  // Cek izin lokasi tanpa memunculkan dialog, dipakai waktu app kembali ke depan.
  private async cekIzinLagi(): Promise<void> {
    if (this.permissionStatus !== 'granted') {
      try {
        const sudahAda = await PermissionsAndroid.check(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        );
        if (!sudahAda) {
          return;
        }
        this.permissionStatus = 'granted';
      } catch (err) {
        console.warn('[location] gagal cek izin lokasi:', err);
        return;
      }
    }

    this.sesuaikanGps();
  }

  getLastKnown(): Promise<Location | null> {
    return LocationManager.getLastKnownLocation().catch((err) => {
      console.warn('[location] getLastKnown failed:', err);
      return null;
    });
  }
}

export const locationService: LocationService = new LocationServiceImpl();
