/**
 * Stub minimal untuk react-native, dipakai oleh component test.
 *
 * Kenapa perlu stub ini:
 *   - `react-native` asli di-require oleh MapScreen.tsx untuk StyleSheet,
 *     View, Text, dll.
 *   - `react-native` asli Flow-typed dan komplek; di jest runtime, dia
 *     gagal resolve platform-specific files (../Utilities/Platform.android.js
 *     etc.) karena moduleFileExtensions default tidak include .android.js/.ios.js.
 *   - Untuk component test, kita tidak butuh implementasi native, cukup
 *     stub yang:
 *       1) me-return komponen yang dirender ke JSON tree (untuk query RNTL).
 *       2) StyleSheet.create() jadi pass-through.
 *
 * Komponen yang di-export HARUS mencakup semua yang dipakai oleh:
 *   - MapScreen.tsx: View, Text, TouchableOpacity, ActivityIndicator, Linking,
 *     StyleSheet.
 *   - Komponen di src/components: View, Text, TextInput, Pressable,
 *     ActivityIndicator, StyleSheet.
 *   - @testing-library/react-native (detectHostComponentNames):
 *     View, Text, TextInput, Image, Switch, ScrollView, Modal.
 *     Jika salah satu undefined, RNTL throw "Element type is invalid".
 *
 * TextInput dan View memakai forwardRef supaya kolom isian bisa menyimpan ref
 * ke input dan tes bisa berpindah fokus ke kolom berikutnya.
 * Keyboard dipakai layar untuk menutup papan ketik, jadi dismiss-nya jest.fn.
 *
 * Ini TIDAK override mock yang sudah ada di <rootDir>/src/__mocks__/
 * (e.g. @maplibre/maplibre-react-native, react-native-config, dll).
 *
 * Module ini di-resolve via moduleNameMapper di jest.config.js.
 */

import type { ComponentType, ReactElement, ReactNode, Ref } from 'react';
declare const module: { exports: unknown };

// React di-require tanpa tipe supaya stub ini bebas dari aturan komponen
// asli, seperti yang dipakai file ini sejak awal.
const React = require('react');

// Helpers
function makeComponent(displayName: string) {
  const Component = (props: Record<string, unknown>) => React.createElement(displayName, props, props.children);
  Component.displayName = displayName;
  return Component;
}

// StyleSheet
const StyleSheet = {
  create: (styles: Record<string, unknown>) => styles,
  flatten: (style: unknown) => {
    if (style == null) return undefined;
    if (!Array.isArray(style)) return style;
    return Object.assign({}, ...style.filter(Boolean));
  },
  hairlineWidth: 1,
  absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
};

// useWindowDimensions stub: ukuran jendela dibuat tetap, jadi komponen
// yang butuh tinggi layar bisa diuji tanpa perangkat sungguhan.
const useWindowDimensions = () => ({
  width: 360,
  height: 640,
  scale: 2,
  fontScale: 1,
});

// Components
// View memakai forwardRef, jadi layar bisa menyimpan ref ke elemen View
// dan mengukur posisinya. Ref ke elemen dasar di tes tetap null.
const View = React.forwardRef(function View(
  props: Record<string, unknown>,
  ref: Ref<unknown>,
) {
  return React.createElement('View', { ...props, ref }, props.children);
});
View.displayName = 'View';
const Text = makeComponent('Text');
// TextInput stub menerima ref supaya kolom isian bisa meneruskan ref ke input
// dan tes bisa berpindah fokus ke kolom berikutnya.
// focus dan blur memakai props terbaru, jadi penangan yang berubah setelah
// render pertama tetap terpakai.
const TextInput = React.forwardRef(function TextInput(
  props: Record<string, unknown>,
  ref: Ref<unknown>,
) {
  const { onFocus, onBlur } = props;
  React.useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        if (typeof onFocus === 'function') onFocus();
      },
      blur: () => {
        if (typeof onBlur === 'function') onBlur();
      },
    }),
    [onFocus, onBlur],
  );
  return React.createElement('TextInput', props, props.children);
});
TextInput.displayName = 'TextInput';
const Image = makeComponent('Image');
const Switch = makeComponent('Switch');
// ScrollView stub jadi kelas komponen, karena layar memanggil scrollTo lewat
// ref, dan tes memata-matai ScrollView.prototype.scrollTo.
interface PropsScrollView {
  children?: ReactNode;
  [key: string]: unknown;
}

class ScrollView extends React.Component<PropsScrollView> {
  scrollTo(): void {}

  render() {
    return React.createElement('ScrollView', this.props, this.props.children);
  }
}
ScrollView.displayName = 'ScrollView';
const Modal = makeComponent('Modal');
const TouchableOpacity = makeComponent('TouchableOpacity');

