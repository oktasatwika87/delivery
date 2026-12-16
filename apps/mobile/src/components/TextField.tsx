/**
 * Kolom isian teks.
 *
 * Dipakai untuk formulir, misalnya kota tujuan, alamat, atau sandi. Kotaknya
 * berubah warna tepi saat difokus dan kalau ada pesan galat. Kalau isinya
 * sudah benar, tepinya berubah dan muncul tanda centang di kanan isian.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps, TextStyle, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Icon } from '../theme/Icon';
import type { IconName } from '../theme/icons';
import { perTema, useTheme } from '../theme/ThemeProvider';
import { motion, radius, size, space, stroke, type } from '../theme/tokens';
import {
  enterFromAbove,
  fadeOut,
  KONFIGURASI_GERAK,
  standardEasing,
  tandaBenarMasuk,
} from './motion/presets';
import { useInitialWindow } from './motion/InitialWindow';
import { useFieldShake } from './motion/useFieldShake';

const TINGGI_MULTILINE = 88;

/** Masuk pesan galat dari atas. */
const MASUK = enterFromAbove();
/** Keluar pesan galat. */
const KELUAR = fadeOut();
/** Masuk tanda benar: pudar masuk dan skala melompat sekali. */
const MASUK_TANDA = tandaBenarMasuk();

export interface TextFieldRightIcon {
  name: IconName;
  onPress: () => void;
  accessibilityLabel: string;
}

export interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (teks: string) => void;
  placeholder?: string;
  optional?: boolean;
  error?: string;
  prefix?: string;
  multiline?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  secureTextEntry?: boolean;
  rightIcon?: TextFieldRightIcon;
  editable?: boolean;
  /** Kalau true, isinya dianggap benar dan muncul tanda centang. */
  valid?: boolean;
  /** Dipanggil saat kolom ditinggalkan. */
  onBlur?: () => void;
  /** Dipanggil setelah status fokus di dalam dinyalakan. */
  onFocus?: () => void;
  /** Dipanggil tanpa argumen saat tombol kirim papan ketik ditekan. */
  onSubmitEditing?: () => void;
  /** Saran isi otomatis dari keyboard. */
  autoComplete?: TextInputProps['autoComplete'];
  /** Isi yang disimpan keyboard, misalnya nomor telepon. */
  textContentType?: TextInputProps['textContentType'];
  /** Huruf besar otomatis di awal kata. */
  autoCapitalize?: TextInputProps['autoCapitalize'];
  /** Koreksi otomatis. */
  autoCorrect?: TextInputProps['autoCorrect'];
  /** Tombol di keyboard. */
  returnKeyType?: TextInputProps['returnKeyType'];
  /**
   * Kalau false, kolom tidak blur saat dikirim.
   *
   * Ini pengganti submitBehavior yang belum ada di tipe React Native repo ini.
   */
  blurOnSubmit?: TextInputProps['blurOnSubmit'];
  /** Naik setiap kali pengiriman gagal, dipakai untuk menggetarkan kotak. */
  submitCount?: number;
  /**
   * Ukuran kotak isian.
   *
   * Bawaannya 'lg' dengan tinggi kolom besar. 'card' kotaknya lebih pendek,
   * dipakai di form yang kolomnya banyak.
   */
  ukuran?: 'lg' | 'card';
  testID?: string;
}

/** Props yang diteruskan ke TextInput apa adanya kalau pemakai memberi. */
type PropsTeksLain = Pick<
  TextInputProps,
  | 'autoComplete'
  | 'textContentType'
  | 'autoCapitalize'
  | 'autoCorrect'
  | 'returnKeyType'
  | 'blurOnSubmit'
> & {
  onSubmitEditing?: () => void;
};

const gaya = perTema((c) =>
  StyleSheet.create({
    wadah: {
      width: '100%',
    },
    label: {
      ...type.bodySmMedium,
      color: c.textLabel,
      marginBottom: space[2],
    },
    opsional: {
      color: c.textMuted,
    },
    kotak: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: size.controlLg,
      backgroundColor: c.surface,
      borderWidth: stroke.hairline,
      borderColor: c.lineStrong,
      borderRadius: radius.lg,
      paddingHorizontal: space[4],
      gap: space[2],
    },
    kotakNonaktif: {
      backgroundColor: c.bg,
      borderColor: c.line,
    },
    kotakKartu: {
      minHeight: size.controlCard,
    },
    kotakMultiline: {
      alignItems: 'flex-start',
    },
    awalan: {
      ...type.label,
      color: c.textMuted,
    },
    input: {
      ...type.body,
      color: c.text,
      flex: 1,
    },
    inputMultiline: {
      minHeight: TINGGI_MULTILINE,
      textAlignVertical: 'top',
      paddingVertical: space[3],
    },
    tombolIkon: {
      width: size.touch,
      height: size.touch,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kotakTanda: {
      width: size.iconMd,
      height: size.iconMd,
      alignItems: 'center',
      justifyContent: 'center',
    },
    barisGalat: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space[1],
      marginTop: space[2],
    },
    teksGalat: {
      ...type.bodyXs,
      color: c.danger,
      flexShrink: 1,
    },
  }),
);

