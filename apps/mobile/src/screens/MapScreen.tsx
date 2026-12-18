/**
 * MapScreen, layar rute untuk driver.
 *
 * Layar ini menampilkan peta, garis rute, posisi driver, dan pin tujuan.
 * Isinya berupa kartu rute yang isinya berubah menurut keadaan: rute
 * hidup, rute dari simpanan, rute yang gagal dihitung, atau posisi yang
 * belum ketemu.
 *
 * Peta selalu dipasang, walau wilayah offline belum diunduh, jadi driver
 * tetap tahu posisi diri dan tujuannya.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import MapLibreGL from '@maplibre/maplibre-react-native';
import { withDatabase } from '@nozbe/watermelondb/react';
import type { Database } from '@nozbe/watermelondb';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBar } from '../components/AppBar';
import { Banner } from '../components/Banner';
import { ScreenFrame } from '../components/ScreenFrame';
import { formatOrderNumber } from '../formatOrderNumber';
import { OrderModel } from '../db/models/OrderModel';
import { buildTileStyle } from '../map/assets/style';
import { KartuRute } from '../map/KartuRute';
import { kotakRute, tepiRute } from '../map/kameraRute';
import { locationService } from '../map/location';
import { networkMonitor, type NetworkStatus } from '../map/networkMonitor';
import { offlineStorage } from '../map/offlineStorage';
import { JANGKAR_PIN, PinTujuan } from '../map/PinTujuan';
import { RouteService } from '../map/routeService';
import { haversineDistance } from '../map/routeSnapshot';
import { GraphHopperRoutingProvider } from '../map/routing';
import { barisAlamat, baruDari, judulAngka } from '../map/teksRute';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { elevation, radius, size, space, type } from '../theme/tokens';
import { readAlamat, readTitik } from './orderRowRead';
import type { AlamatBaris } from './orderRowRead';

/** Jarak minimum GPS bergeser (meter) supaya getRoute dipanggil ulang. */
export const ROUTE_RECALC_DISTANCE_METERS = 300;

/** Teks atribusi peta, dibuka waktu diketuk. */
const ATRIBUSI = '\u00a9 OpenMapTiles \u00a9 OpenStreetMap contributors';

/** Tautan halaman hak cipta peta. */
const TAUTAN_HAK_CIPTA = 'https://www.openstreetmap.org/copyright';

/** Titik asal dan tujuan rute. */
interface LngLat {
  lng: number;
  lat: number;
}

/**
 * Navigasi yang dipakai layar rute.
 *
 * Hanya sebagian yang dipakai layar ini, jadi tipenya sempit supaya layar
 * tidak memakai navigasi layar lain.
 */
export interface NavigasiRute {
  /** Kembali ke layar sebelumnya. */
  goBack: () => void;
  /** Buka layar peta offline. */
  navigate: (nama: 'MapSettings') => void;
  /** Dengarkan kejadian layar, dipakai saat layar kembali fokus. */
  addListener: (acara: 'focus', pendengar: () => void) => () => void;
}

/** Parameter rute layar ini, yaitu order yang sedang diantar. */
export interface RuteParams {
  params: { orderId: string };
}

interface Props {
  database: Database;
  navigation: NavigasiRute;
  route: RuteParams;
}

/** Isi kartu rute, judul dan keterangan. */
interface IsiKartu {
  judul: string;
  keterangan?: string;
}

