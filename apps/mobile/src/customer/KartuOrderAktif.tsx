/**
 * Kartu order aktif di kepala beranda.
 *
 * Kartu ini menampilkan order yang sedang berjalan, jadi isinya ringkas:
 * status, alamat, rute, dan jumlah. Seluruh kartunya satu tombol, jadi
 * mengetuknya membuka status order itu.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { OrderStatus } from '@delivery/shared';

import { StatusLabel } from '../components/StatusLabel';
import { TrackRoute } from '../components/TrackRoute';
import type { LangkahRute } from '../components/TrackRoute';
import { Icon } from '../theme/Icon';
import { useTheme } from '../theme/ThemeProvider';
import { radius, size, space, stroke, type } from '../theme/tokens';

const TITIK_TENGAH = '\u00b7';

/**
 * Jeda sebelum motor datang ke titik langkah.
 *
 * Wadahnya sudah masuk lebih dulu, jadi motornya menunggu sebentar sebelum
 * meluncur.
 */
const JEDA_DATANG = 320;

export interface KartuOrderAktifProps {
  orderNumber: string;
  status: OrderStatus;
  statusText: string;
  /** Jalan tujuan. Null berarti alamatnya belum lengkap. */
  street: string | null;
  /** Kota dan kode pos digabung satu spasi. */
  kotaKodePos?: string;
  /** Langkah order di rute. */
  langkah: LangkahRute;
  timeText: string;
  amountText: string;
  /** True kalau motor harus goyang, dipakai selama order dalam perjalanan. */
  goyang?: boolean;
  /** True kalau riak harus berdenyut. */
  denyut?: boolean;
  onPress: () => void;
}

export function KartuOrderAktif({
  orderNumber,
  status,
  statusText,
  street,
  kotaKodePos,
  langkah,
  timeText,
  amountText,
  goyang,
  denyut,
  onPress,
}: KartuOrderAktifProps): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Order aktif, ${statusText}. Buka status order`}
      style={[
        styles.kartu,
        {
          backgroundColor: colors.bg,
          borderColor: colors.lineCard,
          borderTopColor: colors.edgeHighlight,
        },
      ]}
    >
      <View style={styles.atas}>
        <StatusLabel status={status} label={statusText} peran="customer" />
        <Icon name="chevron_right" size={size.iconMd} color={colors.textSubtle} />
      </View>
      <Text style={[styles.jalan, { color: colors.text }]}>
        {street ?? 'Alamat tidak tersedia'}
      </Text>
      {kotaKodePos ? (
        <Text style={[styles.kota, { color: colors.textMuted }]}>{kotaKodePos}</Text>
      ) : null}
      <View style={styles.rute}>
        <TrackRoute
          langkah={langkah}
          goyang={goyang}
          denyut={denyut}
          jedaDatang={JEDA_DATANG}
          cahayaDatang
        />
      </View>
      <View style={styles.bawah}>
        <Text
          testID="baris-order-kartu"
          style={[styles.barisOrder, { color: colors.textSubtle }]}
        >
          {`Order ${orderNumber} ${TITIK_TENGAH} ${timeText}`}
        </Text>
        <Text testID="total-kartu" style={[styles.jumlah, { color: colors.text }]}>
          {amountText}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kartu: {
    marginTop: space[1],
    marginHorizontal: space[4],
    marginBottom: space[4],
    padding: space[4],
    borderRadius: radius.xl2,
    borderWidth: stroke.hairline,
  },
  atas: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  jalan: {
    ...type.titleSm,
    marginTop: space[3],
  },
  kota: {
    ...type.bodySm,
    marginTop: 2,
  },
  rute: {
    marginTop: 10,
  },
  bawah: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  barisOrder: {
    ...type.bodySm,
    flexShrink: 1,
    marginRight: space[3],
  },
  jumlah: {
    ...type.amount,
    flexShrink: 0,
  },
});