export const TextField = React.forwardRef<TextInput, TextFieldProps>(function TextField(
  {
    label,
    value,
    onChangeText,
    placeholder,
    optional,
    error,
    prefix,
    multiline,
    keyboardType,
    secureTextEntry,
    rightIcon,
    editable = true,
    valid = false,
    onBlur,
    onFocus,
    onSubmitEditing,
    autoComplete,
    textContentType,
    autoCapitalize,
    autoCorrect,
    returnKeyType,
    blurOnSubmit,
    submitCount,
    ukuran = 'lg',
    testID,
  }: TextFieldProps,
  ref: React.ForwardedRef<TextInput>,
): React.JSX.Element {
  const [fokus, setFokus] = useState(false);
  const dalamJendela = useInitialWindow();
  const { style: gayaGetar, shake } = useFieldShake();
  const submitSebelum = useRef(submitCount);
  const { name, colors } = useTheme();
  const s = gaya[name];

  // Props yang tidak diberi pemakai tidak diteruskan, supaya pemakai lama
  // berperilaku persis seperti sebelumnya.
  const propsLain: PropsTeksLain = {};
  if (autoComplete !== undefined) propsLain.autoComplete = autoComplete;
  if (textContentType !== undefined) propsLain.textContentType = textContentType;
  if (autoCapitalize !== undefined) propsLain.autoCapitalize = autoCapitalize;
  if (autoCorrect !== undefined) propsLain.autoCorrect = autoCorrect;
  if (returnKeyType !== undefined) propsLain.returnKeyType = returnKeyType;
  if (blurOnSubmit !== undefined) propsLain.blurOnSubmit = blurOnSubmit;
  if (onSubmitEditing) propsLain.onSubmitEditing = () => onSubmitEditing();

  // Kotak hanya bergetar waktu pengiriman baru gagal, jadi mengetik tidak
  // membuat kotak bergerak.
  useEffect(() => {
    if (submitSebelum.current === submitCount) {
      return;
    }
    submitSebelum.current = submitCount;
    if (error) {
      shake();
    }
  }, [submitCount, error, shake]);

  // Warna tepi ikut aturan: kolom yang mati selalu paling lemah, lalu galat,
  // lalu fokus, lalu isi yang sudah benar.
  const warnaTepi = !editable
    ? colors.line
    : error
      ? colors.danger
      : fokus
        ? colors.focus
        : valid
          ? colors.info
          : colors.lineStrong;

  // Tepi kotak digerakkan pelan saat warnanya berubah. Selama jendela awal
  // warnanya langsung dipakai, supaya layar yang baru dibuka tidak ramai.
  const gayaTepi = useAnimatedStyle(() => ({
    borderColor: dalamJendela
      ? warnaTepi
      : withTiming(warnaTepi, {
          duration: motion.duration.tepiKolom,
          easing: standardEasing,
          ...KONFIGURASI_GERAK,
        }),
  }));

  const gayaKotak: ViewStyle[] = [s.kotak];
  const gayaInput: TextStyle[] = [s.input];

  if (!editable) {
    gayaKotak.push(s.kotakNonaktif);
  }

  if (ukuran === 'card') {
    gayaKotak.push(s.kotakKartu);
  }

  if (multiline) {
    gayaKotak.push(s.kotakMultiline);
    gayaInput.push(s.inputMultiline);
  }

  // Tanda benar muncul kalau isinya benar, tidak ada galat, dan kolomnya
  // masih bisa diisi.
  const tampilTanda = valid && !error && editable;

  return (
    <View style={s.wadah}>
      <Text style={s.label}>
        {label}
        {optional ? <Text style={s.opsional}> (opsional)</Text> : null}
      </Text>
      <Animated.View style={[...gayaKotak, gayaGetar, gayaTepi]}>
        {prefix ? <Text style={s.awalan}>{prefix}</Text> : null}
        <TextInput
          ref={ref}
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSubtle}
          keyboardType={keyboardType}
          secureTextEntry={secureTextEntry}
          editable={editable}
          multiline={multiline}
          accessibilityLabel={label}
          onFocus={() => {
            setFokus(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFokus(false);
            onBlur?.();
          }}
          style={gayaInput}
          {...propsLain}
        />
        {tampilTanda ? (
          <Animated.View
            testID="tanda-benar"
            entering={dalamJendela ? undefined : MASUK_TANDA}
            exiting={dalamJendela ? undefined : KELUAR}
            style={s.kotakTanda}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            <Icon name="check_circle" size={size.iconMd} color={colors.info} />
          </Animated.View>
        ) : null}
        {rightIcon ? (
          <Pressable
            onPress={rightIcon.onPress}
            accessibilityRole="button"
            accessibilityLabel={rightIcon.accessibilityLabel}
            style={s.tombolIkon}
          >
            <Icon name={rightIcon.name} size={size.iconSm} color={colors.textSubtle} />
          </Pressable>
        ) : null}
      </Animated.View>
      {error ? (
        <Animated.View
          entering={dalamJendela ? undefined : MASUK}
          exiting={dalamJendela ? undefined : KELUAR}
          style={s.barisGalat}
        >
          <Icon name="error" size={size.iconXs} color={colors.danger} />
          <Text style={s.teksGalat}>{error}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
});

TextField.displayName = 'TextField';