// Pressable stub. Gaya dan isi boleh berupa fungsi yang menerima keadaan
// tekan, jadi dipanggil dengan keadaan tidak ditekan.
interface StateTekan {
  pressed: boolean;
}

type GayaFungsi = (state: StateTekan) => unknown;
type AnakFungsi = (state: StateTekan) => ReactNode;

function adalahGayaFungsi(nilai: unknown): nilai is GayaFungsi {
  return typeof nilai === 'function';
}

function adalahAnakFungsi(nilai: unknown): nilai is AnakFungsi {
  return typeof nilai === 'function';
}

const Pressable = (props: Record<string, unknown>) => {
  const { style, children, ...rest } = props;
  const gaya = adalahGayaFungsi(style) ? style({ pressed: false }) : style;
  const isi = adalahAnakFungsi(children) ? children({ pressed: false }) : children;
  // Tombol nonaktif tidak memanggil aksi, jadi aksinya dikosongkan saja.
  const aksi = rest.disabled === true ? () => {} : rest.onPress;
  return React.createElement('Pressable', { ...rest, onPress: aksi, style: gaya }, isi);
};
Pressable.displayName = 'Pressable';
// SectionList stub, makeComponent() alone only renders props.children, but
// the real SectionList takes no children: it renders `sections` itself via
// renderItem/renderSectionHeader. A dumb passthrough stub silently renders
// NOTHING for every section/item, which made every OrdersScreen.spec.tsx
// assertion on rendered card/badge text pass or fail vacuously regardless of
// actual component state (root cause of the badge test failures, see
// OrdersScreen.spec.tsx "pending action badge" describe block). This stub
// actually walks sections/data and calls renderItem/renderSectionHeader,
// same as the real component would, so RNTL queries can find the output.
function SectionList(props: any) {
  const {
    sections = [],
    renderItem,
    renderSectionHeader,
    keyExtractor,
    ListEmptyComponent,
    ...rest
  } = props;
  const totalItems = sections.reduce(
    (sum: number, section: any) => sum + (section.data ? section.data.length : 0),
    0,
  );
  const children: any[] = [];
  if (totalItems === 0 && ListEmptyComponent) {
    children.push(
      React.isValidElement(ListEmptyComponent)
        ? ListEmptyComponent
        : React.createElement(ListEmptyComponent, { key: 'empty' }),
    );
  } else {
    sections.forEach((section: any, sectionIndex: number) => {
      if (renderSectionHeader) {
        children.push(
          React.createElement(
            React.Fragment,
            { key: `section-header-${sectionIndex}` },
            renderSectionHeader({ section }),
          ),
        );
      }
      (section.data || []).forEach((item: any, itemIndex: number) => {
        const key = keyExtractor
          ? keyExtractor(item, itemIndex)
          : `section-${sectionIndex}-item-${itemIndex}`;
        if (renderItem) {
          children.push(
            React.createElement(
              React.Fragment,
              { key },
              renderItem({ item, index: itemIndex, section }),
            ),
          );
        }
      });
    });
  }
  return React.createElement(View, rest, children);
}
SectionList.displayName = 'SectionList';
const RefreshControl = makeComponent('RefreshControl');
// StatusBar stub: layar Order mengatur warna status bar Android.
const StatusBar = makeComponent('StatusBar');
const Button = (props: any) => {
  const { title, ...rest } = props;
  // Render as Text inside View so getByText can find the title
  return React.createElement(View, rest,
    React.createElement(Text, null, title)
  );
};
Button.displayName = 'Button';
const KeyboardAvoidingView = makeComponent('KeyboardAvoidingView');
// FlatList stub: me-makeComponent() saja tidak cukup karena FlatList
// asli tidak pakai children, tapi render data lewat renderItem.
// Stub ini memanggil renderItem / ListEmptyComponent / ListHeaderComponent /
// ListFooterComponent supaya RNTL bisa query output yang sesungguhnya.
// Dipakai forwardRef supaya layar bisa memanggil scrollToOffset tanpa cast.
interface FlatListProps {
  data?: readonly unknown[];
  renderItem?: (info: { item: unknown; index: number }) => ReactNode;
  keyExtractor?: (item: unknown, index: number) => string;
  ListEmptyComponent?: ReactElement | ComponentType;
  ListHeaderComponent?: ReactElement | ComponentType;
  ListFooterComponent?: ReactElement | ComponentType;
  [key: string]: unknown;
}

