/**
 * Kartu order.
 *
 * Satu komponen dengan tiga bentuk. Pool untuk order yang tersedia diambil,
 * mine untuk order milik sendiri, dan row untuk baris order di layar
 * customer.
 */

import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OrderStatus } from '@delivery/shared';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Button } from './Button';
import { HelpLine } from './HelpLine';
import { StatusLabel } from './StatusLabel';
import { SyncBadge } from './SyncBadge';
import type { SyncState } from './SyncBadge';
import { Icon } from '../theme/Icon';
import { exitEasing } from './motion/presets';
import { useInitialWindow } from './motion/InitialWindow';
import { perTema, ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { elevation, motion, radius, size, space, stroke, type } from '../theme/tokens';

const TITIK_TENGAH = '\u00b7';
const JARAK_IKON = 6;
// Tebal cincin sorot di sekeliling kartu.
const TEBAL_SOROTAN = 2;

export interface OrderCardPoolProps {
  orderNumber: string;
  timeText: string;
  city: string | null;
  amountText: string;
  onAccept: () => void;
  acceptDisabled?: boolean;
  acceptLoading?: boolean;
  /** Tombolnya sudah centang, artinya order berhasil diterima. */
  acceptSuccess?: boolean;
  acceptHelp?: string;
  onPress?: () => void;
}

export interface OrderCardMineProps {
  orderNumber: string;
  status: OrderStatus;
  statusText: string;
  addressMain: string;
  addressSub?: string;
  syncState?: SyncState;
  amountText: string;
  onPress: () => void;
  timeText?: string;
  /** Kartu ini baru diterima, jadi dikelilingi cincin sorot sekali. */
  highlight?: boolean;
}

export interface OrderCardRowProps {
  orderNumber: string;
  addressMain: string;
  addressSub?: string;
  status: OrderStatus;
  statusText: string;
  amountText: string;
  timeText: string;
  onPress: () => void;
}

export type OrderCardProps =
  | ({ variant: 'pool' } & OrderCardPoolProps)
  | ({ variant: 'mine' } & OrderCardMineProps)
  | ({ variant: 'row' } & OrderCardRowProps);

interface WadahKartuProps {
  onPress?: () => void;
  children: React.ReactNode;
}

const gaya = perTema((c) =>
  StyleSheet.create({
    kartu: {
      backgroundColor: c.surface,
      borderRadius: radius.xl2,
      borderWidth: stroke.hairline,
      borderColor: c.lineCard,
      borderTopColor: c.edgeHighlight,
      padding: space[4],
    },
    atas: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      // Isi baris atas boleh turun ke baris kedua: kalau tidak muat
      // berdampingan, jumlah turun ke bawah dalam ukuran penuh. Jumlah dan
      // label status tidak pernah dikecilkan atau dipotong.
      flexWrap: 'wrap',
      columnGap: space[3],
      rowGap: space[1],
    },
    barisKota: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: JARAK_IKON,
      flexShrink: 1,
    },
    // Kalimat pengganti kota panjang, jadi kolomnya melebar dan kalimatnya
    // bisa dilipat. Kalau ikut aturan kota, jumlah hampir selalu turun ke
    // baris kedua.
    barisKotaKosong: {
      flexBasis: 0,
      flexGrow: 1,
    },
    kota: {
      ...type.titleLg,
      color: c.text,
      flexShrink: 1,
    },
    kotaKosong: {
      ...type.bodyMd,
      color: c.textMuted,
      flexShrink: 1,
    },
    jumlahBesar: {
      ...type.amountLg,
      color: c.text,
      marginLeft: 'auto',
    },
    jumlah: {
      ...type.amount,
      color: c.text,
      marginLeft: 'auto',
    },
    barisOrder: {
      ...type.bodySm,
      color: c.textSubtle,
      marginTop: 4,
    },
    tombol: {
      marginTop: space[4],
    },
    alamat: {
      ...type.titleSm,
      color: c.text,
      marginTop: 12,
    },
    kotaAlamat: {
      ...type.bodySm,
      color: c.textMuted,
      marginTop: 2,
    },
    lencana: {
      marginTop: 12,
    },
    sorotan: {
      position: 'absolute',
      top: -(stroke.hairline + TEBAL_SOROTAN),
      left: -(stroke.hairline + TEBAL_SOROTAN),
      right: -(stroke.hairline + TEBAL_SOROTAN),
      bottom: -(stroke.hairline + TEBAL_SOROTAN),
      borderWidth: TEBAL_SOROTAN,
      borderColor: c.accent,
      borderRadius: radius.xl2 + TEBAL_SOROTAN,
    },
  }),
);

/**
 * Wadah kartu pool. Kalau bisa ditekan, kartu jadi satu tombol, tapi tombol
 * Terima di dalamnya tetap bisa dicapai pembaca layar.
 */
