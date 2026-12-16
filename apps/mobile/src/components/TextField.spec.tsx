/**
 * Tes komponen TextField.
 *
 * Kotak isinya dicek lewat style kotak yang membungkus input.
 */

import React from 'react';
import { StyleSheet, type TextInput } from 'react-native';
import { act, fireEvent, render, type RenderResult } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';

import { TextField } from './TextField';
import { Icon } from '../theme/Icon';
import { InitialWindowProvider } from './motion/InitialWindow';
import { standardEasing } from './motion/presets';
import { motion, size, themes } from '../theme/tokens';

const mockShake = jest.fn();

jest.mock('./motion/useFieldShake', () => ({
  useFieldShake: () => ({ style: {}, shake: mockShake }),
}));

/** Ikon tanda benar yang ada di dalam kotak isian. */
function cariTandaBenar(hasil: RenderResult) {
  return hasil.UNSAFE_queryAllByType(Icon).filter((i) => i.props.name === 'check_circle');
}

describe('TextField', () => {
  beforeEach(() => {
    mockShake.mockClear();
  });

  it('label tampil', () => {
    const { getByText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} />,
    );
    expect(getByText('Kota')).toBeTruthy();
  });

  it('penanda opsional tampil kalau isinya opsional', () => {
    const { getByText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} optional />,
    );
    expect(getByText('(opsional)')).toBeTruthy();
  });

  it('input ditemukan lewat labelnya dan mengetik memanggil onChangeText', () => {
    const onChangeText = jest.fn();
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={onChangeText} />,
    );
    fireEvent.changeText(getByLabelText('Kota'), 'Bandung');
    expect(onChangeText).toHaveBeenCalledWith('Bandung');
  });

  it('kotak memakai tinggi, sudut, dan padding versi 2', () => {
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} />,
    );
    const gaya = StyleSheet.flatten(getByLabelText('Kota').parent.parent.props.style);
    expect(gaya.minHeight).toBe(56);
    expect(gaya.borderRadius).toBe(12);
    expect(gaya.paddingHorizontal).toBe(16);
    expect(gaya.borderWidth).toBe(1);
    expect(gaya.backgroundColor).toBe(themes.gelap.surface);
  });

  it('ukuran bawaan memakai tinggi kotak besar', () => {
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} />,
    );
    const gaya = StyleSheet.flatten(getByLabelText('Kota').parent.parent.props.style);
    expect(gaya.minHeight).toBe(size.controlLg);
  });

  it('ukuran card memakai tinggi kotak kartu', () => {
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} ukuran="card" />,
    );
    const gaya = StyleSheet.flatten(getByLabelText('Kota').parent.parent.props.style);
    expect(gaya.minHeight).toBe(size.controlCard);
  });

  it('label memakai warna label tema', () => {
    const { getByText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} />,
    );
    expect(StyleSheet.flatten(getByText('Kota').props.style).color).toBe(
      themes.gelap.textLabel,
    );
  });

  it('fokus membuat tepi kotak jadi warna fokus', () => {
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} />,
    );
    fireEvent(getByLabelText('Kota'), 'focus');
    const gaya = StyleSheet.flatten(getByLabelText('Kota').parent.parent.props.style);
    expect(gaya.borderColor).toBe(themes.gelap.focus);
  });

  it('pesan galat tampil dan tepi kotak jadi warna galat', () => {
    const { getByText, getByLabelText } = render(
      <TextField
        label="Kota"
        value=""
        onChangeText={() => {}}
        error="Kota wajib diisi"
      />,
    );
    expect(getByText('Kota wajib diisi')).toBeTruthy();
    const gaya = StyleSheet.flatten(getByLabelText('Kota').parent.parent.props.style);
    expect(gaya.borderColor).toBe(themes.gelap.danger);
  });

  it('awalan tampil di dalam kotak', () => {
    const { getByText } = render(
      <TextField label="Harga" value="" onChangeText={() => {}} prefix="Rp" />,
    );
    expect(getByText('Rp')).toBeTruthy();
  });

  it('tekan ikon kanan memanggil aksinya', () => {
    const onPress = jest.fn();
    const { getByLabelText } = render(
      <TextField
        label="Sandi"
        value=""
        onChangeText={() => {}}
        rightIcon={{ name: 'visibility', onPress, accessibilityLabel: 'Lihat sandi' }}
      />,
    );
    fireEvent.press(getByLabelText('Lihat sandi'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('tombol ikon kanan berukuran 48', () => {
    const { getByLabelText } = render(
      <TextField
        label="Sandi"
        value=""
        onChangeText={() => {}}
        rightIcon={{ name: 'visibility', onPress: () => {}, accessibilityLabel: 'Lihat sandi' }}
      />,
    );
    const gaya = StyleSheet.flatten(getByLabelText('Lihat sandi').props.style);
    expect(gaya.width).toBe(48);
    expect(gaya.height).toBe(48);
  });

  it('kotak yang tidak bisa diisi memakai warna latar dan garis tipis', () => {
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} editable={false} />,
    );
    const gaya = StyleSheet.flatten(getByLabelText('Kota').parent.parent.props.style);
    expect(gaya.backgroundColor).toBe(themes.gelap.bg);
    expect(gaya.borderColor).toBe(themes.gelap.line);
  });

  it('submitCount naik bersama galat membuat kotak bergetar', () => {
    const { rerender } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} submitCount={0} />,
    );

    rerender(
      <TextField
        label="Kota"
        value=""
        onChangeText={() => {}}
        error="Kota wajib diisi"
        submitCount={1}
      />,
    );

    expect(mockShake).toHaveBeenCalledTimes(1);
  });

  it('kotak yang dipasang dengan galat tidak bergetar', () => {
    render(
      <TextField
        label="Kota"
        value=""
        onChangeText={() => {}}
        error="Kota wajib diisi"
        submitCount={1}
      />,
    );

    expect(mockShake).not.toHaveBeenCalled();
  });

  it('mengetik tidak membuat kotak bergetar', () => {
    const { getByLabelText, rerender } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} submitCount={0} />,
    );

    rerender(
      <TextField label="Kota" value="Bandung" onChangeText={() => {}} submitCount={0} />,
    );
    fireEvent.changeText(getByLabelText('Kota'), 'Bandung');

    expect(mockShake).not.toHaveBeenCalled();
  });

  it('submitCount naik tanpa galat tidak membuat kotak bergetar', () => {
    const { rerender } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} submitCount={0} />,
    );

    rerender(
      <TextField label="Kota" value="" onChangeText={() => {}} submitCount={1} />,
    );

    expect(mockShake).not.toHaveBeenCalled();
  });

  it('meninggalkan kolom memanggil onBlur', () => {
    const onBlur = jest.fn();
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} onBlur={onBlur} />,
    );

    fireEvent(getByLabelText('Kota'), 'blur');

    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('tanda benar tampil kalau isinya valid', () => {
    const hasil = render(
      <TextField label="Kota" value="Bandung" onChangeText={() => {}} valid />,
    );

    expect(cariTandaBenar(hasil)).toHaveLength(1);
  });

  it('tanda benar memakai warna info dan ukuran icon md', () => {
    const hasil = render(
      <TextField label="Kota" value="Bandung" onChangeText={() => {}} valid />,
    );

    const tanda = cariTandaBenar(hasil)[0];
    expect(tanda.props.color).toBe(themes.gelap.info);
    expect(tanda.props.size).toBe(size.iconMd);
  });

  it('tanda benar tidak tampil kalau ada galat', () => {
    const hasil = render(
      <TextField
        label="Kota"
        value="Bandung"
        onChangeText={() => {}}
        valid
        error="Kota wajib diisi"
      />,
    );

    expect(cariTandaBenar(hasil)).toHaveLength(0);
  });

  it('tanda benar tidak tampil kalau kolomnya tidak bisa diisi', () => {
    const hasil = render(
      <TextField
        label="Kota"
        value="Bandung"
        onChangeText={() => {}}
        valid
        editable={false}
      />,
    );

    expect(cariTandaBenar(hasil)).toHaveLength(0);
  });

  it('tanda benar muncul sebelum ikon kanan', () => {
    const hasil = render(
      <TextField
        label="Sandi"
        value="rahasia123"
        onChangeText={() => {}}
        valid
        rightIcon={{
          name: 'visibility',
          onPress: () => {},
          accessibilityLabel: 'Lihat sandi',
        }}
      />,
    );

    const nama = hasil.UNSAFE_getAllByType(Icon).map((i) => i.props.name);
    expect(nama).toEqual(['check_circle', 'visibility']);
  });

  it('tanda benar disembunyikan dari pembaca layar', () => {
    const { getByTestId } = render(
      <TextField label="Kota" value="Bandung" onChangeText={() => {}} valid />,
    );

    const tanda = getByTestId('tanda-benar', { includeHiddenElements: true });
    expect(tanda.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(tanda.props.accessible).toBe(false);
  });

  it('tepi kotak bergerak memakai durasi tepiKolom dan kurva standard', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { getByLabelText } = render(
        <TextField label="Kota" value="" onChangeText={() => {}} />,
      );
      timing.mockClear();

      fireEvent(getByLabelText('Kota'), 'focus');

      expect(timing).toHaveBeenCalledWith(
        themes.gelap.focus,
        expect.objectContaining({
          duration: motion.duration.tepiKolom,
          easing: standardEasing,
        }),
      );
    } finally {
      timing.mockRestore();
    }
  });

  it('warna tepi dipakai langsung selama jendela awal', () => {
    const timing = jest.spyOn(reanimated, 'withTiming');

    try {
      const { getByLabelText } = render(
        <InitialWindowProvider>
          <TextField label="Kota" value="" onChangeText={() => {}} />
        </InitialWindowProvider>,
      );

      fireEvent(getByLabelText('Kota'), 'focus');

      expect(timing).not.toHaveBeenCalled();
      const gaya = StyleSheet.flatten(getByLabelText('Kota').parent.parent.props.style);
      expect(gaya.borderColor).toBe(themes.gelap.focus);
    } finally {
      timing.mockRestore();
    }
  });
});

