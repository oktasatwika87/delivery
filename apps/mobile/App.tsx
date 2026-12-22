/**
 * App entry - set up WatermelonDB dan navigation.
 *
 * Alur layar:
 *   - App mulai -> layar polos gelap selama cek token di keychain
 *   - Ada token -> pembuka pendek, lalu beranda sesuai role; sinkron dan
 *     kedua socket sudah jalan
 *   - Tidak ada token -> LayarMasuk yang memutar pembuka sendiri
 *   - Setelah login -> handleLoginSuccess() set authenticated=true
 *     DAN beginSyncSession() supaya sinkron dan kedua socket nyala.
 *   - Keluar atau sesi berakhir -> langsung LayarMasuk, tanpa pembuka lagi
 *
 * Sesi sinkron dan socket dikelola lewat satu pasang fungsi
 * (beginSyncSession, endSyncSession dari ./src/sync/sessionControl).
 * sessionActiveRef menandai ada sesi; aturan kapan sesi
 * dijalankan lagi dari perubahan status aplikasi ada di AppStateControl.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Platform,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { DatabaseProvider } from '@nozbe/watermelondb/react';
import { useReducedMotion } from 'react-native-reanimated';
import { database } from './src/db';
import { syncCoordinator } from './src/sync';
import { getToken, clearToken, getRole, getUserId } from './src/sync/token-storage';
import { isCurrentToken } from './src/sync/session';
import { syncEvents, type AuthExpiredEvent } from './src/sync/syncEvents';
import { beginSyncSession, endSyncSession } from './src/sync/sessionControl';
import { AppStateControl } from './src/sync/appStateControl';
import {
  countUnsentData,
  clearLocalDataForLogout,
  getLocalDataOwner,
  setLocalDataOwner,
} from './src/sync/localData';
import { UserRole } from '@delivery/shared';
import { CustomerStack } from './src/customer';
import { LayarMasuk } from './src/masuk/LayarMasuk';
import { Pembuka } from './src/masuk/Pembuka';
import { OrdersScreen } from './src/screens/OrdersScreen';
import { LembarKeluar, useLembarKeluar } from './src/screens/LembarKeluar';
import { OrderDetailScreen } from './src/screens/OrderDetailScreen';
import { OrderDoneScreen } from './src/screens/OrderDoneScreen';
import { ChatScreen } from './src/screens/ChatScreen';
import { MapScreen } from './src/screens/MapScreen';
import type { NavigasiRute } from './src/screens/MapScreen';
import { MapSettingsScreen } from './src/screens/MapSettingsScreen';
import { routeSnapshotService } from './src/map/routeSnapshot';
import { networkMonitor, type NetworkStatus } from './src/map/networkMonitor';
import {
  InitialWindowProvider,
  withInitialWindow,
} from './src/components/motion/InitialWindow';
import { animasiLembar, animasiTumpukan } from './src/components/motion/animasiTumpukan';
import { TEMA_DRIVER, ThemeProvider } from './src/theme/ThemeProvider';
import { themes } from './src/theme/tokens';

export type RootStackParamList = {
  Login: undefined;
  Orders: undefined;
  OrderDetail: { orderId: string };
  OrderDone: { orderId: string };
  Chat: { roomId: string };
  Map: { orderId: string };
  MapSettings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// Pembungkus layar dibuat sekali di tingkat modul, jadi jendela awal tiap
// layar terpasang saat layarnya dipasang, bukan tiap App dirender ulang.
const OrderDetailDenganJendela = withInitialWindow(OrderDetailScreen);
// Tema diletakkan di luar jendela awal, sama seperti layar Order.
const OrderDetailDenganTema = (): React.JSX.Element => (
  <ThemeProvider name={TEMA_DRIVER}>
    <OrderDetailDenganJendela />
  </ThemeProvider>
);
/**
 * Layar chat driver.
 *
 * Layar ini memakai tema driver, jadi isinya perlu dibungkus sendiri.
 * Kerangka layar mendapat jendela awal dari sini, sejak layar dibuka.
 */
