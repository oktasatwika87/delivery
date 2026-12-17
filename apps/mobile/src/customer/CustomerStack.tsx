/**
 * Customer Navigation Stack.
 *
 * Navigation stack for customer users. Contains screens for:
 * - CustomerHomeScreen
 * - OrderCreateScreen
 * - OrderTrackingScreen
 *
 * This stack is rendered when `role === 'CUSTOMER'` in App.tsx.
 */

import React from 'react';
import { Platform } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { useReducedMotion } from 'react-native-reanimated';

import { CustomerHomeScreen } from './CustomerHomeScreen';
import { OrderCreateScreen } from './OrderCreateScreen';
import { OrderTrackingScreen } from './OrderTrackingScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { InitialWindowProvider } from '../components/motion/InitialWindow';
import { animasiLembar, animasiTumpukan } from '../components/motion/animasiTumpukan';
import { TEMA_CUSTOMER, ThemeProvider } from '../theme/ThemeProvider';

export type CustomerStackParamList = {
  CustomerHome: undefined;
  OrderCreate: undefined;
  OrderTracking: { orderId: string };
  Chat: { roomId: string };
};

const Stack = createNativeStackNavigator<CustomerStackParamList>();

type PropsStatusOrder = NativeStackScreenProps<
  CustomerStackParamList,
  'OrderTracking'
>;

/**
 * Layar status order.
 *
 * Layar ini memakai tema terang, jadi isinya perlu dibungkus sendiri.
 * Kerangka layar mendapat jendela awal dari sini, sejak layar dibuka. Isi
 * layar punya jendela sendiri yang dihitung dari isi pertamanya.
 */
function LayarStatusOrder({
  navigation,
  route,
}: PropsStatusOrder): React.JSX.Element {
  const terlihat = useIsFocused();

  return (
    <ThemeProvider name={TEMA_CUSTOMER}>
      <InitialWindowProvider>
        <OrderTrackingScreen
          orderId={route.params.orderId}
          terlihat={terlihat}
          onBack={() => navigation.goBack()}
          onOpenChat={(roomId) => navigation.navigate('Chat', { roomId })}
        />
      </InitialWindowProvider>
    </ThemeProvider>
  );
}

/**
 * Layar beranda customer.
 *
 * Beranda memakai tema terang, jadi isinya perlu dibungkus sendiri. Kerangka
 * layar mendapat jendela awal dari sini, sejak layar dibuka.
 */
function LayarBeranda({
  navigation,
  onLogout,
}: {
  navigation: NativeStackScreenProps<
    CustomerStackParamList,
    'CustomerHome'
  >['navigation'];
  onLogout: () => void;
}): React.JSX.Element {
  const terlihat = useIsFocused();

  return (
    <ThemeProvider name={TEMA_CUSTOMER}>
      <InitialWindowProvider>
        <CustomerHomeScreen
          onLogout={onLogout}
          navigation={navigation}
          terlihat={terlihat}
        />
      </InitialWindowProvider>
    </ThemeProvider>
  );
}

/**
 * Layar buat order.
 *
 * Layar ini memakai tema terang, jadi isinya perlu dibungkus sendiri.
 * Kerangka layar mendapat jendela awal dari sini, sejak layar dibuka.
 */
function LayarBuatOrder({
  navigation,
}: {
  navigation: NativeStackScreenProps<
    CustomerStackParamList,
    'OrderCreate'
  >['navigation'];
}): React.JSX.Element {
  return (
    <ThemeProvider name={TEMA_CUSTOMER}>
      <InitialWindowProvider>
        <OrderCreateScreen
          onBack={() => navigation.goBack()}
          onCreateSuccess={(orderId) =>
            navigation.replace('OrderTracking', { orderId })
          }
        />
      </InitialWindowProvider>
    </ThemeProvider>
  );
}

/**
 * Layar chat customer.
 *
 * Layar ini memakai tema terang, jadi isinya perlu dibungkus sendiri.
 * Kerangka layar mendapat jendela awal dari sini, sejak layar dibuka.
 */
function LayarChat({
  navigation,
  route,
}: NativeStackScreenProps<CustomerStackParamList, 'Chat'>): React.JSX.Element {
  return (
    <ThemeProvider name={TEMA_CUSTOMER}>
      <InitialWindowProvider>
        <ChatScreen
          roomId={route.params.roomId}
          lawan="Driver"
          onBack={() => navigation.goBack()}
        />
      </InitialWindowProvider>
    </ThemeProvider>
  );
}

interface CustomerStackProps {
  onLogout: () => void;
}

export function CustomerStack({ onLogout }: CustomerStackProps): React.JSX.Element {
  const kurangiGerak = useReducedMotion();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: animasiTumpukan(kurangiGerak, Platform.OS),
      }}
    >
      <Stack.Screen name="CustomerHome">
        {({ navigation }) => (
          <LayarBeranda navigation={navigation} onLogout={onLogout} />
        )}
      </Stack.Screen>
      <Stack.Screen
        name="OrderCreate"
        options={{ animation: animasiLembar(kurangiGerak) }}
      >
        {({ navigation }) => <LayarBuatOrder navigation={navigation} />}
      </Stack.Screen>
      <Stack.Screen name="OrderTracking" component={LayarStatusOrder} />
      <Stack.Screen name="Chat" component={LayarChat} />
    </Stack.Navigator>
  );
}