function MapScreenBase({
  database,
  navigation,
  route,
}: Props): React.JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { orderId } = route.params;

  // Ref kamera, dipakai buat gerakkan kamera setelah peta terpasang.
  const cameraRef = useRef<MapLibreGL.CameraRef | null>(null);

  // Titik asal rute yang dipakai panggilan getRoute terakhir, supaya
  // pembaruan GPS kecil tidak memicu hitung ulang rute.
  const lastRouteOriginRef = useRef<LngLat | null>(null);

  // Sudah pernah fitBounds untuk order ini, supaya kamera tidak di-zoom
  // berulang tiap kali rute dihitung ulang.
  const hasFitBoundsRef = useRef<boolean>(false);

  // Sudah pernah setCamera ke GPS pertama, jadi GPS berikutnya tidak
  // menarik kamera lagi.
  const hasCenteredRef = useRef<boolean>(false);

  // Nilai isOnline sebelumnya, untuk deteksi transisi false jadi true supaya
  // rute dihitung ulang sekali setelah koneksi pulih.
  const prevOnlineRef = useRef<boolean>(false);

  // Nomor permintaan rute terakhir. Naik tiap getRoute benar-benar dipanggil,
  // jadi hasil permintaan lama yang telat selesai bisa diabaikan.
  const requestIdRef = useRef<number>(0);

  // Jadi false setelah layar ditutup, supaya hasil getRoute yang telat
  // tidak dipakai lagi.
  const mountedRef = useRef<boolean>(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Status jaringan, dipakai buat pil offline dan pergantian id sumber ubin.
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(
    networkMonitor.getStatus(),
  );
  const isOnline = networkStatus === 'online';

  // Pernah offline sejak terakhir online? Status unknown tidak mengubahnya.
  const wasOfflineRef = useRef<boolean>(networkMonitor.getStatus() === 'offline');

  // Naik tiap koneksi pulih setelah offline, dipakai sebagai id sumber ubin.
  const [tileGeneration, setTileGeneration] = useState<number>(0);

  // Ada wilayah offline yang siap dipakai? Banner bergantung ini.
  const [adaWilayah, setAdaWilayah] = useState<boolean>(false);

  // Banner ditutup driver, jadi tidak muncul lagi sampai layar ditutup.
  const [bannerTutup, setBannerTutup] = useState<boolean>(false);

  // Posisi driver dari GPS.
  const [currentLocation, setCurrentLocation] = useState<LngLat | null>(null);

  // Order: null berarti belum terbaca, false berarti tidak ditemukan.
  const [orderAda, setOrderAda] = useState<boolean | null>(null);
  const [orderTitik, setOrderTitik] = useState<LngLat | null>(null);
  const [alamat, setAlamat] = useState<AlamatBaris | null>(null);

  // Keadaan rute.
  const [geometri, setGeometri] = useState<Array<[number, number]> | null>(null);
  const [ruteAngka, setRuteAngka] = useState<{
    jarak: number | undefined;
    durasi: number | undefined;
  }>({ jarak: undefined, durasi: undefined });
  const [ruteInfo, setRuteInfo] = useState<{
    dariSimpanan: boolean;
    waktu: number;
  } | null>(null);
  const [ruteGagal, setRuteGagal] = useState<boolean>(false);
  const [ruteSedangDihitung, setRuteSedangDihitung] = useState<boolean>(false);

  // Tinggi kartu rute, dipakai buat menjauhkan garis rute dari kartu.
  const [tinggiKartu, setTinggiKartu] = useState<number>(0);

  // Jarak kartu rute dari bawah layar.
  const jarakKartu = insets.bottom + space[3];

  // Gaya ubin, dihitung ulang tiap id sumber ubin berubah.
  const mapStyle = useMemo(() => buildTileStyle(tileGeneration), [tileGeneration]);

  // Layanan rute, dibuat sekali per database.
  const routeService = useMemo(() => {
    const provider = new GraphHopperRoutingProvider();
    return new RouteService({ routingProvider: provider, database });
  }, [database]);

  // Jaringan dan pergantian id sumber ubin.
  useEffect(() => {
    const unsubscribe = networkMonitor.subscribe((status) => {
      setNetworkStatus(status);
      if (status === 'offline') {
        wasOfflineRef.current = true;
      } else if (status === 'online' && wasOfflineRef.current) {
        // Ubin yang gagal tidak pernah diminta ulang MapLibre, jadi id sumber
        // ubin diganti supaya server ditanya lagi setelah koneksi pulih.
        wasOfflineRef.current = false;
        setTileGeneration((gen) => gen + 1);
      }
    });
    networkMonitor.check().catch(() => {});
    return unsubscribe;
  }, []);

  // Wilayah offline, dibaca waktu layar dipasang dan tiap layar kembali
  // fokus, jadi banner hilang setelah driver selesai mengunduh wilayah.
  useEffect(() => {
    let cancelled = false;

    const bacaWilayah = (): void => {
      offlineStorage
        .listPacks()
        .then((packs) => {
          if (cancelled) return;
          setAdaWilayah(packs.some((pack) => pack.state === 'complete'));
        })
        .catch((err) => {
          // Gagal dibaca dianggap tidak ada wilayah, supaya banner muncul
          // dan driver tahu wilayahnya belum siap.
          console.warn('[MapScreen] listPacks gagal:', err);
          if (!cancelled) setAdaWilayah(false);
        });
    };

    bacaWilayah();
    const lepas = navigation.addListener('focus', bacaWilayah);
    return () => {
      cancelled = true;
      lepas();
    };
  }, [navigation]);

  // Posisi driver dari GPS.
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    // Posisi terakhir dari cache, biar kamera tidak nunggu pendengar.
    locationService.getLastKnown().then((loc) => {
      if (cancelled || !loc) return;
      setCurrentLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    });

    locationService
      .subscribe((loc) => {
        setCurrentLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      })
      .then((unsub) => {
        // Kalau pembersihan sudah jalan duluan, langsung lepas.
        if (cancelled) {
          unsub();
        } else {
          unsubscribe = unsub;
        }
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  // Baca order dan titik tujuannya.
  useEffect(() => {
    let cancelled = false;

    const bacaOrder = (): void => {
      database
        .get<OrderModel>('orders')
        .find(orderId)
        .then((order) => {
          if (cancelled) return;
          setAlamat(readAlamat(order));
          setOrderTitik(readTitik(order));
          setOrderAda(true);
        })
        .catch((err) => {
          console.warn('[MapScreen] order tidak bisa dibaca:', err);
          if (!cancelled) setOrderAda(false);
        });
    };

    bacaOrder();
    return () => {
      cancelled = true;
    };
  }, [database, orderId]);

  // Hitung rute asal dan tujuan.
  useEffect(() => {
    if (!currentLocation || !orderTitik) {
      // Belum punya keduanya, biarkan state rute apa adanya. Posisi GPS
      // yang kosong sebentar tidak menghapus rute yang sudah tampil.
      return;
    }

    const origin: LngLat = { lng: currentLocation.lng, lat: currentLocation.lat };
    const destination: LngLat = orderTitik;

    // Pembatas: kalau driver belum bergeser lebih dari ambang dari titik
    // asal rute terakhir, tidak perlu hitung ulang.
    if (lastRouteOriginRef.current) {
      const distance = haversineDistance(lastRouteOriginRef.current, origin);
      if (distance <= ROUTE_RECALC_DISTANCE_METERS) {
        return;
      }
    }

    // Catat asal sebelum ambil rute, supaya pembacaan GPS berikutnya dalam
    // radius yang sama tidak menggandakan panggilan walaupun server gagal.
    lastRouteOriginRef.current = origin;

    // Permintaan ini tidak dibatalkan walau posisi GPS terus berubah.
    // Hasilnya dipakai selama nomornya masih yang terakhir.
    const requestId = ++requestIdRef.current;

    (async () => {
      setRuteSedangDihitung(true);
      setRuteGagal(false);

      try {
        const result = await routeService.getRoute({ origin, destination });

        // Abaikan kalau sudah ada permintaan lebih baru atau layar ditutup.
        if (requestIdRef.current === requestId && mountedRef.current) {
          setGeometri(result.route.geometry);
          setRuteAngka({
            jarak: result.route.distanceMeters,
            durasi: result.route.durationSeconds,
          });
          setRuteInfo({
            dariSimpanan: result.isFromCache,
            waktu: result.fetchedAt,
          });
          setRuteGagal(false);
        }
      } catch (err) {
        // Pesan teknis hanya ke log, kartu cukup memakai kalimat biasa.
        console.warn('[MapScreen] rute gagal dihitung:', err);
        if (requestIdRef.current === requestId && mountedRef.current) {
          setGeometri(null);
          setRuteAngka({ jarak: undefined, durasi: undefined });
          setRuteInfo(null);
          setRuteGagal(true);
        }
      } finally {
        if (requestIdRef.current === requestId && mountedRef.current) {
          setRuteSedangDihitung(false);
        }
      }
    })();
  }, [currentLocation, orderTitik, routeService]);

  // Pemulihan online: kosongkan titik asal rute terakhir supaya rute di
  // hitung ulang pada pembacaan GPS pertama berikutnya. Setelah itu pembatas
  // berlaku lagi sehingga tidak ada loop panggilan.
  useEffect(() => {
    if (isOnline && !prevOnlineRef.current) {
      lastRouteOriginRef.current = null;
    }
    prevOnlineRef.current = isOnline;
  }, [isOnline]);

  // Kamera mengikuti seluruh garis rute, dijauhkan dari kartu dan pil.
  // Efek ini dipasang sebelum efek posisi awal kamera di bawah, jadi kalau
  // keduanya siap bersamaan, fitBounds yang menang.
  useEffect(() => {
    if (
      hasFitBoundsRef.current ||
      !geometri ||
      geometri.length < 2 ||
      tinggiKartu <= 0 ||
      !cameraRef.current
    ) {
      return;
    }
    const kotak = kotakRute(geometri);
    if (!kotak) return;
    cameraRef.current.fitBounds(
      kotak.ne,
      kotak.sw,
      tepiRute({ tinggiKartu, jarakKartu }),
      1000,
    );
    hasFitBoundsRef.current = true;
  }, [geometri, tinggiKartu, jarakKartu]);

  // Posisi awal kamera ke GPS, dipakai kalau order tidak punya titik tujuan.
  // Kalau order punya titik, fitBounds yang mengatur tampilan.
  useEffect(() => {
    if (
      hasCenteredRef.current ||
      hasFitBoundsRef.current ||
      orderTitik ||
      !currentLocation ||
      !cameraRef.current
    ) {
      return;
    }
    cameraRef.current.setCamera({
      centerCoordinate: [currentLocation.lng, currentLocation.lat],
      zoomLevel: 13,
      animationMode: 'moveTo',
    });
    hasCenteredRef.current = true;
  }, [currentLocation, orderTitik]);

  // Isi kartu rute, dicek dari atas, yang pertama cocok dipakai.
  const isiKartu = useMemo<IsiKartu | null>(() => {
    // Order belum terbaca, jadi belum ada yang bisa ditampilkan.
    if (orderAda === null) return null;

    if (!orderAda) {
      return { judul: 'Order tidak ditemukan' };
    }

    const baris = alamat ? barisAlamat(alamat) : null;

    if (!orderTitik) {
      return {
        judul: 'Alamat ini belum punya titik di peta',
        ...(baris ? { keterangan: baris } : {}),
      };
    }

    if (geometri && geometri.length >= 2) {
      const angka = judulAngka(ruteAngka.jarak, ruteAngka.durasi);
      const judul =
        angka ??
        (ruteInfo?.dariSimpanan ? 'Rute tersimpan' : 'Rute ke tujuan');
      const keterangan = ruteInfo?.dariSimpanan
        ? baruDari(ruteInfo.waktu, Date.now())
        : baris;
      return {
        judul,
        ...(keterangan ? { keterangan } : {}),
      };
    }

    if (ruteGagal) {
      return {
        judul: 'Rute belum bisa dihitung',
        ...(baris ? { keterangan: baris } : {}),
      };
    }

    if (ruteSedangDihitung) {
      return {
        judul: 'Menghitung rute',
        ...(baris ? { keterangan: baris } : {}),
      };
    }

    return {
      judul: 'Mencari posisi GPS',
      ...(baris ? { keterangan: baris } : {}),
    };
  }, [orderAda, alamat, orderTitik, geometri, ruteAngka, ruteInfo, ruteGagal, ruteSedangDihitung]);

  const tampilBanner = networkStatus === 'offline' && !adaWilayah && !bannerTutup;

  return (
    <ScreenFrame
      header={
        <AppBar
          title="Rute"
          subtitle={formatOrderNumber(orderId)}
          onBack={() => navigation.goBack()}
          right={
            <Pressable
              onPress={() => navigation.navigate('MapSettings')}
              accessibilityRole="button"
              accessibilityLabel="Peta offline"
              style={styles.tombolUnduh}
            >
              <Icon name="download" size={size.icon} color={colors.text} />
            </Pressable>
          }
        />
      }
    >
      <View style={styles.isi}>
        <MapLibreGL.MapView
          style={styles.peta}
          mapStyle={mapStyle}
          logoEnabled={false}
          attributionEnabled={false}
        >
          <MapLibreGL.Camera
            ref={cameraRef}
            // Setelan bawaan diterapkan sekali oleh kamera aslinya, jadi
            // pembaruan GPS tidak menarik kamera kembali.
            defaultSettings={{
              centerCoordinate: [115.2167, -8.65],
              zoomLevel: 13,
            }}
          />

          {geometri && geometri.length >= 2 ? (
            <MapLibreGL.ShapeSource
              id="rute"
              shape={{
                type: 'Feature',
                geometry: {
                  type: 'LineString',
                  coordinates: geometri,
                },
                properties: null,
              }}
            >
              <MapLibreGL.LineLayer
                id="route-casing"
                style={{
                  lineColor: colors.mapCasing,
                  lineWidth: 9,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
                belowLayerID="posisi-halo"
              />
              <MapLibreGL.LineLayer
                id="route-line"
                style={{
                  lineColor: colors.mapRoute,
                  lineWidth: 5,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
                belowLayerID="posisi-halo"
              />
            </MapLibreGL.ShapeSource>
          ) : null}

          {currentLocation ? (
            <MapLibreGL.ShapeSource
              id="posisi"
              shape={{
                type: 'Feature',
                geometry: {
                  type: 'Point',
                  coordinates: [currentLocation.lng, currentLocation.lat],
                },
                properties: null,
              }}
            >
              <MapLibreGL.CircleLayer
                id="posisi-halo"
                style={{
                  circleRadius: 18,
                  circleColor: colors.mapDriverHalo,
                  circlePitchAlignment: 'map',
                }}
              />
              <MapLibreGL.CircleLayer
                id="posisi-titik"
                style={{
                  circleRadius: 6.5,
                  circleColor: colors.mapDriver,
                  circleStrokeWidth: 3,
                  circleStrokeColor: colors.mapCasing,
                  circlePitchAlignment: 'map',
                }}
              />
            </MapLibreGL.ShapeSource>
          ) : null}

          {orderTitik ? (
            <MapLibreGL.MarkerView
              coordinate={[orderTitik.lng, orderTitik.lat]}
              anchor={JANGKAR_PIN}
            >
              <PinTujuan />
            </MapLibreGL.MarkerView>
          ) : null}
        </MapLibreGL.MapView>

        {networkStatus === 'offline' ? (
          <View
            style={[
              styles.pil,
              { backgroundColor: colors.surface, elevation: elevation.raised },
            ]}
          >
            <Icon name="cloud_off" size={size.iconSm} color={colors.text} />
            <Text style={[type.labelSm, { color: colors.text }]}>Offline</Text>
          </View>
        ) : null}

        {tampilBanner ? (
          <View
            testID="pembungkus-banner"
            style={[
              styles.banner,
              { backgroundColor: colors.surface, elevation: elevation.raised },
            ]}
          >
            <Banner
              tone="info"
              icon="download"
              title="Peta belum tersimpan di HP"
              onClose={() => setBannerTutup(true)}
              actions={[
                {
                  label: 'Peta offline',
                  onPress: () => navigation.navigate('MapSettings'),
                },
              ]}
            />
          </View>
        ) : null}

        {isiKartu ? (
          <View style={[styles.kartu, { bottom: jarakKartu }]}>
            <KartuRute
              judul={isiKartu.judul}
              keterangan={isiKartu.keterangan}
              onTinggi={setTinggiKartu}
            />
          </View>
        ) : null}

        {tinggiKartu > 0 ? (
          <Pressable
            onPress={() => {
              Linking.openURL(TAUTAN_HAK_CIPTA).catch(() => {});
            }}
            accessibilityRole="button"
            accessibilityLabel="Buka halaman hak cipta OpenStreetMap"
            style={[
              styles.atribusi,
              {
                bottom: jarakKartu + tinggiKartu + space[2],
                backgroundColor: colors.mapCasing,
              },
            ]}
          >
            <Text style={[type.caption, { color: colors.mapPinLine }]}>{ATRIBUSI}</Text>
          </Pressable>
        ) : null}
      </View>
    </ScreenFrame>
  );
}

const enhance = withDatabase(MapScreenBase);

export { enhance as MapScreen };

const styles = StyleSheet.create({
  isi: {
    flex: 1,
  },
  peta: {
    flex: 1,
  },
  tombolUnduh: {
    width: size.touch,
    height: size.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pil: {
    position: 'absolute',
    left: space[3],
    top: space[3],
    height: size.status,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  banner: {
    position: 'absolute',
    left: space[3],
    right: space[3],
    top: space[3] + size.status + space[2],
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  kartu: {
    position: 'absolute',
    left: space[3],
    right: space[3],
  },
  atribusi: {
    position: 'absolute',
    left: space[3],
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
});
