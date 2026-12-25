/**
 * Tes layar rute.
 *
 * Layar rute menampilkan peta, garis rute, posisi driver, pin tujuan, dan
 * kartu rute. Yang diperiksa di sini: isi kartu menurut urutan prioritas,
 * lapisan peta, gerakan kamera, pil offline, banner wilayah, dan tombol
 * unduh.
 */

import React from 'react';
import type { ForwardedRef } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { Path } from 'react-native-svg';
import * as reanimated from 'react-native-reanimated';

import { MapScreen, ROUTE_RECALC_DISTANCE_METERS } from './MapScreen';
import type { NavigasiRute } from './MapScreen';
import { activateKeepAwake, deactivateKeepAwake } from '@sayem314/react-native-keep-awake';
import { networkMonitor } from '../map/networkMonitor';
import { locationService } from '../map/location';
import { offlineStorage } from '../map/offlineStorage';
import type { RouteResult } from '../map/routeService';
import type { Route, RouteRequest } from '../map/routing';
import { tombolKe } from '../map/kameraRute';
import { LAPISAN_TULISAN_TERBAWAH } from '../map/assets/style';
import type { PackInfo } from '../map/offlineStorage';
import { haversineDistance } from '../map/routeSnapshot';
import { iconPaths } from '../theme/icons';
import { radius, space, themes, size } from '../theme/tokens';

// --- Tiruan maplibre ---
// Pro Camera, MapView, dan tiap lapisan dicatat supaya tes bisa memeriksa
// isi dan warnanya tanpa bergantung perpustakaan native.

/** Wilayah peta yang dikirim MapView waktu tampilan peta berubah. */
interface WilayahPeta {
  properties: { heading: number; isUserInteraction: boolean };
}

/** Peristiwa mode ikut yang dikirim Camera ke pemantau. */
interface PeristiwaIkuti {
  nativeEvent: {
    payload: { followUserLocation: boolean; followUserMode: string | null };
  };
}

interface PropsCamera {
  centerCoordinate?: [number, number];
  defaultSettings?: { centerCoordinate?: [number, number]; zoomLevel?: number };
  followUserLocation?: boolean;
  followUserMode?: string;
  followZoomLevel?: number;
  onUserTrackingModeChange?: (peristiwa: PeristiwaIkuti) => void;
}

interface PropsMapView {
  children?: React.ReactNode;
  compassEnabled?: boolean;
  mapStyle?: {
    sources: Record<string, { type: string; url?: string }>;
    layers: Array<{ id: string; source?: string }>;
  };
  onDidFinishLoadingMap?: () => void;
  onRegionWillChange?: (wilayah: WilayahPeta) => void;
  onRegionDidChange?: (wilayah: WilayahPeta) => void;
}

interface PropsLokasi {
  children?: React.ReactNode;
}

interface PropsGaris {
  id?: string;
  style?: {
    lineColor?: string;
    lineWidth?: number;
    lineCap?: string;
    lineJoin?: string;
  };
  belowLayerID?: string;
}

interface PropsLingkaran {
  id?: string;
  style?: {
    circleRadius?: number;
    circleColor?: string;
    circleStrokeWidth?: number;
    circleStrokeColor?: string;
    circlePitchAlignment?: string;
    circleRadiusTransition?: { duration: number; delay: number };
  };
}

interface PropsSumber {
  id?: string;
  children?: React.ReactNode;
  shape?: {
    type?: string;
    geometry?: { type?: string; coordinates?: unknown };
  };
}

interface PropsPenanda {
  coordinate?: [number, number];
  anchor?: { x: number; y: number };
  children?: React.ReactNode;
}

type TiruanMapLibre = {
  __cameraProps: jest.Mock<void, [PropsCamera]>;
  __mapViewProps: jest.Mock<void, [PropsMapView]>;
  __lineLayers: jest.Mock<void, [PropsGaris]>;
  __circleLayers: jest.Mock<void, [PropsLingkaran]>;
  __shapeSources: jest.Mock<void, [PropsSumber]>;
  __markerViews: jest.Mock<void, [PropsPenanda]>;
  __userLocations: jest.Mock<void, [PropsLokasi]>;
  __cameraRef: {
    setCamera: jest.Mock;
    fitBounds: jest.Mock;
    flyTo: jest.Mock;
    moveTo: jest.Mock;
    zoomTo: jest.Mock;
  };
};

const mapLibreMock = jest.requireMock<TiruanMapLibre>('@maplibre/maplibre-react-native');
const cameraMock = mapLibreMock.__cameraProps;
const mapViewMock = mapLibreMock.__mapViewProps;
const lineLayerMock = mapLibreMock.__lineLayers;
const circleLayerMock = mapLibreMock.__circleLayers;
const markerViewMock = mapLibreMock.__markerViews;
const userLocationMock = mapLibreMock.__userLocations;
const mockCameraRef = mapLibreMock.__cameraRef;

jest.mock('@maplibre/maplibre-react-native', () => {
  // React di-require di dalam factory supaya tidak kena babel-plugin-jest-hoist.
  const React = require('react');
  const mockCameraProps = jest.fn();
  const mockMapViewProps = jest.fn();
  const mockLineLayers = jest.fn();
  const mockCircleLayers = jest.fn();
  const mockShapeSources = jest.fn();
  const mockMarkerViews = jest.fn();
  const mockUserLocations = jest.fn();
  const mockCameraRef = {
    setCamera: jest.fn(),
    fitBounds: jest.fn(),
    flyTo: jest.fn(),
    moveTo: jest.fn(),
    zoomTo: jest.fn(),
  };

  const Camera = React.forwardRef((props: PropsCamera, ref: ForwardedRef<unknown>) => {
    mockCameraProps(props);
    React.useImperativeHandle(ref, () => mockCameraRef);
    return null;
  });
  Camera.displayName = 'Camera';

  const MapView = (props: PropsMapView) => {
    mockMapViewProps(props);
    return props.children ?? null;
  };
  const ShapeSource = (props: PropsSumber) => {
    mockShapeSources(props);
    return props.children ?? null;
  };
  const LineLayer = (props: PropsGaris) => {
    mockLineLayers(props);
    return null;
  };
  const CircleLayer = (props: PropsLingkaran) => {
    mockCircleLayers(props);
    return null;
  };
  const MarkerView = (props: PropsPenanda) => {
    mockMarkerViews(props);
    return props.children ?? null;
  };
  const UserLocation = (props: PropsLokasi) => {
    mockUserLocations(props);
    return props.children ?? null;
  };

  const UserTrackingMode = {
    Follow: 'normal',
    FollowWithHeading: 'compass',
    FollowWithCourse: 'course',
  };

  return {
    __esModule: true,
    default: {
      MapView,
      Camera,
      ShapeSource,
      LineLayer,
      CircleLayer,
      MarkerView,
      UserLocation,
      UserTrackingMode,
    },
    MapView,
    Camera,
    ShapeSource,
    LineLayer,
    CircleLayer,
    MarkerView,
    UserLocation,
    UserTrackingMode,
    __cameraProps: mockCameraProps,
    __mapViewProps: mockMapViewProps,
    __lineLayers: mockLineLayers,
    __circleLayers: mockCircleLayers,
    __shapeSources: mockShapeSources,
    __markerViews: mockMarkerViews,
    __userLocations: mockUserLocations,
    __cameraRef: mockCameraRef,
  };
});

// --- Tiruan navigasi dan database ---

const mockNavigate = jest.fn<void, [nama: string]>();
const mockGoBack = jest.fn<void, []>();
let pendengarFokus: (() => void) | null = null;

const mockAddListener = jest.fn<() => void, [acara: string, pendengar: () => void]>(
  (_acara: string, pendengar: () => void): (() => void) => {
    pendengarFokus = pendengar;
    return () => {
      pendengarFokus = null;
    };
  },
);

const mockNavigasi: NavigasiRute = {
  goBack: mockGoBack,
  navigate: mockNavigate,
  addListener: mockAddListener,
};

// Modul navigasi asli butuh NavigationContainer, jadi ditiru di sini.
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigasi,
  useRoute: () => ({ params: { orderId: 'order-123' } }),
}));

const mockFind = jest.fn();
const mockGet = jest.fn(() => ({ find: mockFind }));
const mockDatabase = { get: mockGet };

// withDatabase tiruan menyuntik database ke layar, seperti yang dilakukan
// pembungkus aslinya.
jest.mock('@nozbe/watermelondb/react', () => ({
  withDatabase: (Component: React.ComponentType<Record<string, unknown>>) =>
    (props: Record<string, unknown>): React.JSX.Element => (
      <Component {...props} database={mockDatabase} />
    ),
}));jest.mock('@nozbe/watermelondb', () => ({
  withDatabase: (Component: React.ComponentType<Record<string, unknown>>) =>
    (props: Record<string, unknown>): React.JSX.Element => (
      <Component {...props} database={mockDatabase} />
    ),
}));

// --- Tiruan layanan ---

const mockGetRoute = jest.fn<Promise<RouteResult>, [RouteRequest]>();
jest.mock('../map/routeService', () => ({
  RouteService: jest.fn().mockImplementation(() => ({ getRoute: mockGetRoute })),
}));

jest.mock('../map/routing', () => ({
  GraphHopperRoutingProvider: jest.fn(),
}));

