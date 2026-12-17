/**
 * Tes untuk CustomerStack.
 *
 * Tumpukan customer memakai animasi geser dari kanan, dan layar status order
 * didaftarkan lewat komponen tingkat modul dengan tema terang. Tiruan
 * Navigator merekam opsi layar, komponen tiap route, dan fungsi render tiap
 * route, lalu tes memanggil layarnya secara langsung.
 */

// mock-prefix wajib karena diakses dari jest.mock factory (hoisting).
const mockScreenComponents: Record<string, unknown> = {};

// Fokus layar tiruan, supaya tes bisa membuat layar status order berubah dari
// terlihat jadi tidak terlihat.
var mockFokus = true;

/** Opsi layar yang dipakai Navigator. */
interface OpsiNavigator {
  headerShown?: boolean;
  animation?: string;
}

/** Opsi tiap route, supaya tes bisa memeriksa animasi tiap layar. */
interface OpsiRute {
  animation?: string;
}

const mockOpsiNavigator: OpsiNavigator = {};

/** Opsi route yang tercatat, diisi waktu Navigator dirender. */
const mockOpsiRoute: Record<string, OpsiRute> = {};

/** Navigasi yang dipakai layar tumpukan. */
interface NavigasiTumpukan {
  navigate: (nama: string, params?: { roomId?: string }) => void;
  goBack: () => void;
}

/**
 * Props layar tumpukan.
 *
 * Cukup navigasi dan route, jadi layar status order dan layar chat bisa
 * dirender dengan cara yang sama.
 */
interface PropsLayarTumpukan {
  navigation: NavigasiTumpukan;
  route: { params: { orderId?: string; roomId?: string } };
}

/** Props layar status order yang diterima OrderTrackingScreen. */
interface PropsStatusOrder {
  orderId: string;
  terlihat: boolean;
  onBack: () => void;
  onOpenChat: (roomId: string) => void;
}

let mockKomponenStatusOrder: ComponentType<PropsLayarTumpukan> | null = null;

/** Komponen layar chat yang terdaftar di tumpukan. */
let mockKomponenChat: ComponentType<PropsLayarTumpukan> | null = null;

/** Props yang diterima layar chat. */
interface PropsChat {
  roomId: string;
  lawan: 'Driver' | 'Customer';
  onBack: () => void;
}

/** Catatan props dan tema yang diterima layar chat. */
const mockChat: { props: PropsChat | null; namaTema: string | null } = {
  props: null,
  namaTema: null,
};

/** Catatan props dan tema yang diterima layar status order. */
const mockStatusOrder: { props: PropsStatusOrder | null; namaTema: string | null } = {
  props: null,
  namaTema: null,
};

/** Props yang diterima layar beranda. */
interface PropsBeranda {
  onLogout: () => void;
  navigation: unknown;
  terlihat: boolean;
}

/** Catatan props dan tema yang diterima layar beranda. */
const mockBeranda: { props: PropsBeranda | null; namaTema: string | null } = {
  props: null,
  namaTema: null,
};

/** Props yang diterima layar buat order. */
interface PropsBuatOrder {
  onBack: () => void;
  onCreateSuccess: (orderId: string) => void;
}

/** Catatan props dan tema yang diterima layar buat order. */
const mockBuatOrder: { props: PropsBuatOrder | null; namaTema: string | null } = {
  props: null,
  namaTema: null,
};

/** Fungsi render tiap route, dipakai tes untuk merender layarnya. */
const mockRenderRoute: Record<
  string,
  (props: { navigation: unknown }) => ReactElement
> = {};

/** Navigasi tiruan untuk layar beranda. */
const mockNavigasiBeranda = { navigate: jest.fn(), goBack: jest.fn() };

/** Navigasi tiruan untuk layar buat order. */
function navigasiBuatOrder(): {
  navigate: jest.Mock<void, [string]>;
  goBack: jest.Mock<void, []>;
  replace: jest.Mock<void, [string, { orderId: string }]>;
} {
  return { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() };
}

// Simpan referensi ke React untuk dipakai di dalam factory jest.mock
// (yang di-hoist ke atas modul). Nama berawalan `mock` agar boleh diakses.
const mockReact = jest.requireActual<typeof import('react')>('react');

jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({
      children,
      screenOptions,
    }: {
      children: ReactNode;
      screenOptions?: OpsiNavigator;
    }): React.ReactElement => {
      mockOpsiNavigator.headerShown = screenOptions?.headerShown;
      mockOpsiNavigator.animation = screenOptions?.animation;
      return mockReact.createElement(
        mockReact.Fragment,
        null,
        children,
      );
    },
    Screen: ({
      name: routeName,
      component,
      children: renderChildren,
      options,
    }: {
      name: string;
      component?: ComponentType<PropsLayarTumpukan>;
      children?: (props: { navigation: unknown }) => ReactElement;
      options?: OpsiRute;
    }): null => {
      mockOpsiRoute[routeName] = options ?? {};
      if (component !== undefined) {
        mockScreenComponents[routeName] = component;
        if (routeName === 'OrderTracking') {
          mockKomponenStatusOrder = component;
        }
        if (routeName === 'Chat') {
          mockKomponenChat = component;
        }
      }
      if (renderChildren !== undefined) {
        mockRenderRoute[routeName] = renderChildren;
      }
      return null;
    },
  }),
}));

jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: ReactNode }): null => {
    void children;
    return null;
  },
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() }),
  useRoute: () => ({ params: { roomId: 'room-customer-1' } }),
  useIsFocused: () => mockFokus,
}));

jest.mock('react-native-config', () => ({
  default: { API_BASE_URL: 'http://localhost:3000' },
}));

// Layar status order ditiru jadi komponen yang merekam props dan nama tema
// yang berlaku di dalamnya.
jest.mock('./OrderTrackingScreen', () => {
  const tema = jest.requireActual<typeof import('../theme/ThemeProvider')>(
    '../theme/ThemeProvider',
  );
  return {
    OrderTrackingScreen: (props: PropsStatusOrder): null => {
      mockStatusOrder.props = props;
      mockStatusOrder.namaTema = tema.useTheme().name;
      return null;
    },
  };
});

// Layar beranda ditiru dengan cara yang sama, jadi tes bisa memeriksa tema
// dan props yang diteruskan ke layar itu.
jest.mock('./CustomerHomeScreen', () => {
  const tema = jest.requireActual<typeof import('../theme/ThemeProvider')>(
    '../theme/ThemeProvider',
  );
  return {
    CustomerHomeScreen: (props: PropsBeranda): null => {
      mockBeranda.props = props;
      mockBeranda.namaTema = tema.useTheme().name;
      return null;
    },
  };
});

// Layar buat order ditiru dengan cara yang sama, jadi tes bisa memeriksa
// tema dan props yang diteruskan ke layar itu.
jest.mock('./OrderCreateScreen', () => {
  const tema = jest.requireActual<typeof import('../theme/ThemeProvider')>(
    '../theme/ThemeProvider',
  );
  return {
    OrderCreateScreen: (props: PropsBuatOrder): null => {
      mockBuatOrder.props = props;
      mockBuatOrder.namaTema = tema.useTheme().name;
      return null;
    },
  };
});

// Layar chat ditiru jadi komponen yang merekam props dan nama tema yang
// berlaku di dalamnya, sama seperti layar status order. Penanda
// '__marker' dipakai untuk memastikan layarnya memang dari
// '../screens/ChatScreen'.
//
// Penanda didefinisikan DI DALAM factory jest.mock di bawah, bukan sebagai
// variabel top-level, supaya tidak kena TDZ saat jest.mock di-hoist ke atas
// modul oleh transform jest.
jest.mock('../screens/ChatScreen', () => {
  const tema = jest.requireActual<typeof import('../theme/ThemeProvider')>(
    '../theme/ThemeProvider',
  );
  return {
    ChatScreen: Object.assign(
      (props: PropsChat): null => {
        mockChat.props = props;
        mockChat.namaTema = tema.useTheme().name;
        return null;
      },
      { __marker: 'CHATSCREEN_FROM_SCREENS_FOLDER' },
    ),
  };
});