function WadahKartu({ onPress, children }: WadahKartuProps): React.JSX.Element {
  const { name } = useTheme();
  const s = gaya[name];
  // Tema terang pakai elevasi, tema gelap ambil kedalaman dari warnanya.
  const bayangan = name === 'terang' ? { elevation: elevation.card } : null;

  if (!onPress) {
    return <View style={[s.kartu, bayangan]}>{children}</View>;
  }
  return (
    <Pressable onPress={onPress} accessible={false} style={[s.kartu, bayangan]}>
      {children}
    </Pressable>
  );
}

export function OrderCard(props: OrderCardProps): React.JSX.Element {
  if (props.variant === 'pool') {
    return <KartuPool {...props} />;
  }

  if (props.variant === 'mine') {
    return <KartuMine {...props} />;
  }

  // Baris order di layar customer selalu memakai tema terang.
  return (
    <ThemeProvider name="terang">
      <KartuRow {...props} />
    </ThemeProvider>
  );
}

function KartuPool(props: OrderCardPoolProps): React.JSX.Element {
  const { name, colors } = useTheme();
  const s = gaya[name];

  return (
    <WadahKartu onPress={props.onPress}>
      <View style={s.atas} testID="baris-atas">
        <View
          style={[s.barisKota, props.city ? null : s.barisKotaKosong]}
          testID="baris-kota"
        >
          <Icon
            name="location_on"
            size={size.iconMd}
            color={props.city ? colors.info : colors.textSubtle}
          />
          {props.city ? (
            <Text style={s.kota}>{props.city}</Text>
          ) : (
            <Text style={s.kotaKosong}>Alamat tampil setelah order diterima</Text>
          )}
        </View>
        <Text style={s.jumlahBesar}>{props.amountText}</Text>
      </View>
      <Text style={s.barisOrder}>
        {`Order ${props.orderNumber} ${TITIK_TENGAH} ${props.timeText}`}
      </Text>
      <View style={s.tombol}>
        <Button
          title="Terima Order"
          onPress={props.onAccept}
          variant="primary"
          size="card"
          disabled={props.acceptDisabled}
          loading={props.acceptLoading && !props.acceptSuccess}
          success={props.acceptSuccess}
        />
      </View>
      {props.acceptHelp ? <HelpLine text={props.acceptHelp} /> : null}
    </WadahKartu>
  );
}

function KartuMine(props: OrderCardMineProps): React.JSX.Element {
  const { name } = useTheme();
  const s = gaya[name];
  const bayangan = name === 'terang' ? { elevation: elevation.card } : null;
  const dalamJendela = useInitialWindow();

  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      style={[s.kartu, bayangan]}
    >
      {props.highlight && !dalamJendela ? <CincinSorot /> : null}
      <View style={s.atas} testID="baris-atas">
        <StatusLabel status={props.status} label={props.statusText} />
        <Text style={s.jumlah}>{props.amountText}</Text>
      </View>
      <Text style={s.alamat}>{props.addressMain}</Text>
      {props.addressSub ? <Text style={s.kotaAlamat}>{props.addressSub}</Text> : null}
      <Text style={s.barisOrder}>
        {props.timeText
          ? `Order ${props.orderNumber} ${TITIK_TENGAH} ${props.timeText}`
          : `Order ${props.orderNumber}`}
      </Text>
      {/*
        Lencana selalu dipasang, walau aksinya sudah terkirim. Kalau
        lencana dilepas begitu syncState kosong, useHoldDone di dalamnya
        tidak pernah sampai ke fase selesai dan centangnya tidak pernah
        keliatan.
      */}
      <SyncBadge state={props.syncState ?? null} style={s.lencana} />
    </Pressable>
  );
}

/**
 * Cincin sorot di sekeliling kartu.
 *
 * Cincin muncul utuh lalu memudar habis, jadi mata sempat menangkap order
 * baru itu sebelum sorotannya hilang.
 */
function CincinSorot(): React.JSX.Element {
  const { name } = useTheme();
  const s = gaya[name];
  const opasitas = useSharedValue(1);
  const gayaSorot = useAnimatedStyle(() => ({ opacity: opasitas.value }));

  useEffect(() => {
    opasitas.value = withTiming(0, {
      duration: motion.duration.highlight,
      easing: exitEasing,
    });
  }, [opasitas]);

  return (
    <Animated.View
      pointerEvents="none"
      testID="sorotan-kartu"
      style={[s.sorotan, gayaSorot]}
    />
  );
}

function KartuRow(props: OrderCardRowProps): React.JSX.Element {
  const { name } = useTheme();
  const s = gaya[name];
  const bayangan = name === 'terang' ? { elevation: elevation.card } : null;

  return (
    <Pressable
      onPress={props.onPress}
      accessibilityRole="button"
      style={[s.kartu, bayangan]}
    >
      <View style={s.atas} testID="baris-atas">
        <StatusLabel status={props.status} label={props.statusText} peran="customer" />
        <Text style={s.jumlah}>{props.amountText}</Text>
      </View>
      <Text style={s.alamat}>{props.addressMain}</Text>
      {props.addressSub ? <Text style={s.kotaAlamat}>{props.addressSub}</Text> : null}
      <Text style={s.barisOrder}>
        {`Order ${props.orderNumber} ${TITIK_TENGAH} ${props.timeText}`}
      </Text>
    </Pressable>
  );
}