jest.mock('../map/networkMonitor', () => ({
  networkMonitor: {
    getStatus: jest.fn(() => 'online'),
    subscribe: jest.fn(() => () => {}),
    check: jest.fn(),
  },
}));

jest.mock('../map/location', () => ({
  locationService: {
    subscribe: jest.fn(() => Promise.resolve(() => {})),
    hasPermission: jest.fn(() => true),
    getLastKnown: jest.fn().mockResolvedValue(null),
  },
}));

jest.mock('../map/offlineStorage', () => ({
  offlineStorage: {
    listPacks: jest.fn<Promise<PackInfo[]>, []>(),
  },
}));

// --- Bantuan ---

/** Alamat contoh, dipakai di beberapa tes. */
const ALAMAT = {
  street: 'Jl. Merdeka 10',
  city: 'Bandung',
  postalCode: '40115',
};

/** Titik tujuan contoh, lng lalu lat. */
const TITIK: [number, number] = [106.85, -6.2];

interface IsianAlamat {
  street?: string;
  city?: string;
  postalCode?: string;
  coordinates?: [number, number];
}

/**
 * Baris order tiruan.
 *
 * Kolom address_json dibaca lewat _getRaw, jadi tiruannya menyediakannya.
 */
function barisOrder(isi: IsianAlamat): unknown {
  const json = JSON.stringify(isi);
  return {
    addressJson: isi,
    _getRaw: (kolom: string): unknown => (kolom === 'address_json' ? json : undefined),
  };
}

/**
 * Hasil rute tiruan.
 *
 * Waktu ambil selalu diisi, karena hasil rute selalu membawa waktu.
 */
function createMockRouteResult(
  geometry: Array<[number, number]>,
  isFromCache = false,
  tambahan: {
    distanceMeters?: number;
    durationSeconds?: number;
    fetchedAt?: number;
  } = {},
): RouteResult {
  const route: Route = {
    origin: { lng: 106.827, lat: -6.175 },
    destination: { lng: 106.85, lat: -6.2 },
    geometry,
  };
  if (tambahan.distanceMeters !== undefined) route.distanceMeters = tambahan.distanceMeters;
  if (tambahan.durationSeconds !== undefined) route.durationSeconds = tambahan.durationSeconds;
  return {
    route,
    isFromCache,
    fetchedAt: tambahan.fetchedAt ?? Date.now(),
  };
}

function createMockPackInfo(overrides: Partial<PackInfo> = {}): PackInfo {
  return {
    name: 'mock-pack',
    bounds: [
      [106.8, -6.2],
      [106.9, -6.1],
    ],
    state: 'complete',
    percentage: 100,
    completedTileCount: 100,
    completedTileSize: 1000,
    requiredResourceCount: 100,
    ...overrides,
  };
}

/** Offset meter ke utara, latitude geser sekian derajat. */
function metersNorth(latitude: number, meters: number): number {
  return latitude + meters / 111_000;
}

/** Offset meter ke timur pada latitude tertentu, longitude geser sekian derajat. */
function metersEast(longitude: number, latitude: number, meters: number): number {
  const metersPerDegLng = 111_000 * Math.cos((latitude * Math.PI) / 180);
  return longitude + meters / metersPerDegLng;
}

const DEFAULT_FALLBACK_CENTER: [number, number] = [115.2167, -8.65];

/** Tinggi kartu yang dipakai tes, supaya tepi kamera bisa dihitung. */
const TINGGI_KARTU = 120;

/** Jarak kartu dari bawah layar, inset bawah di tes selalu nol. */
const JARAK_KARTU = 12;

/** Tepi kamera yang diharapkan: atas, kanan, bawah, kiri. */
const TEPI_DIHARAPKAN = [96, 48, JARAK_KARTU + TINGGI_KARTU + 24, 48];

type HasilRender = ReturnType<typeof render>;

function renderMapScreen(): HasilRender {
  return render(
    <MapScreen
      navigation={mockNavigasi}
      route={{ params: { orderId: 'order-123' } }}
    />,
  );
}

/**
 * Beri tahu tinggi kartu rute.
 *
 * Peta asli yang mengukur kartunya, jadi tes pura-pura mengukur juga.
 */
function ukurKartu(hasil: HasilRender, tinggi = TINGGI_KARTU): void {
  fireEvent(hasil.getByTestId('kartu-rute'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height: tinggi } },
  });
}

/** Pasang penyimpan GPS supaya tes bisa memutar update lokasi. */
function setupGps(): { emit: (lat: number, lng: number) => void } {
  let tersimpan: Parameters<typeof locationService.subscribe>[0] | null = null;
  jest.mocked(locationService.subscribe).mockImplementation((pendengar) => {
    tersimpan = pendengar;
    return Promise.resolve(() => {});
  });
  return {
    emit: (lat: number, lng: number) => {
      if (!tersimpan) throw new Error('penyimpan GPS belum terpasang');
      tersimpan({ coords: { latitude: lat, longitude: lng } });
    },
  };
}

/** Tangkap_CALLBACK jaringan supaya status bisa diputar manual. */
function setupNetwork(): { emit: (status: 'online' | 'offline' | 'unknown') => void } {
  let tersimpan: ((status: 'online' | 'offline' | 'unknown') => void) | null = null;
  jest.mocked(networkMonitor.subscribe).mockImplementation((pendengar) => {
    tersimpan = pendengar;
    return () => {};
  });
  return {
    emit: (status) => {
      if (!tersimpan) throw new Error('penyimpan jaringan belum terpasang');
      tersimpan(status);
    },
  };
}

/** Id sumber ubin dari prop mapStyle MapView terakhir. */
function lastTileSourceId(): string {
  const calls = mapViewMock.mock.calls;
  if (calls.length === 0) throw new Error('MapView belum dirender');
  const props = calls[calls.length - 1][0];
  const ids = Object.keys(props.mapStyle?.sources ?? {}).filter((id) =>
    id.startsWith('tiles-'),
  );
  return ids[0] ?? '';
}

/** Panggil pendengar fokus layar, dipakai saat driver kembali ke layar rute. */
function fokusLayar(): void {
  if (!pendengarFokus) throw new Error('pendengar fokus belum terpasang');
  pendengarFokus();
}

/** Props kamera terakhir, dipakai buat membaca keadaan kamera. */
function propsCamera(): PropsCamera {
  const calls = cameraMock.mock.calls;
  if (calls.length === 0) throw new Error('Camera belum dirender');
  return calls[calls.length - 1][0];
}

/** Props MapView terakhir, dipakai buat membaca keadaan peta. */
function propsMapView(): PropsMapView {
  const calls = mapViewMock.mock.calls;
  if (calls.length === 0) throw new Error('MapView belum dirender');
  return calls[calls.length - 1][0];
}

/** Beri tahu peta sudah selesai memuat, supaya kamera boleh bergerak. */
function petaSiap(): void {
  act(() => {
    propsMapView().onDidFinishLoadingMap?.();
  });
}

/** Bilang peta mau berubah, boleh karena driver menggeser sendiri. */
function geserPeta(olehDriver: boolean, heading = 0): void {
  propsMapView().onRegionWillChange?.({
    properties: { heading, isUserInteraction: olehDriver },
  });
}

/** Bilang arah peta yang sedang dipakai. */
function ubahArahPeta(heading: number): void {
  propsMapView().onRegionDidChange?.({
    properties: { heading, isUserInteraction: false },
  });
}

/** Bilang peta asli sudah berhenti mengikuti posisi. */
function berhentiIkuti(): void {
  propsCamera().onUserTrackingModeChange?.({
    nativeEvent: { payload: { followUserLocation: false, followUserMode: null } },
  });
}

/** Tunggu sebentar, dipakai buat menunggu pengatur waktu di layar. */
function tunggu(ms: number): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(() => resolve(), ms);
  });
}

/** Riwayat jari-jari lingkaran dengan id tertentu, sesuai urutan render. */
function riwayatJariJari(id: string): number[] {
  return jest
    .mocked(circleLayerMock)
    .mock.calls.map((call) => call[0])
    .filter((props) => props.id === id)
    .map((props) => props.style?.circleRadius)
    .filter((nilai): nilai is number => nilai !== undefined);
}

/** Jari-jari lingkaran terakhir yang dirender. */
function jariJariTerakhir(id: string): number | undefined {
  const riwayat = riwayatJariJari(id);
  return riwayat.length > 0 ? riwayat[riwayat.length - 1] : undefined;
}

/** Gaya lingkaran terakhir yang dirender. */
function gayaLingkaran(id: string): PropsLingkaran['style'] | undefined {
  const calls = jest.mocked(circleLayerMock).mock.calls.map((call) => call[0]);
  const cocok = calls.filter((props) => props.id === id);
  return cocok.length > 0 ? cocok[cocok.length - 1]?.style : undefined;
}

// --- Tes ---