describe('kolom isian bisa lanjut ke kolom berikutnya', () => {
  it('ref yang diberikan terisi setelah render dan punya fungsi focus', () => {
    const ref = React.createRef<TextInput>();

    render(<TextField ref={ref} label="Kota" value="" onChangeText={() => {}} />);

    expect(ref.current).not.toBeNull();
    expect(typeof ref.current?.focus).toBe('function');
  });

  it('props papan ketik sampai ke props input', () => {
    const { getByLabelText } = render(
      <TextField
        label="Kota"
        value=""
        onChangeText={() => {}}
        autoComplete="tel"
        textContentType="telephoneNumber"
        autoCapitalize="words"
        returnKeyType="next"
        blurOnSubmit={false}
      />,
    );

    const props = getByLabelText('Kota').props;
    expect(props.autoComplete).toBe('tel');
    expect(props.textContentType).toBe('telephoneNumber');
    expect(props.autoCapitalize).toBe('words');
    expect(props.returnKeyType).toBe('next');
    expect(props.blurOnSubmit).toBe(false);
  });

  it('prop yang tidak dipakai tidak diteruskan ke input', () => {
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} />,
    );

    const props = getByLabelText('Kota').props;
    expect(props.autoComplete).toBeUndefined();
    expect(props.textContentType).toBeUndefined();
    expect(props.autoCapitalize).toBeUndefined();
    expect(props.returnKeyType).toBeUndefined();
    expect(props.blurOnSubmit).toBeUndefined();
    expect(props.onSubmitEditing).toBeUndefined();
  });

  it('peristiwa submitEditing memanggil onSubmitEditing sekali tanpa argumen', () => {
    const onSubmitEditing = jest.fn();
    const { getByLabelText } = render(
      <TextField
        label="Kota"
        value=""
        onChangeText={() => {}}
        onSubmitEditing={onSubmitEditing}
      />,
    );

    fireEvent(getByLabelText('Kota'), 'submitEditing');

    expect(onSubmitEditing).toHaveBeenCalledTimes(1);
    expect(onSubmitEditing).toHaveBeenCalledWith();
  });

  it('fokus memanggil onFocus sekali dan tepi tetap berwarna fokus', () => {
    const onFocus = jest.fn();
    const { getByLabelText } = render(
      <TextField label="Kota" value="" onChangeText={() => {}} onFocus={onFocus} />,
    );

    fireEvent(getByLabelText('Kota'), 'focus');

    expect(onFocus).toHaveBeenCalledTimes(1);
    const gaya = StyleSheet.flatten(getByLabelText('Kota').parent.parent.props.style);
    expect(gaya.borderColor).toBe(themes.gelap.focus);
  });

  it('fokus lewat ref memakai onFocus terbaru', () => {
    const onFocusLama = jest.fn();
    const onFocusBaru = jest.fn();
    const ref = React.createRef<TextInput>();

    const { rerender } = render(
      <TextField
        ref={ref}
        label="Kota"
        value=""
        onChangeText={() => {}}
        onFocus={onFocusLama}
      />,
    );

    rerender(
      <TextField
        ref={ref}
        label="Kota"
        value=""
        onChangeText={() => {}}
        onFocus={onFocusBaru}
      />,
    );

    act(() => {
      ref.current?.focus();
    });

    expect(onFocusBaru).toHaveBeenCalledTimes(1);
    expect(onFocusLama).not.toHaveBeenCalled();
  });

  it('blur lewat ref memakai onBlur terbaru', () => {
    const onBlurLama = jest.fn();
    const onBlurBaru = jest.fn();
    const ref = React.createRef<TextInput>();

    const { rerender } = render(
      <TextField
        ref={ref}
        label="Kota"
        value=""
        onChangeText={() => {}}
        onBlur={onBlurLama}
      />,
    );

    rerender(
      <TextField
        ref={ref}
        label="Kota"
        value=""
        onChangeText={() => {}}
        onBlur={onBlurBaru}
      />,
    );

    act(() => {
      ref.current?.blur();
    });

    expect(onBlurBaru).toHaveBeenCalledTimes(1);
    expect(onBlurLama).not.toHaveBeenCalled();
  });
});
