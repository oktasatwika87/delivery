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

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import MapLibreGL, { UserTrackingMode } from '@maplibre/maplibre-react-native';
import type { MapLibreRNEvent } from '@maplibre/maplibre-react-native';
import { withDatabase } from '@nozbe/watermelondb/react';
import type { Database } from '@nozbe/watermelondb';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { activateKeepAwake, deactivateKeepAwake } from '@sayem314/react-native-keep-awake';

import { AppBar } from '../components/AppBar';
import { Banner } from '../components/Banner';
import { fadeOut, masukSkala } from '../components/motion/presets';
import { useMasukDariBawah } from '../components/motion/useMasukDariBawah';
import { ScreenFrame } from '../components/ScreenFrame';
import { formatOrderNumber } from '../formatOrderNumber';
import { type OrderModel } from '../db/models/OrderModel';
import { buildTileStyle, LAPISAN_TULISAN_TERBAWAH } from '../map/assets/style';
import { KartuRute } from '../map/KartuRute';
import type { AksiKartu } from '../map/KartuRute';
import { kotakRute, menghadapUtara, tepiRute, tombolKe } from '../map/kameraRute';
import { locationService } from '../map/location';
import { bukaNavigasi } from '../map/navigasiLuar';
import { networkMonitor, type NetworkStatus } from '../map/networkMonitor';
import { offlineStorage } from '../map/offlineStorage';
import { JANGKAR_PIN, PinTujuan } from '../map/PinTujuan';
import { RouteService } from '../map/routeService';
import { haversineDistance } from '../map/routeSnapshot';
import { GraphHopperRoutingProvider } from '../map/routing';
import { barisAlamat, baruDari, judulAngka } from '../map/teksRute';
import { JarumKompas, TombolBundar } from '../map/TombolPeta';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { elevation, radius, size, space, type } from '../theme/tokens';
import { readAlamat, readTitik } from './orderRowRead';
import type { AlamatBaris } from './orderRowRead';

/** Jarak minimum GPS bergeser (meter) supaya getRoute dipanggil ulang. */
export const ROUTE_RECALC_DISTANCE_METERS = 300;

/** Jeda (milidetik) sebelum rute yang gagal dihitung dicoba lagi. */
const JEDA_COBA_LAGI_MS = 30_000;

/** Jeda coba lagi paling lama (milidetik), supaya jatah layanan rute tidak habis. */
const JEDA_COBA_LAGI_MAKS_MS = 300_000;

/** Jarak GPS bergeser (meter) yang menyalakan peta ikut posisi. */
const AMBANG_GESER_METER = 50;

/** Jeda (milidetik) sebelum peta ikut posisi menyala lagi setelah diputar ke utara. */
const JEDA_UTARA_MS = 350;

/** Lama peta berputar ke utara (milidetik). */
const DURASI_UTARA_MS = 300;

/** Lama kamera menampilkan seluruh rute (milidetik). */
const DURASI_RUTE_MS = 600;

/** Zoom kamera waktu pertama kali ke posisi driver. */
const ZOOM_POSISI = 15;

/** Zoom kamera untuk order yang tidak punya titik tujuan. */
const ZOOM_POSISI_TANPA_TITIK = 13;

/** Jari-jari halo posisi waktu biasa. */
const JARI_JARI_HALO = 18;

/** Jari-jari halo posisi waktu berdenyut. */
const JARI_JARI_DENYUT = 30;

/** Lama halo berdenyut (milidetik). */
const DURASI_DENYUT_MS = 400;

/** Jeda (milidetik) tanpa posisi baru supaya halo berdenyut lagi. */
const AMBANG_JEDA_DENYUT_MS = 15_000;

/** Teks atribusi peta, dibuka waktu diketuk. */
const ATRIBUSI = '\u00a9 OpenMapTiles \u00a9 OpenStreetMap contributors';

/** Tautan halaman hak cipta peta. */
const TAUTAN_HAK_CIPTA = 'https://www.openstreetmap.org/copyright';

/** Titik asal dan tujuan rute. */
interface LngLat {
  lng: number;
  lat: number;
}