describe('layar rute', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetRoute.mockReset();
    pendengarFokus = null;

    jest.mocked(networkMonitor.getStatus).mockReturnValue('online');
    jest.mocked(networkMonitor.subscribe).mockReturnValue(() => {});
    jest.mocked(networkMonitor.check).mockResolvedValue('online');

    jest.mocked(locationService.subscribe).mockResolvedValue(() => {});
    jest.mocked(locationService.getLastKnown).mockResolvedValue(null);

    jest.mocked(offlineStorage.listPacks).mockResolvedValue([createMockPackInfo()]);

    mockGet.mockReturnValue({ find: mockFind });
    mockFind.mockResolvedValue(barisOrder({ ...ALAMAT, coordinates: TITIK }));
  });

  describe('peta dan lapisannya', () => {
    test('peta terpasang walau belum ada wilayah tersimpan', async () => {
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);

      const { queryByText } = renderMapScreen();

      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      expect(queryByText(/Peta offline belum tersedia/)).toBeNull();
    });

    test('peta tidak memakai kompas bawaan', async () => {
      renderMapScreen();

      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      expect(propsMapView().compassEnabled).toBe(false);
    });

    test('garis rute dua lapis dengan lebar dan warna yang benar', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(lineLayerMock).toHaveBeenCalled());

      const casing = jest
        .mocked(lineLayerMock)
        .mock.calls.map((call) => call[0])
        .find((props) => props.id === 'route-casing');
      const garis = jest
        .mocked(lineLayerMock)
        .mock.calls.map((call) => call[0])
        .find((props) => props.id === 'route-line');

      expect(casing?.style?.lineWidth).toBe(9);
      expect(casing?.style?.lineColor).toBe(themes.gelap.mapCasing);
      expect(casing?.style?.lineCap).toBe('round');
      expect(casing?.style?.lineJoin).toBe('round');
      expect(casing?.belowLayerID).toBe(LAPISAN_TULISAN_TERBAWAH);

      expect(garis?.style?.lineWidth).toBe(5);
      expect(garis?.style?.lineColor).toBe(themes.gelap.mapRoute);
      expect(garis?.style?.lineCap).toBe('round');
      expect(garis?.belowLayerID).toBe(LAPISAN_TULISAN_TERBAWAH);
    });

    test('lapisan acuan garis rute ada di gaya peta', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(lineLayerMock).toHaveBeenCalled());

      const casing = jest
        .mocked(lineLayerMock)
        .mock.calls.map((call) => call[0])
        .find((props) => props.id === 'route-casing');
      const idLapisan = propsMapView().mapStyle?.layers.map((lapisan) => lapisan.id) ?? [];

      // Kalau lapisan acuan tidak ada, pustaka menunggunya selamanya dan
      // garis rute tidak pernah tampil.
      expect(casing?.belowLayerID).toBeDefined();
      expect(idLapisan).toContain(casing?.belowLayerID);
    });

    test('dua lingkaran posisi driver', async () => {
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(circleLayerMock).toHaveBeenCalled());

      const lingkaran = jest
        .mocked(circleLayerMock)
        .mock.calls.map((call) => call[0])
        .find((props) => props.id === 'posisi-halo');
      const titik = jest
        .mocked(circleLayerMock)
        .mock.calls.map((call) => call[0])
        .find((props) => props.id === 'posisi-titik');

      expect(lingkaran?.style?.circleRadius).toBe(18);
      expect(lingkaran?.style?.circleColor).toBe(themes.gelap.mapDriverHalo);
      expect(lingkaran?.style?.circlePitchAlignment).toBe('map');
      expect(titik?.style?.circleRadius).toBe(6.5);
      expect(titik?.style?.circleColor).toBe(themes.gelap.mapDriver);
      expect(titik?.style?.circleStrokeWidth).toBe(3);
      expect(titik?.style?.circleStrokeColor).toBe(themes.gelap.mapCasing);

      expect(userLocationMock).toHaveBeenCalled();
    });

    test('pin tujuan memakai jangkarnya', async () => {
      renderMapScreen();

      await waitFor(() => expect(markerViewMock).toHaveBeenCalled());
      const penanda = markerViewMock.mock.calls[0][0];
      expect(penanda.coordinate).toEqual(TITIK);
      expect(penanda.anchor).toEqual({ x: 0.5, y: 41 / 44 });
    });

    test('tidak ada emoji di layar', async () => {
      const gps = setupGps();

      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());

      const pohon = JSON.stringify(hasil.toJSON());
      expect(pohon).not.toMatch(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
    });
  });

  describe('pil dan banner wilayah', () => {
    test('pil Offline tampil saat jaringan offline', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');

      const { getByText } = renderMapScreen();

      await waitFor(() => expect(getByText('Offline')).toBeTruthy());
    });

    test('pil Offline tidak tampil saat jaringan online', async () => {
      const { queryByText } = renderMapScreen();

      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      expect(queryByText('Offline')).toBeNull();
    });

    test('pil Offline tidak tampil saat jaringan masih diperiksa', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('unknown');

      const { queryByText } = renderMapScreen();

      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      expect(queryByText('Offline')).toBeNull();
    });

    test('banner muncul saat offline tanpa wilayah tersimpan', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);

      const { getByText } = renderMapScreen();

      await waitFor(() => expect(getByText('Peta belum tersimpan di HP')).toBeTruthy());
    });

    test('banner tidak muncul saat ada wilayah tersimpan', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');

      const { queryByText } = renderMapScreen();

      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      expect(queryByText('Peta belum tersimpan di HP')).toBeNull();
    });

    test('aksi banner membuka layar peta offline', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);

      const { getByText } = renderMapScreen();
      await waitFor(() => expect(getByText('Peta belum tersimpan di HP')).toBeTruthy());

      fireEvent.press(getByText('Peta offline'));
      expect(mockNavigate).toHaveBeenCalledWith('MapSettings');
    });

    test('tombol tutup banner menyembunyikannya', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);

      const { getByText, getByLabelText, queryByText } = renderMapScreen();
      await waitFor(() => expect(getByText('Peta belum tersimpan di HP')).toBeTruthy());

      fireEvent.press(getByLabelText('Tutup'));
      await waitFor(() => expect(queryByText('Peta belum tersimpan di HP')).toBeNull());
    });

    test('pembungkus banner berlatar surface dengan sudut radius xl', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);

      const { getByTestId } = renderMapScreen();
      await waitFor(() => expect(getByTestId('pembungkus-banner')).toBeTruthy());

      const gaya = StyleSheet.flatten(getByTestId('pembungkus-banner').props.style);
      expect(gaya?.backgroundColor).toBe(themes.gelap.surface);
      expect(gaya?.borderRadius).toBe(radius.xl);
    });

    test('ikon banner unduh', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);

      const { getByTestId } = renderMapScreen();
      await waitFor(() => expect(getByTestId('pembungkus-banner')).toBeTruthy());

      const path = within(getByTestId('pembungkus-banner')).UNSAFE_getAllByType(Path);
      expect(path.some((el) => el.props.d === iconPaths.download.d)).toBe(true);
    });

    test('banner hilang sesudah layar fokus lagi dengan wilayah ada', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);

      const { getByText, queryByText } = renderMapScreen();
      await waitFor(() => expect(getByText('Peta belum tersimpan di HP')).toBeTruthy());

      // Driver selesai mengunduh wilayah, lalu kembali ke layar rute.
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([createMockPackInfo()]);

      await act(async () => {
        fokusLayar();
      });

      expect(queryByText('Peta belum tersimpan di HP')).toBeNull();
    });
  });

  describe('isi kartu rute', () => {
    test('kartu tidak dipasang sebelum order terbaca', async () => {
      mockFind.mockImplementation(() => new Promise(() => {}));

      const { queryByTestId } = renderMapScreen();

      await waitFor(() => expect(mockFind).toHaveBeenCalled());
      expect(queryByTestId('kartu-rute')).toBeNull();
    });

    test('pembungkus kartu ada dari render pertama', async () => {
      mockFind.mockImplementation(() => new Promise(() => {}));

      const hasil = renderMapScreen();

      await waitFor(() => expect(mockFind).toHaveBeenCalled());
      expect(hasil.getByTestId('pembungkus-kartu')).toBeTruthy();
      expect(hasil.queryByTestId('kartu-rute')).toBeNull();
    });

    test('order tidak ditemukan tanpa keterangan', async () => {
      mockFind.mockRejectedValue(new Error('order tidak ada'));

      const { getByTestId, queryByTestId } = renderMapScreen();

      await waitFor(() => expect(getByTestId('kartu-rute-judul')).toBeTruthy());
      expect(getByTestId('kartu-rute-judul').props.children).toBe('Order tidak ditemukan');
      expect(queryByTestId('kartu-rute-keterangan')).toBeNull();
    });

    test('alamat tanpa titik menampilkan judul dan baris alamat', async () => {
      mockFind.mockResolvedValue(barisOrder(ALAMAT));

      const { getByTestId } = renderMapScreen();

      await waitFor(() => expect(getByTestId('kartu-rute-judul')).toBeTruthy());
      expect(getByTestId('kartu-rute-judul').props.children).toBe(
        'Alamat ini belum punya titik di peta',
      );
      expect(getByTestId('kartu-rute-keterangan').props.children).toBe(
        'Jl. Merdeka 10 \u00b7 Bandung 40115',
      );
    });

    test('judul kartu berisi jarak dan durasi rute', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult(
          [
            [106.84, -6.21],
            [106.86, -6.17],
          ],
          false,
          { distanceMeters: 4200, durationSeconds: 720 },
        ),
      );

      const { getByTestId } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(getByTestId('kartu-rute-judul')).toBeTruthy());
      expect(getByTestId('kartu-rute-judul').props.children).toBe('4,2 km \u00b7 12 menit');
      expect(getByTestId('kartu-rute-keterangan').props.children).toBe(
        'Jl. Merdeka 10 \u00b7 Bandung 40115',
      );
    });

    test('rute dari simpanan tanpa angka menampilkan Rute tersimpan', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult(
          [
            [106.84, -6.21],
            [106.86, -6.17],
          ],
          true,
        ),
      );

      const { getByTestId } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(getByTestId('kartu-rute-judul')).toBeTruthy());
      expect(getByTestId('kartu-rute-judul').props.children).toBe('Rute tersimpan');
    });

    test('rute dari simpanan menyebut perkiraan dari kemarin', async () => {
      const gps = setupGps();
      const kemarin = Date.now() - 24 * 60 * 60 * 1000;
      mockGetRoute.mockResolvedValue(
        createMockRouteResult(
          [
            [106.84, -6.21],
            [106.86, -6.17],
          ],
          true,
          { fetchedAt: kemarin },
        ),
      );

      const { getByTestId } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(getByTestId('kartu-rute-keterangan')).toBeTruthy());
      const keterangan = String(getByTestId('kartu-rute-keterangan').props.children);
      expect(keterangan.startsWith('Perkiraan dari kemarin')).toBe(true);
    });

    test('rute yang belum bisa dihitung tidak menampilkan pesan teknis', async () => {
      const gps = setupGps();
      mockGetRoute.mockRejectedValue(new Error('Timeout GraphHopper: 10 detik.'));

      const { getByTestId, queryByText } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(getByTestId('kartu-rute-judul')).toBeTruthy());
      expect(getByTestId('kartu-rute-judul').props.children).toBe('Rute belum bisa dihitung');
      expect(queryByText(/Timeout GraphHopper/)).toBeNull();
    });

    test('selama rute dihitung judulnya Menghitung rute', async () => {
      const gps = setupGps();
      mockGetRoute.mockImplementation(() => new Promise(() => {}));

      const { getByTestId } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(getByTestId('kartu-rute-judul')).toBeTruthy());
      expect(getByTestId('kartu-rute-judul').props.children).toBe('Menghitung rute');
    });

    test('selama dihitung ulang isi rute lama tetap tampil', async () => {
      const gps = setupGps();
      const tertahan: Array<(value: RouteResult) => void> = [];
      mockGetRoute.mockImplementation(
        () =>
          new Promise<RouteResult>((resolve) => {
            tertahan.push(resolve);
          }),
      );

      const { getByTestId } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(getByTestId('kartu-rute-judul')).toBeTruthy());
      expect(getByTestId('kartu-rute-judul').props.children).toBe('Menghitung rute');

      await act(async () => {
        tertahan[0](
          createMockRouteResult(
            [
              [106.84, -6.21],
              [106.86, -6.17],
            ],
            false,
            { distanceMeters: 4200, durationSeconds: 720 },
          ),
        );
        await Promise.resolve();
      });

      expect(getByTestId('kartu-rute-judul').props.children).toBe('4,2 km \u00b7 12 menit');
    });

    test('rute langsung yang cuma satu titik tetap menulis angkanya', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([TITIK], false, { distanceMeters: 0, durationSeconds: 0 }),
      );

      const { getByTestId } = renderMapScreen();
      act(() => {
        gps.emit(TITIK[1], TITIK[0]);
      });

      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(getByTestId('kartu-rute-judul').props.children).toBe('0 m \u00b7 1 menit'),
      );
      expect(getByTestId('kartu-rute-keterangan').props.children).toBe(
        'Jl. Merdeka 10 \u00b7 Bandung 40115',
      );
    });

    test('simpanan yang cuma satu titik ditulis belum bisa dihitung', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([TITIK], true, { distanceMeters: 0, durationSeconds: 0 }),
      );

      const { getByTestId } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(getByTestId('kartu-rute-judul').props.children).toBe('Rute belum bisa dihitung'),
      );
    });

    test('posisi GPS belum ada menampilkan Mencari posisi GPS', async () => {
      const { getByTestId } = renderMapScreen();

      await waitFor(() => expect(getByTestId('kartu-rute-judul')).toBeTruthy());
      expect(getByTestId('kartu-rute-judul').props.children).toBe('Mencari posisi GPS');
    });
  });

  describe('kamera', () => {
    test('fitBounds memakai semua titik dan tepi dari tinggi kartu', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.85, -6.19],
          [106.86, -6.17],
        ]),
      );

      const hasil = renderMapScreen();
      petaSiap();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(mockGetRoute).toHaveBeenCalled());
      ukurKartu(hasil);

      await waitFor(() => expect(mockCameraRef.fitBounds).toHaveBeenCalledTimes(1));
      expect(mockCameraRef.fitBounds).toHaveBeenCalledWith(
        [106.86, -6.17],
        [106.84, -6.21],
        TEPI_DIHARAPKAN,
        1000,
      );
    });

    test('fitBounds menunggu tinggi kartu diketahui', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );

      renderMapScreen();
      petaSiap();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(mockGetRoute).toHaveBeenCalled());
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));
      expect(mockCameraRef.fitBounds).not.toHaveBeenCalled();
    });

    test('fitBounds hanya sekali walau rute dihitung ulang', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );

      const hasil = renderMapScreen();
      petaSiap();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));
      ukurKartu(hasil);
      await waitFor(() => expect(mockCameraRef.fitBounds).toHaveBeenCalledTimes(1));

      act(() => {
        gps.emit(-6.175, metersEast(106.8, -6.175, 400));
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(2));
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));

      expect(mockCameraRef.fitBounds).toHaveBeenCalledTimes(1);
    });

    test('pusat cadangan Denpasar tanpa prop kamera yang ikut GPS', async () => {
      renderMapScreen();
      petaSiap();

      await waitFor(() => expect(cameraMock).toHaveBeenCalled());
      const props = cameraMock.mock.calls[0][0];
      expect(props.defaultSettings?.centerCoordinate).toEqual(DEFAULT_FALLBACK_CENTER);
      expect(props.centerCoordinate).toBeUndefined();
      expect(mockCameraRef.setCamera).not.toHaveBeenCalled();
      expect(mockCameraRef.fitBounds).not.toHaveBeenCalled();
    });

    test('kamera pindah ke GPS kalau order tanpa titik', async () => {
      mockFind.mockResolvedValue(barisOrder(ALAMAT));
      const gps = setupGps();

      renderMapScreen();
      await waitFor(() => expect(mockFind).toHaveBeenCalled());
      petaSiap();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(mockCameraRef.setCamera).toHaveBeenCalledTimes(1));
      expect(mockCameraRef.setCamera).toHaveBeenCalledWith({
        centerCoordinate: [106.8, -6.175],
        zoomLevel: 13,
        animationMode: 'moveTo',
      });
    });

    test('kamera pembuka ke posisi lalu seluruh rute', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );

      const hasil = renderMapScreen();
      await waitFor(() => expect(mockFind).toHaveBeenCalled());
      petaSiap();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() =>
        expect(mockCameraRef.setCamera).toHaveBeenCalledWith({
          centerCoordinate: [106.8, -6.175],
          zoomLevel: 15,
          animationMode: 'moveTo',
        }),
      );

      await waitFor(() => expect(mockGetRoute).toHaveBeenCalled());
      ukurKartu(hasil);
      await waitFor(() => expect(mockCameraRef.fitBounds).toHaveBeenCalledTimes(1));
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));

      expect(mockCameraRef.setCamera).toHaveBeenCalledTimes(1);
      expect(mockCameraRef.fitBounds).toHaveBeenCalledWith(
        [106.86, -6.17],
        [106.84, -6.21],
        TEPI_DIHARAPKAN,
        1000,
      );
    });

    test('kamera nunggu peta selesai memuat', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );

      const hasil = renderMapScreen();
      await waitFor(() => expect(mockFind).toHaveBeenCalled());
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(mockGetRoute).toHaveBeenCalled());
      ukurKartu(hasil);
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));

      expect(mockCameraRef.setCamera).not.toHaveBeenCalled();
      expect(mockCameraRef.fitBounds).not.toHaveBeenCalled();

      petaSiap();

      await waitFor(() => expect(mockCameraRef.fitBounds).toHaveBeenCalledTimes(1));
    });

    test('kamera posisi awal jalan setelah peta siap', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );

      renderMapScreen();
      await waitFor(() => expect(mockFind).toHaveBeenCalled());
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(mockGetRoute).toHaveBeenCalled());
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));
      expect(mockCameraRef.setCamera).not.toHaveBeenCalled();

      petaSiap();

      await waitFor(() => expect(mockCameraRef.setCamera).toHaveBeenCalledTimes(1));
      expect(mockCameraRef.setCamera).toHaveBeenCalledWith({
        centerCoordinate: [106.8, -6.175],
        zoomLevel: 15,
        animationMode: 'moveTo',
      });
    });

    test('prop centerCoordinate Camera tidak berubah setelah update GPS', async () => {
      const gps = setupGps();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(cameraMock).toHaveBeenCalled());

      const panggilanPertama = cameraMock.mock.calls[0][0];

      act(() => {
        gps.emit(-6.175, metersEast(106.8, -6.175, 400));
      });
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));

      const panggilanBerikutnya = cameraMock.mock.calls.slice(1);
      expect(panggilanBerikutnya.length).toBeGreaterThan(0);
      for (const panggilan of panggilanBerikutnya) {
        expect(panggilan[0].centerCoordinate).toBeUndefined();
      }
      expect(panggilanPertama.defaultSettings?.centerCoordinate).toEqual(DEFAULT_FALLBACK_CENTER);
    });
  });

  describe('mode ikuti dan tombol peta', () => {
    beforeEach(() => {
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );
    });

    test('penanda posisi belum dipasang sebelum ada posisi', async () => {
      renderMapScreen();

      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      expect(userLocationMock).not.toHaveBeenCalled();
    });

    test('kamera belum ikut posisi dan memakai mode gerak', async () => {
      renderMapScreen();

      await waitFor(() => expect(cameraMock).toHaveBeenCalled());
      expect(propsCamera().followUserLocation).toBe(false);
      expect(propsCamera().followUserMode).toBe('course');
      expect(propsCamera().followZoomLevel).toBe(16);
    });

    test('tombol Pusatkan menyalakan mode ikut lalu menghilang', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      await waitFor(() => expect(hasil.getByTestId('tombol-pusatkan')).toBeTruthy());

      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));

      await waitFor(() => expect(hasil.queryByTestId('tombol-pusatkan')).toBeNull());
      expect(propsCamera().followUserLocation).toBe(true);
      expect(propsCamera().followUserMode).toBe('course');
      expect(propsCamera().followZoomLevel).toBe(16);
    });

    test('menggeser peta mematikan mode ikut dan Pusatkan muncul lagi', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(hasil.queryByTestId('tombol-pusatkan')).toBeNull());

      geserPeta(true);

      await waitFor(() => expect(hasil.getByTestId('tombol-pusatkan')).toBeTruthy());
      expect(propsCamera().followUserLocation).toBe(false);
    });

    test('peristiwa mode ikut berhenti mematikan mode ikut', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(hasil.queryByTestId('tombol-pusatkan')).toBeNull());

      berhentiIkuti();

      await waitFor(() => expect(hasil.getByTestId('tombol-pusatkan')).toBeTruthy());
      expect(propsCamera().followUserLocation).toBe(false);
    });

    test('pergeseran 49 meter tidak menyalakan mode ikut', async () => {
      const gps = setupGps();
      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(cameraMock).toHaveBeenCalled());

      act(() => {
        gps.emit(metersNorth(-6.175, 49), 106.8);
      });
      await tunggu(30);

      expect(propsCamera().followUserLocation).toBe(false);
    });

    test('pergeseran 51 meter menyalakan mode ikut', async () => {
      const gps = setupGps();
      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(cameraMock).toHaveBeenCalled());

      act(() => {
        gps.emit(metersNorth(-6.175, 51), 106.8);
      });

      await waitFor(() => expect(propsCamera().followUserLocation).toBe(true));
    });

    test('mode ikut otomatis hanya menyala sekali', async () => {
      const gps = setupGps();
      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(cameraMock).toHaveBeenCalled());

      act(() => {
        gps.emit(metersNorth(-6.175, 51), 106.8);
      });
      await waitFor(() => expect(propsCamera().followUserLocation).toBe(true));

      geserPeta(true);
      await waitFor(() => expect(propsCamera().followUserLocation).toBe(false));

      act(() => {
        gps.emit(metersNorth(-6.175, 120), 106.8);
      });
      await tunggu(30);

      expect(propsCamera().followUserLocation).toBe(false);
    });

    test('pergeseran besar setelah driver menggeser tidak menyalakan mode ikut', async () => {
      const gps = setupGps();
      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(cameraMock).toHaveBeenCalled());

      geserPeta(true);
      act(() => {
        gps.emit(metersNorth(-6.175, 60), 106.8);
      });
      await tunggu(30);

      expect(propsCamera().followUserLocation).toBe(false);
    });

    test('rute yang gagal menyalakan mode ikut', async () => {
      const gps = setupGps();
      mockGetRoute.mockRejectedValue(new Error('rute gagal'));
      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(propsCamera().followUserLocation).toBe(true));
    });

    test('tombol Lihat seluruh rute menampilkan seluruh rute', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      await waitFor(() => expect(hasil.getByTestId('tombol-seluruh-rute')).toBeTruthy());
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(propsCamera().followUserLocation).toBe(true));

      mockCameraRef.setCamera.mockClear();
      fireEvent.press(hasil.getByTestId('tombol-seluruh-rute'));

      await waitFor(() => expect(mockCameraRef.setCamera).toHaveBeenCalled());
      expect(propsCamera().followUserLocation).toBe(false);
      expect(mockCameraRef.setCamera).toHaveBeenCalledWith({
        bounds: { ne: [106.86, -6.17], sw: [106.84, -6.21] },
        padding: {
          paddingTop: TEPI_DIHARAPKAN[0],
          paddingRight: TEPI_DIHARAPKAN[1],
          paddingBottom: TEPI_DIHARAPKAN[2],
          paddingLeft: TEPI_DIHARAPKAN[3],
        },
        heading: 0,
        animationDuration: 600,
      });
    });

    test('kompas tersembunyi saat tidak ikut dan peta menghadap utara', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      await waitFor(() => expect(hasil.getByTestId('tombol-seluruh-rute')).toBeTruthy());

      expect(hasil.queryByTestId('tombol-kompas')).toBeNull();
    });

    test('kompas muncul saat peta tidak menghadap utara', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);

      ubahArahPeta(30);

      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());
      expect(hasil.getByLabelText('Putar peta, utara di atas')).toBeTruthy();
    });

    test('kompas saat ikut memutar peta ke utara', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());
      expect(hasil.getByLabelText('Putar peta, utara di atas')).toBeTruthy();

      mockCameraRef.setCamera.mockClear();
      fireEvent.press(hasil.getByTestId('tombol-kompas'));

      await waitFor(() => expect(mockCameraRef.setCamera).toHaveBeenCalled());
      expect(mockCameraRef.setCamera).toHaveBeenCalledWith({
        centerCoordinate: [106.8, -6.175],
        zoomLevel: 16,
        heading: 0,
        animationDuration: 300,
      });
    });

    test('kompas menyalakan mode ikut lagi sesudah 350 milidetik', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());
      fireEvent.press(hasil.getByTestId('tombol-kompas'));

      await act(async () => {
        await tunggu(400);
      });

      expect(propsCamera().followUserLocation).toBe(true);
      expect(propsCamera().followUserMode).toBe('normal');
      expect(hasil.getByLabelText('Putar peta ikut arah jalan')).toBeTruthy();
    });

    test('kompas yang digeser driver tidak menyalakan mode ikut lagi', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());
      fireEvent.press(hasil.getByTestId('tombol-kompas'));

      geserPeta(true);

      await act(async () => {
        await tunggu(400);
      });

      expect(propsCamera().followUserLocation).toBe(false);
    });

    test('tombol tidak berkedip waktu peta diputar ke utara', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());
      fireEvent.press(hasil.getByTestId('tombol-kompas'));

      await act(async () => {
        await tunggu(100);
      });
      ubahArahPeta(0);

      expect(hasil.queryByTestId('tombol-pusatkan')).toBeNull();
      expect(hasil.getByTestId('tombol-kompas')).toBeTruthy();
      expect(hasil.getByLabelText('Putar peta ikut arah jalan')).toBeTruthy();

      await act(async () => {
        await tunggu(400);
      });
      expect(propsCamera().followUserLocation).toBe(true);
      expect(propsCamera().followUserMode).toBe('normal');
    });

    test('geser waktu memutar ke utara memunculkan Pusatkan', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());
      fireEvent.press(hasil.getByTestId('tombol-kompas'));

      expect(hasil.queryByTestId('tombol-pusatkan')).toBeNull();

      geserPeta(true);

      await waitFor(() => expect(hasil.getByTestId('tombol-pusatkan')).toBeTruthy());
    });

    test('kompas saat ikut dan mode utara kembali ke mode gerak', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      fireEvent.press(hasil.getByTestId('tombol-pusatkan'));
      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());
      fireEvent.press(hasil.getByTestId('tombol-kompas'));
      await act(async () => {
        await tunggu(400);
      });
      await waitFor(() =>
        expect(hasil.getByLabelText('Putar peta ikut arah jalan')).toBeTruthy(),
      );

      fireEvent.press(hasil.getByTestId('tombol-kompas'));

      await waitFor(() =>
        expect(hasil.getByLabelText('Putar peta, utara di atas')).toBeTruthy(),
      );
      expect(propsCamera().followUserMode).toBe('course');
    });

    test('kompas saat tidak ikut memutar peta ke utara langsung', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      ubahArahPeta(30);
      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());

      mockCameraRef.setCamera.mockClear();
      fireEvent.press(hasil.getByTestId('tombol-kompas'));

      await waitFor(() => expect(mockCameraRef.setCamera).toHaveBeenCalled());
      expect(mockCameraRef.setCamera).toHaveBeenCalledWith({
        heading: 0,
        animationDuration: 300,
      });
    });

    test('letak tiga tombol peta dihitung dari tinggi kartu', async () => {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);
      ubahArahPeta(30);
      await waitFor(() => expect(hasil.getByTestId('tombol-kompas')).toBeTruthy());

      const ukuran = { tinggiKartu: TINGGI_KARTU, jarakKartu: JARAK_KARTU };
      const gayaPusatkan = StyleSheet.flatten(
        hasil.getByTestId('pembungkus-tombol-pusatkan').props.style,
      );
      const gayaSeluruh = StyleSheet.flatten(
        hasil.getByTestId('pembungkus-tombol-seluruh-rute').props.style,
      );
      const gayaKompas = StyleSheet.flatten(
        hasil.getByTestId('pembungkus-tombol-kompas').props.style,
      );

      expect(gayaPusatkan?.right).toBe(space[3]);
      expect(gayaPusatkan?.bottom).toBe(tombolKe(0, ukuran));
      expect(gayaSeluruh?.bottom).toBe(tombolKe(1, ukuran));
      expect(gayaKompas?.bottom).toBe(tombolKe(2, ukuran));
    });
  });

  describe('pembacaan order dan permintaan rute', () => {
    test('baca order dan titik dari baris orders', async () => {
      renderMapScreen();

      await waitFor(() => expect(mockFind).toHaveBeenCalledWith('order-123'));
    });

    test('tanpa titik di peta rute tidak dihitung', async () => {
      mockFind.mockResolvedValue(barisOrder(ALAMAT));
      const gps = setupGps();

      renderMapScreen();
      await waitFor(() => expect(mockFind).toHaveBeenCalled());
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 50));

      expect(mockGetRoute).not.toHaveBeenCalled();
    });

    test('getRoute dipanggil dengan asal dan tujuan yang benar', async () => {
      const gps = setupGps();
      const tertangkap: RouteRequest[] = [];
      mockGetRoute.mockImplementation(async (req) => {
        tertangkap.push(req);
        return createMockRouteResult([
          [106.827, -6.175],
          [106.85, -6.2],
        ]);
      });

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.827);
      });

      await waitFor(() => expect(mockGetRoute).toHaveBeenCalled());
      expect(tertangkap.length).toBe(1);
      expect(tertangkap[0].origin.lng).toBeCloseTo(106.827);
      expect(tertangkap[0].origin.lat).toBeCloseTo(-6.175);
      expect(tertangkap[0].destination.lng).toBeCloseTo(106.85);
      expect(tertangkap[0].destination.lat).toBeCloseTo(-6.2);
    });
  });

  describe('throttling rute berdasarkan jarak GPS', () => {
    test('GPS update berjarak < 300 m tidak memicu getRoute kedua', async () => {
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.827, -6.175],
          [106.85, -6.2],
        ]),
      );
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));

      act(() => {
        gps.emit(metersNorth(-6.175, 50), 106.8);
      });
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));
      expect(mockGetRoute).toHaveBeenCalledTimes(1);

      act(() => {
        gps.emit(-6.175, metersEast(106.8, -6.175, 100));
      });
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));
      expect(mockGetRoute).toHaveBeenCalledTimes(1);

      const asalAwal = { lng: 106.8, lat: -6.175 };
      const asalAkhir = { lng: metersEast(106.8, -6.175, 100), lat: -6.175 };
      expect(haversineDistance(asalAwal, asalAkhir)).toBeLessThan(ROUTE_RECALC_DISTANCE_METERS);
    });

    test('GPS update > 300 m memicu getRoute kedua', async () => {
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.827, -6.175],
          [106.85, -6.2],
        ]),
      );
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));

      act(() => {
        gps.emit(-6.175, metersEast(106.8, -6.175, 400));
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(2));

      const asalAwal = { lng: 106.8, lat: -6.175 };
      const asalAkhir = { lng: metersEast(106.8, -6.175, 400), lat: -6.175 };
      expect(haversineDistance(asalAwal, asalAkhir)).toBeGreaterThan(ROUTE_RECALC_DISTANCE_METERS);
    });
  });

  describe('pemulihan online', () => {
    test('online pulih memicu satu getRoute tambahan walau GPS < 300 m', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      const jaringan = setupNetwork();
      mockGetRoute.mockResolvedValue(
        createMockRouteResult(
          [
            [106.827, -6.175],
            [106.85, -6.2],
          ],
          true,
        ),
      );
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));

      act(() => {
        jaringan.emit('online');
      });

      act(() => {
        gps.emit(metersNorth(-6.175, 100), 106.8);
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(2));

      act(() => {
        gps.emit(metersNorth(-6.175, 150), 106.8);
      });
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
    });
  });

  describe('rute yang gagal dicoba lagi', () => {
    const DETIK = 1_000;
    const GARIS: Array<[number, number]> = [
      [106.827, -6.175],
      [106.85, -6.2],
    ];

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    /** Majukan waktu, lalu biarkan janji yang selesai diproses layar. */
    async function majukan(ms: number): Promise<void> {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(ms);
      });
    }

    /** Buka layar, lalu kirim satu posisi GPS saja. */
    async function bukaDenganSatuPosisi(): Promise<{
      hasil: HasilRender;
      gps: ReturnType<typeof setupGps>;
    }> {
      const gps = setupGps();
      const hasil = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await majukan(0);
      return { hasil, gps };
    }

    test('rute yang gagal diminta lagi sesudah 30 detik walau driver diam', async () => {
      mockGetRoute.mockRejectedValueOnce(new Error('timeout'));
      mockGetRoute.mockResolvedValue(
        createMockRouteResult(GARIS, false, { distanceMeters: 4200, durationSeconds: 720 }),
      );
      const { hasil } = await bukaDenganSatuPosisi();
      expect(hasil.getByTestId('kartu-rute-judul').props.children).toBe(
        'Rute belum bisa dihitung',
      );

      await majukan(29 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(1);

      await majukan(DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
      expect(mockGetRoute.mock.calls[1][0].origin).toEqual({ lng: 106.8, lat: -6.175 });
      expect(String(hasil.getByTestId('kartu-rute-judul').props.children)).toContain('4,2 km');
    });

    test('posisi GPS yang datang tiap detik tidak mengubah jadwal coba lagi', async () => {
      mockGetRoute.mockRejectedValue(new Error('timeout'));
      const { gps } = await bukaDenganSatuPosisi();

      for (let detik = 1; detik <= 29; detik += 1) {
        await majukan(DETIK);
        act(() => {
          gps.emit(metersNorth(-6.175, detik), 106.8);
        });
      }
      expect(mockGetRoute).toHaveBeenCalledTimes(1);

      await majukan(DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
      expect(mockGetRoute.mock.calls[1][0].origin.lat).toBe(metersNorth(-6.175, 29));
    });

    test('jeda coba lagi makin panjang, paling lama lima menit', async () => {
      mockGetRoute.mockRejectedValue(new Error('timeout'));
      await bukaDenganSatuPosisi();

      let panggilan = 1;
      for (const jeda of [30, 60, 120, 240, 300, 300]) {
        await majukan((jeda - 1) * DETIK);
        expect(mockGetRoute).toHaveBeenCalledTimes(panggilan);
        await majukan(DETIK);
        panggilan += 1;
        expect(mockGetRoute).toHaveBeenCalledTimes(panggilan);
      }
    });

    test('rute dari simpanan waktu online diminta lagi tanpa menghapus garisnya', async () => {
      mockGetRoute.mockResolvedValueOnce(createMockRouteResult(GARIS, true));
      mockGetRoute.mockImplementation(() => new Promise(() => {}));
      const { hasil } = await bukaDenganSatuPosisi();
      expect(hasil.getByTestId('kartu-rute-judul').props.children).toBe('Rute tersimpan');

      await majukan(30 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
      expect(hasil.getByTestId('kartu-rute-judul').props.children).toBe('Rute tersimpan');
    });

    test('jeda tetap makin panjang waktu yang didapat simpanan terus', async () => {
      mockGetRoute.mockResolvedValue(createMockRouteResult(GARIS, true));
      await bukaDenganSatuPosisi();

      await majukan(30 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
      await majukan(59 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
      await majukan(DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(3);
    });

    test('waktu offline tidak dicoba lagi, baru dicoba sesudah online', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      const jaringan = setupNetwork();
      mockGetRoute.mockRejectedValue(new Error('tidak ada koneksi'));
      await bukaDenganSatuPosisi();

      await majukan(600 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(1);

      act(() => {
        jaringan.emit('online');
      });
      await majukan(30 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
    });

    test('rute yang berhasil tidak diminta lagi', async () => {
      mockGetRoute.mockResolvedValue(createMockRouteResult(GARIS));
      await bukaDenganSatuPosisi();

      await majukan(600 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(1);
    });

    test('selama rute masih dihitung tidak ada permintaan tambahan', async () => {
      mockGetRoute.mockRejectedValueOnce(new Error('timeout'));
      mockGetRoute.mockImplementation(() => new Promise(() => {}));
      await bukaDenganSatuPosisi();

      await majukan(30 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
      await majukan(600 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
    });

    test('simpanan yang sedang dihitung ulang tidak diminta dobel', async () => {
      mockGetRoute.mockResolvedValueOnce(createMockRouteResult(GARIS, true));
      mockGetRoute.mockImplementation(() => new Promise(() => {}));
      const { gps } = await bukaDenganSatuPosisi();

      act(() => {
        gps.emit(metersNorth(-6.175, 400), 106.8);
      });
      await majukan(600 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(2);
    });

    test('sesudah berhasil, jeda coba lagi kembali ke 30 detik', async () => {
      mockGetRoute.mockRejectedValueOnce(new Error('timeout'));
      mockGetRoute.mockRejectedValueOnce(new Error('timeout'));
      mockGetRoute.mockResolvedValueOnce(createMockRouteResult(GARIS));
      mockGetRoute.mockRejectedValue(new Error('timeout'));
      const { gps } = await bukaDenganSatuPosisi();
      await majukan(30 * DETIK);
      await majukan(60 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(3);

      act(() => {
        gps.emit(metersNorth(-6.175, 400), 106.8);
      });
      await majukan(0);
      expect(mockGetRoute).toHaveBeenCalledTimes(4);

      await majukan(30 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(5);
    });

    test('layar yang ditutup tidak meminta rute lagi', async () => {
      mockGetRoute.mockRejectedValue(new Error('timeout'));
      const { hasil } = await bukaDenganSatuPosisi();

      hasil.unmount();
      await majukan(600 * DETIK);
      expect(mockGetRoute).toHaveBeenCalledTimes(1);
    });
  });

  describe('permintaan rute saat posisi GPS berubah', () => {
    test('GPS bergeser sedikit saat getRoute tertahan: permintaan tidak digandakan', async () => {
      const tertahan: Array<(value: RouteResult) => void> = [];
      mockGetRoute.mockImplementation(
        () =>
          new Promise<RouteResult>((resolve) => {
            tertahan.push(resolve);
          }),
      );
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));

      act(() => {
        gps.emit(metersNorth(-6.175, 10), 106.8);
      });
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));

      expect(mockGetRoute).toHaveBeenCalledTimes(1);
      expect(tertahan.length).toBe(1);

      await act(async () => {
        tertahan[0](
          createMockRouteResult(
            [
              [106.827, -6.175],
              [106.85, -6.2],
            ],
            false,
            { distanceMeters: 4200, durationSeconds: 720 },
          ),
        );
        await Promise.resolve();
      });
    });

    test('GPS bergeser sedikit lalu getRoute gagal: kartu menampilkan judul gagal', async () => {
      const tertahan: Array<(err: Error) => void> = [];
      mockGetRoute.mockImplementation(
        () =>
          new Promise<RouteResult>((_resolve, reject) => {
            tertahan.push(reject);
          }),
      );
      const gps = setupGps();

      const { getByTestId, queryByText } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));

      await act(async () => {
        tertahan[0](new Error('Timeout GraphHopper: 10 detik.'));
        await new Promise<void>((resolve) => {
          globalThis.setTimeout(() => resolve(), 30);
        });
      });

      await waitFor(() =>
        expect(getByTestId('kartu-rute-judul').props.children).toBe(
          'Rute belum bisa dihitung',
        ),
      );
      expect(queryByText(/Timeout GraphHopper/)).toBeNull();
    });

    test('penjaga urutan: permintaan kedua selesai duluan, kartu pakai hasil kedua', async () => {
      const tertahan: Array<(value: RouteResult) => void> = [];
      mockGetRoute.mockImplementation(
        () =>
          new Promise<RouteResult>((resolve) => {
            tertahan.push(resolve);
          }),
      );
      const gps = setupGps();

      const { getByTestId } = renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(1));

      act(() => {
        gps.emit(-6.175, metersEast(106.8, -6.175, 400));
      });
      await waitFor(() => expect(mockGetRoute).toHaveBeenCalledTimes(2));

      await act(async () => {
        tertahan[1](
          createMockRouteResult(
            [
              [106.86, -6.18],
              [106.85, -6.2],
            ],
            false,
            { distanceMeters: 1000, durationSeconds: 300 },
          ),
        );
        await Promise.resolve();
      });

      await act(async () => {
        tertahan[0](
          createMockRouteResult(
            [
              [106.827, -6.175],
              [106.85, -6.2],
            ],
            true,
            { distanceMeters: 4200, durationSeconds: 720 },
          ),
        );
        await Promise.resolve();
      });
      await new Promise((resolve) => globalThis.setTimeout(() => resolve(undefined), 30));

      expect(getByTestId('kartu-rute-judul').props.children).toBe('1,0 km \u00b7 5 menit');
    });
  });

  describe('id sumber ubin saat koneksi pulih', () => {
    beforeEach(() => {
      mockFind.mockResolvedValue(barisOrder({ ...ALAMAT, coordinates: TITIK }));
    });

    test('offline lalu online mengganti id sumber ubin', async () => {
      const jaringan = setupNetwork();
      renderMapScreen();
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      const sebelum = lastTileSourceId();

      act(() => {
        jaringan.emit('offline');
      });
      act(() => {
        jaringan.emit('online');
      });

      await waitFor(() => expect(lastTileSourceId()).not.toBe(sebelum));
    });

    test('offline lalu unknown lalu online mengganti id sumber ubin', async () => {
      const jaringan = setupNetwork();
      renderMapScreen();
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      const sebelum = lastTileSourceId();

      act(() => {
        jaringan.emit('offline');
      });
      act(() => {
        jaringan.emit('unknown');
      });
      act(() => {
        jaringan.emit('online');
      });

      await waitFor(() => expect(lastTileSourceId()).not.toBe(sebelum));
    });

    test('dua siklus offline online mengganti id sumber ubin lagi', async () => {
      const jaringan = setupNetwork();
      renderMapScreen();
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      const awal = lastTileSourceId();

      act(() => {
        jaringan.emit('offline');
      });
      act(() => {
        jaringan.emit('online');
      });
      await waitFor(() => expect(lastTileSourceId()).not.toBe(awal));
      const setelahPertama = lastTileSourceId();

      act(() => {
        jaringan.emit('offline');
      });
      act(() => {
        jaringan.emit('online');
      });
      await waitFor(() => expect(lastTileSourceId()).not.toBe(setelahPertama));
      expect(lastTileSourceId()).not.toBe(awal);
    });

    test('layar dipasang saat offline lalu online mengganti id sumber ubin', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');
      const jaringan = setupNetwork();
      renderMapScreen();
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      const sebelum = lastTileSourceId();

      act(() => {
        jaringan.emit('online');
      });

      await waitFor(() => expect(lastTileSourceId()).not.toBe(sebelum));
    });

    test('unknown lalu online tanpa offline tidak mengganti id sumber ubin', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('unknown');
      const jaringan = setupNetwork();
      renderMapScreen();
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      const sebelum = lastTileSourceId();

      act(() => {
        jaringan.emit('unknown');
      });
      act(() => {
        jaringan.emit('online');
      });

      expect(mapViewMock).toHaveBeenCalled();
      expect(lastTileSourceId()).toBe(sebelum);
    });

    test('online lalu offline tidak mengganti id sumber ubin', async () => {
      const jaringan = setupNetwork();
      renderMapScreen();
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      const sebelum = lastTileSourceId();

      act(() => {
        jaringan.emit('online');
      });
      act(() => {
        jaringan.emit('offline');
      });

      expect(mapViewMock).toHaveBeenCalled();
      expect(lastTileSourceId()).toBe(sebelum);
    });
  });

  describe('atribusi dan tombol unduh', () => {
    test('atribusi tampil setelah tinggi kartu diketahui', async () => {
      const hasil = renderMapScreen();

      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);

      await waitFor(() =>
        expect(
          hasil.getByText('\u00a9 OpenMapTiles \u00a9 OpenStreetMap contributors'),
        ).toBeTruthy(),
      );
    });

    test('atribusi tetap tampil tanpa wilayah tersimpan', async () => {
      jest.mocked(offlineStorage.listPacks).mockResolvedValue([]);

      const hasil = renderMapScreen();

      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);

      await waitFor(() =>
        expect(
          hasil.getByText('\u00a9 OpenMapTiles \u00a9 OpenStreetMap contributors'),
        ).toBeTruthy(),
      );
    });

    test('ketuk atribusi membuka halaman hak cipta OpenStreetMap', async () => {
      const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      try {
        const hasil = renderMapScreen();
        await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
        ukurKartu(hasil);

        await waitFor(() =>
          expect(
            hasil.getByText('\u00a9 OpenMapTiles \u00a9 OpenStreetMap contributors'),
          ).toBeTruthy(),
        );
        expect(
          hasil.getByLabelText('Buka halaman hak cipta OpenStreetMap'),
        ).toBeTruthy();
        fireEvent.press(
          hasil.getByText('\u00a9 OpenMapTiles \u00a9 OpenStreetMap contributors'),
        );
        expect(spy).toHaveBeenCalledWith('https://www.openstreetmap.org/copyright');
      } finally {
        spy.mockRestore();
      }
    });

    test('tombol unduh tanpa bingkai dan tanpa sudut membulat', () => {
      const { getByLabelText } = renderMapScreen();

      const gaya = StyleSheet.flatten(getByLabelText('Peta offline').props.style);
      expect(gaya?.width).toBe(size.touch);
      expect(gaya?.height).toBe(size.touch);
      expect(gaya?.borderWidth).toBeUndefined();
      expect(gaya?.borderRadius).toBeUndefined();
    });

    test('tombol unduh membuka layar peta offline', async () => {
      const { getByLabelText } = renderMapScreen();

      fireEvent.press(getByLabelText('Peta offline'));
      expect(mockNavigate).toHaveBeenCalledWith('MapSettings');
    });
  });

  describe('layar yang tetap menyala selama rute terbuka', () => {
    test('layar yang dibuka menahan layar supaya tidak mati sendiri', async () => {
      renderMapScreen();

      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      expect(activateKeepAwake).toHaveBeenCalledTimes(1);
      expect(deactivateKeepAwake).not.toHaveBeenCalled();
    });

    test('perubahan posisi GPS tidak memanggil activateKeepAwake lagi', async () => {
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });
      await waitFor(() => expect(cameraMock).toHaveBeenCalled());

      expect(activateKeepAwake).toHaveBeenCalledTimes(1);
    });

    test('perubahan jaringan tidak memanggil activateKeepAwake lagi', async () => {
      const jaringan = setupNetwork();

      renderMapScreen();
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      act(() => {
        jaringan.emit('offline');
      });

      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());
      expect(activateKeepAwake).toHaveBeenCalledTimes(1);
    });

    test('menutup layar melepas penahan layar', async () => {
      const hasil = renderMapScreen();
      await waitFor(() => expect(mapViewMock).toHaveBeenCalled());

      hasil.unmount();

      expect(deactivateKeepAwake).toHaveBeenCalledTimes(1);
    });
  });

  describe('gerak pembuka, denyut halo, dan tombol navigasi', () => {
    beforeEach(() => {
      mockGetRoute.mockResolvedValue(
        createMockRouteResult([
          [106.84, -6.21],
          [106.86, -6.17],
        ]),
      );
    });

    test('kurangi gerakan membuat kamera langsung ke keadaan akhir', async () => {
      const spy = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
      try {
        const gps = setupGps();

        const hasil = renderMapScreen();
        await waitFor(() => expect(mockFind).toHaveBeenCalled());
        petaSiap();
        act(() => {
          gps.emit(-6.175, 106.8);
        });

        await waitFor(() => expect(mockGetRoute).toHaveBeenCalled());
        ukurKartu(hasil);
        await waitFor(() => expect(mockCameraRef.fitBounds).toHaveBeenCalledTimes(1));

        expect(mockCameraRef.fitBounds).toHaveBeenCalledWith(
          [106.86, -6.17],
          [106.84, -6.21],
          TEPI_DIHARAPKAN,
          0,
        );
      } finally {
        spy.mockRestore();
      }
    });

    test('kartu rute masuk dari bawah sendiri', async () => {
      const hasil = renderMapScreen();

      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
      ukurKartu(hasil);

      const pembungkus = hasil.getByTestId('pembungkus-kartu');
      expect(pembungkus.props.entering).toBeUndefined();
      const gaya: unknown = pembungkus.props.style;
      const gayaTerakhir = Array.isArray(gaya) ? gaya[gaya.length - 1] : gaya;
      expect(gayaTerakhir).toMatchObject({
        opacity: 1,
        transform: [{ translateY: 0 }],
      });
    });

    test('kartu rute tidak bergerak waktu kurangi gerakan', async () => {
      const spy = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
      try {
        const hasil = renderMapScreen();

        await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());
        ukurKartu(hasil);

        const pembungkus = hasil.getByTestId('pembungkus-kartu');
        expect(pembungkus.props.entering).toBeUndefined();
        const gaya: unknown = pembungkus.props.style;
        const gayaTerakhir = Array.isArray(gaya) ? gaya[gaya.length - 1] : gaya;
        expect(gayaTerakhir).toMatchObject({
          opacity: 1,
          transform: [{ translateY: 0 }],
        });
      } finally {
        spy.mockRestore();
      }
    });

    test('halo berdenyut waktu posisi pertama', async () => {
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(jariJariTerakhir('posisi-halo')).toBe(30));
      expect(gayaLingkaran('posisi-halo')?.circleRadiusTransition).toEqual({
        duration: 400,
        delay: 0,
      });
    });

    test('halo kembali ke ukuran biasa sesudah 400 milidetik', async () => {
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(jariJariTerakhir('posisi-halo')).toBe(30));
      await act(async () => {
        await tunggu(450);
      });

      expect(riwayatJariJari('posisi-halo')).toContain(30);
      expect(jariJariTerakhir('posisi-halo')).toBe(18);
    });

    test('halo tidak berdenyut untuk posisi berikutnya dalam 15 detik', async () => {
      const gps = setupGps();

      renderMapScreen();
      act(() => {
        gps.emit(-6.175, 106.8);
      });

      await waitFor(() => expect(jariJariTerakhir('posisi-halo')).toBe(30));
      await act(async () => {
        await tunggu(450);
      });
      const denyutSebelum = riwayatJariJari('posisi-halo').filter((nilai) => nilai === 30).length;

      act(() => {
        gps.emit(-6.176, 106.8);
      });
      await act(async () => {
        await tunggu(450);
      });

      const denyutSesudah = riwayatJariJari('posisi-halo').filter((nilai) => nilai === 30).length;
      expect(denyutSesudah).toBe(denyutSebelum);
      expect(jariJariTerakhir('posisi-halo')).toBe(18);
    });

    test('halo berdenyut lagi sesudah jeda 15 detik', async () => {
      const jam = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
      try {
        const gps = setupGps();

        renderMapScreen();
        act(() => {
          gps.emit(-6.175, 106.8);
        });

        await waitFor(() => expect(jariJariTerakhir('posisi-halo')).toBe(30));
        await act(async () => {
          await tunggu(450);
        });
        expect(jariJariTerakhir('posisi-halo')).toBe(18);

        jam.mockReturnValue(1_000_000 + 15_000);
        act(() => {
          gps.emit(-6.176, 106.8);
        });

        await waitFor(() => expect(jariJariTerakhir('posisi-halo')).toBe(30));
      } finally {
        jam.mockRestore();
      }
    });

    test('halo tidak berdenyut waktu kurangi gerakan', async () => {
      const spy = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
      try {
        const gps = setupGps();

        renderMapScreen();
        act(() => {
          gps.emit(-6.175, 106.8);
        });
        await act(async () => {
          await tunggu(450);
        });

        expect(riwayatJariJari('posisi-halo')).not.toContain(30);
        expect(jariJariTerakhir('posisi-halo')).toBe(18);
      } finally {
        spy.mockRestore();
      }
    });

    test('tombol Navigasi tampil saat jaringan online', async () => {
      const hasil = renderMapScreen();

      await waitFor(() => expect(hasil.getByTestId('kartu-rute-aksi')).toBeTruthy());

      expect(hasil.getByLabelText('Navigasi dengan Google Maps')).toBeTruthy();
      expect(hasil.getByText('Navigasi')).toBeTruthy();
      const ikon = within(hasil.getByTestId('kartu-rute-aksi')).UNSAFE_getAllByType(Path);
      expect(ikon.some((el) => el.props.d === iconPaths.navigation.d)).toBe(true);
    });

    test('tombol Navigasi hilang saat jaringan offline', async () => {
      jest.mocked(networkMonitor.getStatus).mockReturnValue('offline');

      const hasil = renderMapScreen();

      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());

      expect(hasil.queryByTestId('kartu-rute-aksi')).toBeNull();
    });

    test('tombol Navigasi hilang saat order tanpa titik', async () => {
      mockFind.mockResolvedValue(barisOrder(ALAMAT));

      const hasil = renderMapScreen();

      await waitFor(() => expect(hasil.getByTestId('kartu-rute')).toBeTruthy());

      expect(hasil.queryByTestId('kartu-rute-aksi')).toBeNull();
    });

    test('ketuk Navigasi membuka halaman navigasi di peta luar', async () => {
      const spy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      try {
        const hasil = renderMapScreen();

        await waitFor(() => expect(hasil.getByTestId('kartu-rute-aksi')).toBeTruthy());
        fireEvent.press(hasil.getByTestId('kartu-rute-aksi'));

        const alamat =
          'https://www.google.com/maps/dir/?api=1&destination=-6.2%2C106.85' +
          '&travelmode=two-wheeler&dir_action=navigate';
        expect(spy).toHaveBeenCalledWith(alamat);
      } finally {
        spy.mockRestore();
      }
    });
  });
});

describe('konversi koordinat', () => {
  test('GPS {lat, lng} jadi LngLat {lng, lat}', () => {
    const gps = { coords: { latitude: -6.175, longitude: 106.827 } };
    const lngLat = { lng: gps.coords.longitude, lat: gps.coords.latitude };

    expect(lngLat.lng).toBeCloseTo(106.827);
    expect(lngLat.lat).toBeCloseTo(-6.175);
  });

  test('koordinat order [lng, lat] jadi LngLat {lng, lat}', () => {
    const koordinat: [number, number] = [106.85, -6.2];
    const [lng, lat] = koordinat;
    const lngLat = { lng, lat };

    expect(lngLat.lng).toBeCloseTo(106.85);
    expect(lngLat.lat).toBeCloseTo(-6.2);
  });
});