/** Metode daftar yang dipakai layar, semuanya tidak melakukan apa-apa. */
interface FlatListMethods {
  scrollToOffset: (params: { offset: number; animated?: boolean }) => void;
  scrollToIndex: (params: { index: number; animated?: boolean }) => void;
  scrollToEnd: (params?: { animated?: boolean }) => void;
}

const FlatList = React.forwardRef(function FlatList(
  props: FlatListProps,
  ref: Ref<FlatListMethods>,
) {
  const {
    data = [],
    renderItem,
    keyExtractor,
    ListEmptyComponent,
    ListHeaderComponent,
    ListFooterComponent,
    ...rest
  } = props;
  React.useImperativeHandle(
    ref,
    () => ({
      scrollToOffset: () => {},
      scrollToIndex: () => {},
      scrollToEnd: () => {},
    }),
    [],
  );
  const children: unknown[] = [];
  if (ListHeaderComponent) {
    children.push(
      React.isValidElement(ListHeaderComponent)
        ? React.cloneElement(ListHeaderComponent, { key: 'list-header' })
        : React.createElement(ListHeaderComponent, { key: 'list-header' }),
    );
  }
  if (data.length === 0 && ListEmptyComponent) {
    children.push(
      React.isValidElement(ListEmptyComponent)
        ? React.cloneElement(ListEmptyComponent, { key: 'list-empty' })
        : React.createElement(ListEmptyComponent, { key: 'list-empty' }),
    );
  } else {
    data.forEach((item: unknown, index: number) => {
      const key = keyExtractor ? keyExtractor(item, index) : `flatlist-item-${index}`;
      if (renderItem) {
        children.push(
          React.createElement(
            React.Fragment,
            { key },
            renderItem({ item, index }),
          ),
        );
      }
    });
  }
  if (ListFooterComponent) {
    children.push(
      React.isValidElement(ListFooterComponent)
        ? React.cloneElement(ListFooterComponent, { key: 'list-footer' })
        : React.createElement(ListFooterComponent, { key: 'list-footer' }),
    );
  }
  return React.createElement(View, rest, children);
});
FlatList.displayName = 'FlatList';

class ActivityIndicator extends React.Component {
  render() {
    return React.createElement('ActivityIndicator', this.props);
  }
}

// Alert stub, dipakai MapSettingsScreen untuk pesan error dan hapus region.
const Alert = {
  alert: jest.fn(),
};

class Linking {
  static openSettings() {
    return Promise.resolve();
  }
  static openURL() {
    return Promise.resolve();
  }
}

// Platform (cukup untuk unit test)
const Platform = {
  OS: 'android',
  select: (obj: Record<string, unknown>) => obj.android || obj.default,
  Version: 35,
};

// unstable_batchedUpdates: di aplikasi beberapa setState digabung jadi satu
// gambar. Di tes cukup memanggil fungsinya langsung, tanpa any.
function unstable_batchedUpdates<T>(fn: (arg?: unknown) => T, arg?: unknown): T {
  return arg === undefined ? fn() : fn(arg);
}

// PermissionsAndroid
const PermissionsAndroid = {
  PERMISSIONS: {
    ACCESS_FINE_LOCATION: 'android.permission.ACCESS_FINE_LOCATION',
    ACCESS_COARSE_LOCATION: 'android.permission.ACCESS_COARSE_LOCATION',
  },
  RESULTS: {
    GRANTED: 'granted',
    DENIED: 'denied',
    NEVER_ASK_AGAIN: 'never_ask_again',
  },
  request: jest.fn().mockResolvedValue('granted'),
  // check dipakai saat app kembali ke depan, buat tahu izin lokasi sudah
  // diberikan lewat Pengaturan atau belum.
  check: jest.fn().mockResolvedValue(false),
};

// AppState stub: dipakai hook yang perlu tahu app di depan atau di latar.
// addEventListener-nya jest.fn supaya tes bisa mengambil pendengarnya dari
// mock.calls dan memanggilnya sendiri.
const AppState = {
  currentState: 'active',
  addEventListener: jest.fn(() => ({ remove: () => {} })),
};

// Keyboard stub: dipakai layar untuk menutup papan ketik sebelum pindah mode.
const Keyboard = {
  dismiss: jest.fn(),
};

// Re-exports minimal
// Untuk hal yang tidak dipakai component ini tapi mungkin di-require
// transitively, kita re-export mock undefined (akan throw kalau dipakai).
const AppRegistry = { registerComponent: () => {} };
const NativeModules = {};
const PixelRatio = { get: () => 2, getFontScale: () => 1 };

module.exports = {
  ActivityIndicator,
  Alert,
  AppRegistry,
  AppState,
  Button,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  NativeModules,
  PermissionsAndroid,
  PixelRatio,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  unstable_batchedUpdates,
  useWindowDimensions,
  View,
};