/** Arah peta: ikut arah jalan atau utara di atas. */
type ArahPeta = 'gerak' | 'utara';

/** Perintah kamera yang menunggu mode ikut selesai. */
type PerintahKamera = 'rute' | 'utara';

/**
 * Bagian peta yang berubah.
 *
 * Yang dipakai cuma arah peta dan apakah perubahannya karena driver
 * menggeser peta sendiri.
 */
interface WilayahPeta {
  properties: {
    heading: number;
    isUserInteraction: boolean;
  };
}

/** Peristiwa mode ikut yang dikirim peta ke pemantau. */
type PeristiwaIkuti = MapLibreRNEvent<
  'usertrackingmodechange',
  {
    followUserLocation: boolean;
    followUserMode: UserTrackingMode | null;
  }
>;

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

  // Driver melihat peta tanpa menyentuh layar, jadi layar tidak boleh mati
  // sendiri selama Rute terbuka.
  useEffect(() => {
    activateKeepAwake();
    return () => {
      deactivateKeepAwake();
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

  // Peta sudah selesai memuat. Kamera baru digerakkan setelah ini, karena
  // di iOS setelan kamera bawaan dipasang lagi waktu tata letak pertama
  // peta, jadi perintah yang dikirim sebelum itu tertimpa.
  const [petaSiap, setPetaSiap] = useState<boolean>(false);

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

  // Berapa kali rute sudah dicoba lagi sejak terakhir berhasil. Naiknya
  // memicu hitung ulang, nilainya menentukan jeda berikutnya.
  const [cobaLagiKe, setCobaLagiKe] = useState<number>(0);

  // Tinggi kartu rute, dipakai buat menjauhkan garis rute dari kartu.
  const [tinggiKartu, setTinggiKartu] = useState<number>(0);

  // Peta ikut posisi driver atau tidak.
  const [ikut, setIkut] = useState<boolean>(false);

  // Arah peta: ikut arah jalan atau utara di atas.
  const [arah, setArah] = useState<ArahPeta>('gerak');

  // Perintah kamera yang menunggu mode ikut selesai, supaya kamera yang
  // sedang mengikuti tidak mengabaikannya.
  const [perintahKamera, setPerintahKamera] = useState<PerintahKamera | null>(null);

  // Arah peta yang sedang dipakai, dalam derajat, nol berarti utara.
  const [headingPeta, setHeadingPeta] = useState<number>(0);

  // Halo posisi sedang berdenyut, jadi driver tahu posisinya baru saja berubah.
  const [denyut, setDenyut] = useState<boolean>(false);

  // Driver sudah pernah menggeser peta sendiri di layar ini, jadi peta
  // tidak menarik kamera sendiri.
  const driverGeserRef = useRef<boolean>(false);

  // Mode ikut otomatis sudah dipakai di layar ini.
  const autoIkutTerpakaiRef = useRef<boolean>(false);

  // Posisi pertama driver di layar ini, jadi pergeseran diukur dari situ.
  const posisiAwalRef = useRef<LngLat | null>(null);

  // Peta sedang diputar ke utara, jadi peristiwa mode ikut berhenti
  // diabaikan sampai putaran selesai.
  const memutarKeUtaraRef = useRef<boolean>(false);

  // Peta sedang diputar ke utara, jadi tombol pusatkan dan kompas tidak
  // berkedip selama jeda mode ikut.
  const [keUtara, setKeUtara] = useState<boolean>(false);

  // Pengatur waktu menyalakan mode ikut lagi setelah peta diputar ke utara.
  const timerUtaraRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Waktu posisi driver terakhir, dipakai mengukur jeda tanpa posisi baru.
  const waktuPosisiTerakhirRef = useRef<number | null>(null);

  // Pengatur waktu berakhirnya denyut halo.
  const timerDenyutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Kurangi gerakan bikin tombol muncul dan hilang tanpa animasi.
  const kurangiGerak = useReducedMotion();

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

  // Batalkan pengatur waktu memutar ke utara, dipakai waktu driver
  // menggeser peta sendiri atau layarnya ditutup.
  const batalkanUtara = useCallback((): void => {
    if (timerUtaraRef.current !== null) {
      clearTimeout(timerUtaraRef.current);
      timerUtaraRef.current = null;
    }
    memutarKeUtaraRef.current = false;
    setKeUtara(false);
  }, []);

  // Nyalakan mode ikut tanpa driver meminta, dipakai waktu driver jauh
  // bergeser atau rute gagal dihitung. Sekali saja per layar, dan batal
  // kalau driver pernah menggeser peta sendiri.
  const nyalakanIkutOtomatis = useCallback((): void => {
    if (autoIkutTerpakaiRef.current) return;
    if (driverGeserRef.current) return;
    autoIkutTerpakaiRef.current = true;
    setIkut(true);
  }, []);

  // Driver menggeser peta sendiri, jadi peta berhenti mengikuti posisi.
  const onRegionWillChange = useCallback(
    (wilayah: WilayahPeta): void => {
      if (!wilayah.properties.isUserInteraction) return;
      driverGeserRef.current = true;
      batalkanUtara();
      setIkut(false);
    },
    [batalkanUtara],
  );

  // Arah peta yang dipakai, buat jarum kompas dan tombol putar.
  const onRegionDidChange = useCallback((wilayah: WilayahPeta): void => {
    setHeadingPeta(wilayah.properties.heading);
  }, []);

  // Peta sudah selesai memuat, jadi kamera boleh digerakkan.
  const onPetaSiap = useCallback((): void => {
    setPetaSiap(true);
  }, []);

  // Peta asli berhenti mengikuti posisi, jadi mode ikut ikut dimatikan.
  const onUserTrackingModeChange = useCallback(
    (peristiwa: PeristiwaIkuti): void => {
      if (peristiwa.nativeEvent.payload.followUserLocation) return;
      if (!ikut) return;
      // Sedang diputar ke utara, jadi tunggu saja putarannya selesai.
      if (memutarKeUtaraRef.current) return;
      setIkut(false);
    },
    [ikut],
  );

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
          if (!result.isFromCache) setCobaLagiKe(0);
        }
      } catch (err) {
        // Pesan teknis hanya ke log, kartu cukup memakai kalimat biasa.
        console.warn('[MapScreen] rute gagal dihitung:', err);
        if (requestIdRef.current === requestId && mountedRef.current) {
          setGeometri(null);
          setRuteAngka({ jarak: undefined, durasi: undefined });
          setRuteInfo(null);
          setRuteGagal(true);
          nyalakanIkutOtomatis();
        }
      } finally {
        if (requestIdRef.current === requestId && mountedRef.current) {
          setRuteSedangDihitung(false);
        }
      }
    })();
  }, [currentLocation, orderTitik, routeService, nyalakanIkutOtomatis, cobaLagiKe]);

  // Rute yang gagal dihitung, atau yang terpaksa memakai simpanan padahal
  // online, dicoba lagi walau driver diam. Jedanya makin panjang. Titik asal
  // baru dikosongkan waktu jedanya habis, karena GPS datang tiap detik.
  const perluCobaLagi =
    isOnline && !ruteSedangDihitung && (ruteGagal || ruteInfo?.dariSimpanan === true);
  useEffect(() => {
    if (!perluCobaLagi) return;
    const jeda = Math.min(JEDA_COBA_LAGI_MS * 2 ** cobaLagiKe, JEDA_COBA_LAGI_MAKS_MS);
    const timer = setTimeout(() => {
      lastRouteOriginRef.current = null;
      setCobaLagiKe((ke) => ke + 1);
    }, jeda);
    return () => clearTimeout(timer);
  }, [perluCobaLagi, cobaLagiKe]);

  // Peta ikut posisi otomatis kalau driver bergeser jauh dari posisi
  // pertama di layar ini. Pemicunya sekali saja per layar.
  useEffect(() => {
    if (!currentLocation) return;
    const awal = posisiAwalRef.current;
    if (!awal) {
      posisiAwalRef.current = currentLocation;
      return;
    }
    if (autoIkutTerpakaiRef.current) return;
    if (driverGeserRef.current) return;
    if (haversineDistance(awal, currentLocation) <= AMBANG_GESER_METER) return;
    autoIkutTerpakaiRef.current = true;
    setIkut(true);
  }, [currentLocation]);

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
      !petaSiap ||
      hasFitBoundsRef.current ||
      !geometri ||
      geometri.length < 2 ||
      tinggiKartu <= 0 ||
      !cameraRef.current
    ) {
      return;
    }
    // Peta sudah ikut posisi, jadi tampilan dianggap sudah dekat driver.
    if (ikut) {
      hasFitBoundsRef.current = true;
      return;
    }
    const kotak = kotakRute(geometri);
    if (!kotak) return;
    cameraRef.current.fitBounds(
      kotak.ne,
      kotak.sw,
      tepiRute({ tinggiKartu, jarakKartu }),
      kurangiGerak ? 0 : 1000,
    );
    hasFitBoundsRef.current = true;
  }, [petaSiap, geometri, tinggiKartu, jarakKartu, ikut, kurangiGerak]);

  // Perintah kamera dijalankan setelah mode ikut mati, karena kamera yang
  // sedang mengikuti mengabaikan perintah setCamera.
  useEffect(() => {
    if (ikut) return;
    if (perintahKamera === null) return;

    if (perintahKamera === 'rute') {
      if (!geometri || geometri.length < 2) return;
      const kotak = kotakRute(geometri);
      if (!kotak) return;
      const [atas, kanan, bawah, kiri] = tepiRute({ tinggiKartu, jarakKartu });
      cameraRef.current?.setCamera({
        bounds: { ne: kotak.ne, sw: kotak.sw },
        padding: {
          paddingTop: atas,
          paddingRight: kanan,
          paddingBottom: bawah,
          paddingLeft: kiri,
        },
        heading: 0,
        animationDuration: kurangiGerak ? 0 : DURASI_RUTE_MS,
      });
      setPerintahKamera(null);
      return;
    }

    if (!currentLocation) return;
    memutarKeUtaraRef.current = true;
    cameraRef.current?.setCamera({
      centerCoordinate: [currentLocation.lng, currentLocation.lat],
      zoomLevel: 16,
      heading: 0,
      animationDuration: kurangiGerak ? 0 : DURASI_UTARA_MS,
    });
    setPerintahKamera(null);
    // Mode ikut dinyalakan lagi setelah putarannya selesai, karena di
    // Android mode ikut biasa tidak memutar peta ke utara.
    timerUtaraRef.current = setTimeout(() => {
      timerUtaraRef.current = null;
      setKeUtara(false);
      memutarKeUtaraRef.current = false;
      setIkut(true);
    }, JEDA_UTARA_MS);
  }, [ikut, perintahKamera, geometri, tinggiKartu, jarakKartu, currentLocation, kurangiGerak]);

  // Pengatur waktu dibersihkan waktu layar ditutup.
  useEffect(() => {
    return () => {
      if (timerUtaraRef.current !== null) {
        clearTimeout(timerUtaraRef.current);
        timerUtaraRef.current = null;
      }
      if (timerDenyutRef.current !== null) {
        clearTimeout(timerDenyutRef.current);
        timerDenyutRef.current = null;
      }
    };
  }, []);

  // Posisi awal kamera ke GPS. Order yang punya titik tujuan pakai zoom
  // dekat dulu, supaya kamera bergerak dari posisi driver ke seluruh rute.
  useEffect(() => {
    if (
      !petaSiap ||
      hasCenteredRef.current ||
      hasFitBoundsRef.current ||
      ikut ||
      orderAda === null ||
      !currentLocation ||
      !cameraRef.current
    ) {
      return;
    }
    cameraRef.current.setCamera({
      centerCoordinate: [currentLocation.lng, currentLocation.lat],
      zoomLevel: orderTitik ? ZOOM_POSISI : ZOOM_POSISI_TANPA_TITIK,
      animationMode: 'moveTo',
    });
    hasCenteredRef.current = true;
  }, [petaSiap, currentLocation, orderTitik, orderAda, ikut]);

  // Halo posisi berdenyut sekali waktu posisi pertama datang, dan lagi kalau
  // posisi berikutnya datang setelah jeda panjang tanpa posisi baru.
  useEffect(() => {
    if (!currentLocation) return;

    const sekarang = Date.now();
    const sebelumnya = waktuPosisiTerakhirRef.current;
    waktuPosisiTerakhirRef.current = sekarang;

    if (kurangiGerak) return;
    if (sebelumnya !== null && sekarang - sebelumnya < AMBANG_JEDA_DENYUT_MS) return;

    setDenyut(true);
    if (timerDenyutRef.current !== null) {
      clearTimeout(timerDenyutRef.current);
    }
    timerDenyutRef.current = setTimeout(() => {
      timerDenyutRef.current = null;
      setDenyut(false);
    }, DURASI_DENYUT_MS);
  }, [currentLocation, kurangiGerak]);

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

    // Driver yang sudah di titik tujuan dapat rute tanpa garis, angkanya
    // tetap benar. Simpanan seperti itu tidak dipakai, karena driver bisa
    // sudah jauh dari situ.
    if (geometri && (geometri.length >= 2 || ruteInfo?.dariSimpanan === false)) {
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
      judul: geometri ? 'Rute belum bisa dihitung' : 'Mencari posisi GPS',
      ...(baris ? { keterangan: baris } : {}),
    };
  }, [orderAda, alamat, orderTitik, geometri, ruteAngka, ruteInfo, ruteGagal, ruteSedangDihitung]);

  // Gerak kartu rute digerakkan sendiri, karena gerak masuk bawaan tidak
  // terlihat di iOS.
  const gayaKartu = useMasukDariBawah(isiKartu !== null, kurangiGerak);

  // Tombol navigasi luar di kartu rute. Muncul kalau jaringan ada dan order
  // punya titik tujuan, jadi driver boleh buka petunjuk belok di peta luar.
  const aksiNavigasi = useMemo<AksiKartu | undefined>(() => {
    if (networkStatus !== 'online') return undefined;
    if (!orderAda) return undefined;
    if (!orderTitik) return undefined;
    return {
      label: 'Navigasi',
      ikon: 'navigation',
      labelPembaca: 'Navigasi dengan Google Maps',
      onPress: () => bukaNavigasi(orderTitik),
    };
  }, [networkStatus, orderAda, orderTitik]);

  const tampilBanner = networkStatus === 'offline' && !adaWilayah && !bannerTutup;

  // Nyalakan mode ikut dengan arah yang sedang berlaku.
  const nyalakanIkut = useCallback((): void => {
    setIkut(true);
  }, []);

  // Lihat seluruh rute, jadi kamera berhenti mengikuti posisi.
  const lihatSeluruhRute = useCallback((): void => {
    setIkut(false);
    setPerintahKamera('rute');
  }, []);

  // Putar peta. Ada tiga keadaan: ikut arah jalan, ikut utara di atas,
  // dan peta yang tidak ikut posisi sama sekali.
  const putarPeta = useCallback((): void => {
    if ((ikut || memutarKeUtaraRef.current) && arah === 'utara') {
      setArah('gerak');
      return;
    }
    if (ikut) {
      setArah('utara');
      setIkut(false);
      setPerintahKamera('utara');
      setKeUtara(true);
      return;
    }
    setArah('utara');
    cameraRef.current?.setCamera({
      heading: 0,
      animationDuration: kurangiGerak ? 0 : DURASI_UTARA_MS,
    });
  }, [ikut, arah, kurangiGerak]);

  // Label dan isi tombol kompas, menyesuaikan keadaan peta.
  const ikutTampil = ikut || keUtara;
  const ikutUtara = ikutTampil && arah === 'utara';
  const labelKompas = ikutUtara
    ? 'Putar peta ikut arah jalan'
    : 'Putar peta, utara di atas';
  const isiKompas = ikutUtara ? (
    <Icon name="navigation" size={size.icon} color={colors.text} />
  ) : (
    <JarumKompas heading={headingPeta} />
  );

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
          // Kompas bawaan peta dimatikan, karena layar ini sudah punya tombol
          // kompas sendiri.
          compassEnabled={false}
          logoEnabled={false}
          attributionEnabled={false}
          onDidFinishLoadingMap={onPetaSiap}
          onRegionWillChange={onRegionWillChange}
          onRegionDidChange={onRegionDidChange}
        >
          <MapLibreGL.Camera
            ref={cameraRef}
            // Setelan bawaan diterapkan sekali oleh kamera aslinya, jadi
            // pembaruan GPS tidak menarik kamera kembali.
            defaultSettings={{
              centerCoordinate: [115.2167, -8.65],
              zoomLevel: 13,
            }}
            followUserLocation={ikut}
            followUserMode={
              arah === 'gerak' ? UserTrackingMode.FollowWithCourse : UserTrackingMode.Follow
            }
            followZoomLevel={16}
            onUserTrackingModeChange={onUserTrackingModeChange}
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
                belowLayerID={LAPISAN_TULISAN_TERBAWAH}
              />
              <MapLibreGL.LineLayer
                id="route-line"
                style={{
                  lineColor: colors.mapRoute,
                  lineWidth: 5,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
                belowLayerID={LAPISAN_TULISAN_TERBAWAH}
              />
            </MapLibreGL.ShapeSource>
          ) : null}

          {currentLocation ? (
            <MapLibreGL.UserLocation>
              <MapLibreGL.CircleLayer
                id="posisi-halo"
                style={{
                  circleRadius: denyut ? JARI_JARI_DENYUT : JARI_JARI_HALO,
                  circleRadiusTransition: { duration: DURASI_DENYUT_MS, delay: 0 },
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
            </MapLibreGL.UserLocation>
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

        <Animated.View
          testID="pembungkus-kartu"
          pointerEvents={isiKartu ? 'auto' : 'none'}
          style={[styles.kartu, { bottom: jarakKartu }, gayaKartu]}
        >
          {isiKartu ? (
            <KartuRute
              judul={isiKartu.judul}
              keterangan={isiKartu.keterangan}
              onTinggi={setTinggiKartu}
              aksi={aksiNavigasi}
            />
          ) : null}
        </Animated.View>

        {tinggiKartu > 0 ? (
          <>
            {!ikutTampil && currentLocation ? (
              <Animated.View
                testID="pembungkus-tombol-pusatkan"
                entering={kurangiGerak ? undefined : masukSkala()}
                exiting={kurangiGerak ? undefined : fadeOut()}
                style={[
                  styles.tombol,
                  { bottom: tombolKe(0, { tinggiKartu, jarakKartu }) },
                ]}
              >
                <TombolBundar
                  label="Pusatkan ke posisi saya"
                  testID="tombol-pusatkan"
                  onPress={nyalakanIkut}
                >
                  <Icon name="my_location" size={size.icon} color={colors.text} />
                </TombolBundar>
              </Animated.View>
            ) : null}

            {geometri && geometri.length >= 2 ? (
              <Animated.View
                testID="pembungkus-tombol-seluruh-rute"
                entering={kurangiGerak ? undefined : masukSkala()}
                exiting={kurangiGerak ? undefined : fadeOut()}
                style={[
                  styles.tombol,
                  { bottom: tombolKe(1, { tinggiKartu, jarakKartu }) },
                ]}
              >
                <TombolBundar
                  label="Lihat seluruh rute"
                  testID="tombol-seluruh-rute"
                  onPress={lihatSeluruhRute}
                >
                  <Icon name="route" size={size.icon} color={colors.text} />
                </TombolBundar>
              </Animated.View>
            ) : null}

            {ikutTampil || !menghadapUtara(headingPeta) ? (
              <Animated.View
                testID="pembungkus-tombol-kompas"
                entering={kurangiGerak ? undefined : masukSkala()}
                exiting={kurangiGerak ? undefined : fadeOut()}
                style={[
                  styles.tombol,
                  { bottom: tombolKe(2, { tinggiKartu, jarakKartu }) },
                ]}
              >
                <TombolBundar label={labelKompas} testID="tombol-kompas" onPress={putarPeta}>
                  {isiKompas}
                </TombolBundar>
              </Animated.View>
            ) : null}
          </>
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
  tombol: {
    position: 'absolute',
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