function LayarChatDriver({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Chat'>): React.JSX.Element {
  return (
    <ThemeProvider name={TEMA_DRIVER}>
      <InitialWindowProvider>
        <ChatScreen
          roomId={route.params.roomId}
          lawan="Customer"
          onBack={() => navigation.goBack()}
        />
      </InitialWindowProvider>
    </ThemeProvider>
  );
}
// Layar sukses tidak dibungkus jendela awal, geraknya memang momennya.
const OrderDoneDenganTema = (): React.JSX.Element => (
  <ThemeProvider name={TEMA_DRIVER}>
    <OrderDoneScreen />
  </ThemeProvider>
);
/**
 * Layar rute driver.
 *
 * Layar ini memakai tema driver, jadi isinya perlu dibungkus sendiri.
 * Kerangka layar mendapat jendela awal dari sini, sejak layar dibuka.
 */
function LayarRute({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParamList, 'Map'>): React.JSX.Element {
  // Navigasi dibungkus memo, supaya pendengar fokus tidak dipasang ulang
  // tiap layar digambar.
  const navigasiRute: NavigasiRute = useMemo(
    () => ({
      goBack: () => navigation.goBack(),
      navigate: (nama) => navigation.navigate(nama),
      addListener: (_acara, pendengar) => navigation.addListener('focus', pendengar),
    }),
    [navigation],
  );
  return (
    <ThemeProvider name={TEMA_DRIVER}>
      <InitialWindowProvider>
        <MapScreen navigation={navigasiRute} route={route} />
      </InitialWindowProvider>
    </ThemeProvider>
  );
}
/**
 * Layar peta offline.
 *
 * Layar ini naik dari bawah, jadi isinya memakai tema driver dan
 * jendela awal, sama seperti layar chat.
 */
function LayarPetaOffline({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'MapSettings'>): React.JSX.Element {
  return (
    <ThemeProvider name={TEMA_DRIVER}>
      <InitialWindowProvider>
        <MapSettingsScreen onBack={() => navigation.goBack()} />
      </InitialWindowProvider>
    </ThemeProvider>
  );
}

function App(): React.JSX.Element {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  // Pembuka hanya sekali waktu app dibuka; jenisnya ditentukan waktu cek
  // sesi, jadi sesi yang berakhir di tengah pembuka pendek tidak memutar
  // pembuka penuh.
  const [tahapPembuka, setTahapPembuka] = useState<'penuh' | 'pendek' | 'selesai'>('penuh');
  // Layar Masuk dipasang ulang kalau role tidak terbaca setelah login.
  const [kunciMasuk, setKunciMasuk] = useState(0);
  const [role, setRole] = useState<UserRole | null>(null);
  const [logoutReason, setLogoutReason] = useState<'auth-expired' | 'manual' | undefined>(undefined);
  // Animasi pindah layar react-native-screens di Android tidak ikut skala
  // animasi sistem, jadi dimatikan sendiri saat Kurangi gerakan nyala.
  const kurangiGerak = useReducedMotion();

  // Tanda ada sesi sinkron dan socket nyala; dipakai untuk AppState 'active'
  // agar tidak membangun koneksi sebelum login, dan sebaliknya memanggil
  // endSyncSession() saat sesi berakhir.
  const sessionActiveRef = useRef<boolean>(false);

  // Pengendali perubahan status aplikasi: dia yang menentukan kapan sinkron
  // dan kedua socket dijalankan lagi setelah app masuk background.
  const [appStateControl] = useState(
    () =>
      new AppStateControl({
        isSessionActive: () => sessionActiveRef.current,
        beginSession: () => beginSyncSession(database),
        endSession: () => endSyncSession(),
        recheckNetwork: () => {
          networkMonitor.recheck().catch(() => {});
        },
        log: (message: string) => console.log(message),
      }),
  );

  // Status terakhir, supaya flushNow hanya dipicu perpindahan 'offline' -> 'online'.
  const prevNetworkStatusRef = useRef<NetworkStatus>('unknown');

  /**
   * Akhiri sesi: hentikan sinkron dan kedua socket, bersihkan state
   * otentikasi, dan hapus token.
   *
   * Dipakai oleh pendengar 'auth-expired' (setelah cek token),
   * handleLogout, token tanpa role saat app dibuka, role yang tidak
   * terbaca setelah login, dan galat saat pemeriksaan awal.
   * Tidak menghapus data lokal; itu tanggung jawab pemanggil
   * (lihat clearLocalDataForLogout di handleLogout bawah).
   *
   * Fungsi ini harus tetap sama antar render. Kalau dibuat ulang, efek utama
   * di bawah ikut dipasang ulang dan sinkron yang sedang jalan dihentikan.
   */
  const endSession = useCallback((reason: 'auth-expired' | 'manual'): void => {
    sessionActiveRef.current = false;
    appStateControl.noteSessionEnded();
    endSyncSession();
    setLogoutReason(reason);
    setAuthenticated(false);
    setRole(null);
    clearToken().catch((err) => {
      console.error('[App] clearToken failed:', err);
    });
  }, [appStateControl]);

  useEffect(() => {
    let cancelled = false;

    // Route snapshot retention cleanup - sekali per boot per session.
    routeSnapshotService
      .runRetentionCleanup(database)
      .catch((err) => {
        if (!cancelled) {
          console.warn('[App] route snapshot retention cleanup failed:', err);
        }
      });

    // Network monitor ping periodik supaya UI map punya indikator
    // online/offline. Tidak blocking; status awal 'unknown' sampai
    // cek pertama selesai.
    networkMonitor.start();

    // --- AppState listener: pause/resume sync + sockets on background/foreground ---
    // Aturannya ada di AppStateControl: 'background' menghentikan sinkron dan
    // socket, 'inactive' dibiarkan apa adanya (di iOS status ini muncul tiap
    // ada dialog izin lokasi atau Control Center), 'active' menjalankan lagi
    // kalau sesi sebelumnya dijeda karena background.
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      appStateControl.handleChange(nextState);
    });

    // --- Auth-expired listener: force logout saat session expired detected ---
    const onAuthExpired = async (event: AuthExpiredEvent): Promise<void> => {
      const { source, token } = event;
      if (!token || !(await isCurrentToken(token))) {
        console.warn('[App] auth-expired event for stale token, ignoring');
        return;
      }
      console.warn(
        `[App] auth-expired event from: ${source}, rejecting token length=${token.length}`,
      );
      try {
        endSession('auth-expired');
      } catch (err: unknown) {
        console.error('[App] endSession failed:', err);
      }
    };
    syncEvents.on('auth-expired', onAuthExpired);

    // Auth-check jalan PARALEL dengan sync - tidak saling tunggu.
    (async () => {
      try {
        const token = await getToken();
        console.log('[App] Auth token check done:', token ? `Found` : 'NULL');

        if (!token) {
          setAuthenticated(false);
          setRole(null);
        } else {
          const userRole = await getRole();
          if (!userRole) {
            // Token tidak valid atau role tidak ada (legacy). Akhiri sesi
            // tanpa menghapus data lokal.
            console.warn('[App] Token has invalid or missing role - ending session');
            endSession('auth-expired');
          } else {
            // Valid token dan role. Periksa pemilik data lokal:
            // - userId kosong: token tersimpan tapi pemilik tidak terbaca,
            //   sesi diakhiri tanpa menghapus data.
            // - pemilik beda dengan userId: ada data akun lain yang bukan
            //   milik sesi ini, sesi diakhiri tanpa menghapus data.
            // - pemilik kosong: tetapkan userId saat ini sebagai pemilik,
            //   lalu mulai sesi seperti biasa.
            const userId = await getUserId();
            const owner = await getLocalDataOwner();
            if (!userId) {
              console.warn('[App] Token has no userId - ending session');
              endSession('auth-expired');
            } else if (owner !== null && owner !== userId) {
              console.warn('[App] Local data owner differs from token user - ending session');
              endSession('auth-expired');
            } else {
              if (owner === null) {
                await setLocalDataOwner(userId);
              }
              setAuthenticated(true);
              setRole(userRole);
              setTahapPembuka('pendek');
              sessionActiveRef.current = true;
              console.log('[App] User role:', userRole);

              appStateControl.noteSessionStarted();
              beginSyncSession(database);
            }
          }
        }
      } catch (err) {
        console.error('[App] Auth token check failed', err);
        endSession('auth-expired');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
      endSyncSession();
      networkMonitor.stop();
      appStateSubscription.remove();
      syncEvents.off('auth-expired', onAuthExpired);
    };
  }, [appStateControl, endSession]);

  // --- Kick flush dari transisi offline -> online ---
  // Hanya perpindahan 'offline' ke 'online' yang memicu flushNow;
  // perpindahan 'unknown' ke 'online' diurus di tempat lain. Hanya saat
  // ada sesi (sessionActiveRef true), supaya flush tidak dipanggil
  // sebelum login.
  useEffect(() => {
    let cancelled = false;

    const unsubscribe = networkMonitor.subscribe((status) => {
      const prev = prevNetworkStatusRef.current;
      prevNetworkStatusRef.current = status;

      if (prev === 'offline' && status === 'online' && !cancelled && sessionActiveRef.current) {
        console.log('[App] Network offline -> online, triggering flush');
        syncCoordinator.flushNow().catch((err: unknown) => {
          if (!cancelled) {
            console.warn(
              '[App] Post-online flushNow failed (will retry on next tick):',
              err,
            );
          }
        });
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Debug: log when authenticated state changes
  useEffect(() => {
    console.log('[App] authenticated changed to:', authenticated);
    if (authenticated) {
      console.log(
        '[App] User logged in - sinkron dan socket dimulai lewat beginSyncSession',
      );
    }
  }, [authenticated]);

  /**
   * Login success handler.
   *
   * Setelah token tersimpan (oleh form di LayarMasuk, sebelum fungsi ini
   * dipanggil), kita:
   *  1. Decode role dari token
   *  2. Set authenticated=true + role state -> App re-render dengan nav stack sesuai role
   *  3. Mulai sinkron dan kedua socket lewat beginSyncSession().
   *     Pull pertama langsung jalan, tidak perlu menunggu tick 30 detik.
   */
  const handleLoginSuccess = async (): Promise<void> => {
    setLogoutReason(undefined);

    // Decode role from saved token
    const userRole = await getRole();
    if (!userRole) {
      console.warn('[App] Login success but could not decode role from token');
      // Akhiri sesi: token tersimpan tapi role tidak bisa dibaca.
      endSession('auth-expired');
      // Layar Masuk sudah berjalan keluar waktu itu, jadi dipasang ulang
      // supaya formnya kembali.
      setKunciMasuk((nilai) => nilai + 1);
      return;
    }

    setAuthenticated(true);
    setRole(userRole);
    sessionActiveRef.current = true;
    console.log('[App] Login success, user role:', userRole);

    appStateControl.noteSessionStarted();
    beginSyncSession(database);
  };

  /**
   * Keluar untuk customer. Driver memakai lembar dari `useLembarKeluar`.
   *
   * Pemeriksaan data belum terkirim sebelum memutus sesi:
   * - Ada data belum terkirim: tampilkan Alert. Tombol "Keluar"
   *   destructive hanya memanggil endSession('manual'); data tetap
   *   tersimpan supaya bisa dikirim setelah login ulang.
   * - Tidak ada data: endSession('manual'), lalu clearLocalDataForLogout.
   *
   * countUnsentData memakai .catch yang mencatat galat; kalau gagal,
   * sesi tetap diakhiri tanpa menghapus data (konservatif, tidak
   * tahu pasti apakah ada data belum terkirim).
   */
  const handleLogout = (): void => {
    countUnsentData(database)
      .then((unsent) => {
        if (unsent > 0) {
          Alert.alert(
            'Keluar',
            `Masih ada ${unsent} data yang belum terkirim ke server. Data itu tetap tersimpan di HP ini dan baru terkirim setelah Anda masuk lagi dengan akun ini.`,
            [
              { text: 'Batal', style: 'cancel' },
              { text: 'Keluar', style: 'destructive', onPress: () => endSession('manual') },
            ],
          );
        } else {
          endSession('manual');
          clearLocalDataForLogout(database).catch((err: unknown) => {
            console.error('[App] clearLocalDataForLogout failed:', err);
          });
        }
      })
      .catch((err: unknown) => {
        console.error('[App] countUnsentData failed during logout:', err);
        // Tidak tahu apakah ada data belum terkirim. Konservatif:
        // akhiri sesi tanpa menghapus data.
        endSession('manual');
      });
  };

  /**
   * Lembar konfirmasi keluar untuk driver.
   *
   * `useLembarKeluar` dipanggil sebelum pemeriksaan `ready` supaya urutan
   * pemanggilannya sama setiap kali App digambar. Lembarnya hanya dipasang di
   * cabang driver, dan `aktif` hanya bernilai `true` selama sesi driver berjalan.
   */
  const lembarKeluar = useLembarKeluar({
    aktif: authenticated && role === UserRole.DRIVER,
    hitungTertunda: () => countUnsentData(database),
    akhiriSesi: () => endSession('manual'),
    hapusDataLokal: () => clearLocalDataForLogout(database),
  });

  const isi = !ready ? (
    // Layar polos selama cek token, supaya tidak ada kilatan terang.
    <View style={styles.polos} />
  ) : tahapPembuka === 'pendek' ? (
    // Pembuka singkat kalau sesinya masih ada.
    <ThemeProvider name="gelap">
      <Pembuka onSelesai={() => setTahapPembuka('selesai')} />
    </ThemeProvider>
  ) : (
    <DatabaseProvider database={database}>
      <NavigationContainer>
        {!authenticated ? (
          // Layar masuk dan daftar selalu gelap, tidak ikut tema driver.
          <ThemeProvider name="gelap">
            <InitialWindowProvider>
              <LayarMasuk
                key={kunciMasuk}
                denganPembuka={tahapPembuka === 'penuh'}
                onPembukaSelesai={() => setTahapPembuka('selesai')}
                onLoginSuccess={handleLoginSuccess}
                onRegisterSuccess={handleLoginSuccess}
                logoutReason={logoutReason}
              />
            </InitialWindowProvider>
          </ThemeProvider>
        ) : role === UserRole.DRIVER ? (
          // Dua layar yang sedang memudar sama-sama setengah tembus, jadi latar
          // di belakang tumpukan ikut terlihat. Latarnya dibuat sewarna latar
          // layar driver supaya tidak ada kilatan terang.
          <View style={styles.latarDriver}>
            <Stack.Navigator
              screenOptions={{
                headerShown: false,
                // iOS pakai animasi bawaan, jadi gestur geser kembali dari
                // tepi kiri tetap jalan.
                animation: animasiTumpukan(kurangiGerak, Platform.OS),
              }}
            >
              <Stack.Screen name="Orders" options={{ contentStyle: styles.latarLayarDriver }}>
                {() => (
                  <ThemeProvider name={TEMA_DRIVER}>
                    <InitialWindowProvider>
                      <OrdersScreen onLogout={lembarKeluar.buka} />
                    </InitialWindowProvider>
                  </ThemeProvider>
                )}
              </Stack.Screen>
              <Stack.Screen
                name="OrderDetail"
                component={OrderDetailDenganTema}
                options={{ contentStyle: styles.latarLayarDriver }}
              />
              <Stack.Screen
                name="OrderDone"
                component={OrderDoneDenganTema}
                options={{
                  animation: kurangiGerak ? 'none' : 'fade',
                  contentStyle: styles.latarLayarDriver,
                }}
              />
              <Stack.Screen
                name="Chat"
                component={LayarChatDriver}
                options={{ contentStyle: styles.latarLayarDriver }}
              />
              <Stack.Screen
                name="Map"
                component={LayarRute}
                options={{ contentStyle: styles.latarLayarDriver }}
              />
              <Stack.Screen
                name="MapSettings"
                component={LayarPetaOffline}
                options={{
                  animation: animasiLembar(kurangiGerak),
                  contentStyle: styles.latarLayarDriver,
                }}
              />
            </Stack.Navigator>
            <ThemeProvider name={TEMA_DRIVER}>
              <LembarKeluar {...lembarKeluar.lembar} />
            </ThemeProvider>
          </View>
        ) : role === UserRole.CUSTOMER ? (
          <CustomerStack onLogout={handleLogout} />
        ) : (
          // Should not happen - role should be validated in auth check
          // Fallback to loading while redirecting
          <View style={styles.center}>
            <ActivityIndicator size="large" />
          </View>
        )}
      </NavigationContainer>
    </DatabaseProvider>
  );

  return (
    <>
      {/* Bilah status tembus dipasang di akar sejak awal, supaya ukuran layar
          tidak berubah di tengah pembuka; layar lain menimpanya lewat
          ScreenFrame. */}
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* Penyedia area aman di luar semua isi, karena ia menahan anaknya sampai
          inset diketahui dan jeda itu tidak boleh jatuh tepat sebelum
          pembuka. */}
      <SafeAreaProvider>{isi}</SafeAreaProvider>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Layar polos gelap selama cek token di keychain.
  polos: { flex: 1, backgroundColor: themes.gelap.bg },
  // native-stack mewarnai wadah setiap layar dengan latar tema navigasi
  // (abu terang bawaan) dan wadah itu sempat tampil kosong sebelum isi layar
  // tergambar, jadi layar sukses sempat berkilat terang.
  latarLayarDriver: { backgroundColor: themes[TEMA_DRIVER].bg },
  latarDriver: { flex: 1, backgroundColor: themes[TEMA_DRIVER].bg },
});

export default App;