// Penhitung jendela awal, supaya tes bisa tahu berapa kali penyedia jendela
// awal dirender.
const mockJumlahJendela = { dipasang: 0 };

// Jendela awal ditiru jadi pembungkus kosong, karena tes di bawah memeriksa
// route 'Chat' memakai ChatScreen itu sendiri.
jest.mock('../components/motion/InitialWindow', () => ({
  InitialWindowProvider: ({ children }: { children: ReactNode }): ReactNode => {
    mockJumlahJendela.dipasang += 1;
    return children;
  },
  withInitialWindow: (Layar: ComponentType<object>): ComponentType<object> => Layar,
}));

// Impor identitas marker yang sebenarnya, lewat require agar referensi
// sama dengan yang dipakai factory. Pakai helper untuk komparasi.
const mockChatScreenMarkerModule = jest.requireMock<{
  ChatScreen: ((props: PropsChat) => null) & { __marker: string };
}>('../screens/ChatScreen');
const mockChatScreenMarker = mockChatScreenMarkerModule.ChatScreen;

// Stub App.tsx dependencies: kalau navigator salah import dari App.tsx
// (kode lama), ini mencegah module load meledak. Setelah fix, App.tsx
// tidak lagi di-import dari CustomerStack, jadi stub ini tidak relevan.
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: ReactNode }): null => {
    void children;
    return null;
  },
  SafeAreaView: ({ children }: { children: ReactNode }): null => {
    void children;
    return null;
  },
}));

jest.mock('@nozbe/watermelondb/react', () => ({
  DatabaseProvider: ({ children }: { children: ReactNode }): null => {
    void children;
    return null;
  },
  withDatabase: <P,>(Component: ComponentType<P>): ComponentType<P> => Component,
  withObservables: (): ComponentType<unknown> => (): null => null,
}));

jest.mock('@nozbe/watermelondb', () => ({
  Database: class {},
  Q: {
    where: jest.fn().mockReturnValue({ _where: 'test' }),
    sortBy: jest.fn().mockReturnValue({ _sortBy: 'test' }),
  },
}));

// Database singleton di src/db: stub supaya App.tsx yang salah import
// tidak menarik better-sqlite3 di jest (dependency Node-only, tidak relevan
// untuk tes React component).
jest.mock('../db', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn().mockImplementation(async (fn: () => Promise<void>) => fn()),
    batch: jest.fn(),
  },
}));

jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn().mockResolvedValue(false),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}));

jest.mock('../sync', () => ({
  syncCoordinator: {
    start: jest.fn().mockResolvedValue(undefined),
    stop: jest.fn(),
    pullNow: jest.fn().mockResolvedValue(undefined),
    flushNow: jest.fn().mockResolvedValue(undefined),
  },
  ordersSocket: {
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
  },
  syncEvents: {
    on: jest.fn(() => () => {}),
    off: jest.fn(),
    emit: jest.fn(),
  },
}));

jest.mock('../sync/socket', () => ({
  chatSocket: {
    connect: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
    isConnected: true,
  },
}));

jest.mock('../sync/token-storage', () => ({
  getToken: jest.fn().mockResolvedValue(null),
  getRole: jest.fn().mockResolvedValue(null),
  clearToken: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../map/routeSnapshot', () => ({
  routeSnapshotService: {
    runRetentionCleanup: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('../map/networkMonitor', () => ({
  networkMonitor: {
    start: jest.fn(),
    stop: jest.fn(),
    subscribe: jest.fn(() => () => {}),
  },
}));

import type { ComponentType, ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { CustomerStack } from './CustomerStack';
import { TEMA_CUSTOMER } from '../theme/ThemeProvider';

describe('CustomerStack', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockScreenComponents)) {
      delete mockScreenComponents[key];
    }
    for (const key of Object.keys(mockRenderRoute)) {
      delete mockRenderRoute[key];
    }
    mockOpsiNavigator.headerShown = undefined;
    mockOpsiNavigator.animation = undefined;
    for (const key of Object.keys(mockOpsiRoute)) {
      delete mockOpsiRoute[key];
    }
    mockKomponenStatusOrder = null;
    mockKomponenChat = null;
    mockChat.props = null;
    mockChat.namaTema = null;
    mockStatusOrder.props = null;
    mockStatusOrder.namaTema = null;
    mockBeranda.props = null;
    mockBeranda.namaTema = null;
    mockBuatOrder.props = null;
    mockBuatOrder.namaTema = null;
    mockFokus = true;
    mockJumlahJendela.dipasang = 0;
  });

  it('rute chat customer merender layar chat dari src/screens', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const Layar = mockKomponenChat;
    if (Layar === null) throw new Error('layar chat tidak terdaftar');

    const goBack = jest.fn();
    render(
      <Layar
        navigation={{ navigate: jest.fn(), goBack }}
        route={{ params: { roomId: 'room-customer-1' } }}
      />,
    );

    // Layarnya dari src/screens, bukan dari App.tsx.
    expect(mockChatScreenMarker.__marker).toBe('CHATSCREEN_FROM_SCREENS_FOLDER');
    expect(mockChat.namaTema).toBe(TEMA_CUSTOMER);

    const props = mockChat.props;
    if (props === null) throw new Error('layar chat tidak dirender');
    expect(props.roomId).toBe('room-customer-1');
    expect(props.lawan).toBe('Driver');

    props.onBack();
    expect(goBack).toHaveBeenCalled();
  });

  it('rute chat customer memasang jendela awal untuk kerangkanya', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const Layar = mockKomponenChat;
    if (Layar === null) throw new Error('layar chat tidak terdaftar');

    render(
      <Layar
        navigation={{ navigate: jest.fn(), goBack: jest.fn() }}
        route={{ params: { roomId: 'room-customer-1' } }}
      />,
    );

    expect(mockJumlahJendela.dipasang).toBeGreaterThan(0);
  });

  it('tumpukan customer memakai animasi geser dari kanan', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    expect(mockOpsiNavigator.headerShown).toBe(false);
    expect(mockOpsiNavigator.animation).toBe('slide_from_right');
  });

  it('kurangi gerakan mematikan animasi tumpukan customer', () => {
    const spy = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);

    render(<CustomerStack onLogout={jest.fn()} />);

    expect(mockOpsiNavigator.animation).toBe('none');
    spy.mockRestore();
  });

  it('layar status order terdaftar lewat komponen dengan tema terang', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const Layar = mockKomponenStatusOrder;
    if (Layar === null) throw new Error('layar status order tidak terdaftar');

    const navigate = jest.fn();
    const goBack = jest.fn();
    render(
      <Layar
        navigation={{ navigate, goBack }}
        route={{ params: { orderId: 'order-customer-9' } }}
      />,
    );

    expect(mockStatusOrder.namaTema).toBe('terang');
    const props = mockStatusOrder.props;
    if (props === null) throw new Error('layar status order tidak dirender');
    expect(props.orderId).toBe('order-customer-9');

    props.onBack();
    expect(goBack).toHaveBeenCalled();

    props.onOpenChat('x');
    expect(navigate).toHaveBeenCalledWith('Chat', { roomId: 'x' });
  });

  it('layar status order memasang jendela awal untuk kerangkanya', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const Layar = mockKomponenStatusOrder;
    if (Layar === null) throw new Error('layar status order tidak terdaftar');

    render(
      <Layar
        navigation={{ navigate: jest.fn(), goBack: jest.fn() }}
        route={{ params: { orderId: 'order-customer-9' } }}
      />,
    );

    expect(mockJumlahJendela.dipasang).toBeGreaterThan(0);
  });

  it('layar status order tahu kalau sedang terlihat', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const Layar = mockKomponenStatusOrder;
    if (Layar === null) throw new Error('layar status order tidak terdaftar');

    const navigate = jest.fn();
    const goBack = jest.fn();
    const tampilan = render(
      <Layar
        navigation={{ navigate, goBack }}
        route={{ params: { orderId: 'order-customer-9' } }}
      />,
    );

    const props = mockStatusOrder.props;
    if (props === null) throw new Error('layar status order tidak dirender');
    expect(props.terlihat).toBe(true);

    mockFokus = false;
    tampilan.rerender(
      <Layar
        navigation={{ navigate, goBack }}
        route={{ params: { orderId: 'order-customer-9' } }}
      />,
    );

    const propsBaru = mockStatusOrder.props;
    if (propsBaru === null) throw new Error('layar status order tidak dirender');
    expect(propsBaru.terlihat).toBe(false);
  });

  it('beranda customer dirender dengan tema customer di dalam jendela awal', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const renderRoute = mockRenderRoute.CustomerHome;
    if (!renderRoute) throw new Error('rute beranda tidak terdaftar');

    render(renderRoute({ navigation: mockNavigasiBeranda }));

    expect(mockBeranda.namaTema).toBe(TEMA_CUSTOMER);
    expect(mockJumlahJendela.dipasang).toBeGreaterThan(0);
  });

  it('beranda customer tahu kalau sedang terlihat', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const renderRoute = mockRenderRoute.CustomerHome;
    if (!renderRoute) throw new Error('rute beranda tidak terdaftar');

    const tampilan = render(renderRoute({ navigation: mockNavigasiBeranda }));

    const props = mockBeranda.props;
    if (props === null) throw new Error('beranda tidak dirender');
    expect(props.terlihat).toBe(true);

    mockFokus = false;
    tampilan.rerender(renderRoute({ navigation: mockNavigasiBeranda }));

    const propsBaru = mockBeranda.props;
    if (propsBaru === null) throw new Error('beranda tidak dirender');
    expect(propsBaru.terlihat).toBe(false);
  });

  it('beranda customer menerima aksi keluar dari tumpukan', () => {
    const onLogout = jest.fn();
    render(<CustomerStack onLogout={onLogout} />);

    const renderRoute = mockRenderRoute.CustomerHome;
    if (!renderRoute) throw new Error('rute beranda tidak terdaftar');

    render(renderRoute({ navigation: mockNavigasiBeranda }));

    const props = mockBeranda.props;
    if (props === null) throw new Error('beranda tidak dirender');
    expect(props.onLogout).toBe(onLogout);
  });

  it('rute buat order memakai animasi lembar dari bawah', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    expect(mockOpsiRoute.OrderCreate.animation).toBe('slide_from_bottom');
    expect(mockOpsiRoute.CustomerHome.animation).toBeUndefined();
    expect(mockOpsiRoute.OrderTracking.animation).toBeUndefined();
  });

  it('kurangi gerakan mematikan animasi lembar buat order', () => {
    const spy = jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);

    render(<CustomerStack onLogout={jest.fn()} />);

    expect(mockOpsiRoute.OrderCreate.animation).toBe('none');
    spy.mockRestore();
  });

  it('layar buat order dirender dengan tema customer di dalam jendela awal', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const renderRoute = mockRenderRoute.OrderCreate;
    if (!renderRoute) throw new Error('rute buat order tidak terdaftar');

    render(renderRoute({ navigation: navigasiBuatOrder() }));

    expect(mockBuatOrder.namaTema).toBe(TEMA_CUSTOMER);
    expect(mockJumlahJendela.dipasang).toBeGreaterThan(0);
  });

  it('layar buat order menutup diri dengan goBack', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const renderRoute = mockRenderRoute.OrderCreate;
    if (!renderRoute) throw new Error('rute buat order tidak terdaftar');

    const navigasi = navigasiBuatOrder();
    render(renderRoute({ navigation: navigasi }));

    const props = mockBuatOrder.props;
    if (props === null) throw new Error('layar buat order tidak dirender');

    props.onBack();

    expect(navigasi.goBack).toHaveBeenCalled();
  });

  it('layar buat order lanjut ke status order dengan id order', () => {
    render(<CustomerStack onLogout={jest.fn()} />);

    const renderRoute = mockRenderRoute.OrderCreate;
    if (!renderRoute) throw new Error('rute buat order tidak terdaftar');

    const navigasi = navigasiBuatOrder();
    render(renderRoute({ navigation: navigasi }));

    const props = mockBuatOrder.props;
    if (props === null) throw new Error('layar buat order tidak dirender');

    props.onCreateSuccess('order-customer-7');

    expect(navigasi.replace).toHaveBeenCalledWith('OrderTracking', {
      orderId: 'order-customer-7',
    });
  });
});
