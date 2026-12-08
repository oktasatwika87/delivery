/**
 * Tes validasi DTO auth.
 *
 * Yang diuji: nomor HP saat daftar harus berpola benar, sedangkan nomor HP saat
 * masuk tidak dibatasi formatnya.
 */

import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';

import { LoginDto, RegisterDto } from './auth.dto';

const PESAN_NOMOR_HP = 'Nomor HP diawali 08, 10 sampai 13 angka';

/** Body daftar yang lengkap, nomor HP-nya diganti. */
function bodyDaftar(nomorHp: string): Record<string, unknown> {
  return {
    phone: nomorHp,
    password: 'password123',
    name: 'Budi',
  };
}

/** Galat validasi pada satu properti. */
async function galatDi(
  dto: object,
  properti: string,
): Promise<string[]> {
  const errors = await validate(dto);
  return errors
    .filter((galat) => galat.property === properti)
    .flatMap((galat) => Object.values(galat.constraints ?? {}));
}

describe('RegisterDto', () => {
  test('nomor HP format benar, valid', async () => {
    const dto = plainToInstance(RegisterDto, bodyDaftar('081234567890'));
    const errors = await validate(dto);
    expect(errors.length).toBe(0);
  });

  test('nomor HP pakai spasi, ditolak', async () => {
    const dto = plainToInstance(RegisterDto, bodyDaftar('0812 3456 7890'));
    expect(await galatDi(dto, 'phone')).toContain(PESAN_NOMOR_HP);
  });

  test('nomor HP pakai awalan negara, ditolak', async () => {
    const dto = plainToInstance(RegisterDto, bodyDaftar('+6281234567890'));
    expect(await galatDi(dto, 'phone')).toContain(PESAN_NOMOR_HP);
  });

  test('nomor HP diawali 07, ditolak', async () => {
    const dto = plainToInstance(RegisterDto, bodyDaftar('0712345678'));
    expect(await galatDi(dto, 'phone')).toContain(PESAN_NOMOR_HP);
  });

  test('nomor HP terlalu pendek, ditolak', async () => {
    const dto = plainToInstance(RegisterDto, bodyDaftar('081234567'));
    expect(await galatDi(dto, 'phone')).toContain(PESAN_NOMOR_HP);
  });

  test('nomor HP kosong, ditolak', async () => {
    const dto = plainToInstance(RegisterDto, bodyDaftar(''));
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((galat) => galat.property === 'phone')).toBe(true);
  });
});

describe('LoginDto', () => {
  test('nomor HP format lain tetap boleh untuk masuk', async () => {
    const denganNegara = plainToInstance(LoginDto, {
      phone: '+6281234567890',
      password: 'password123',
    });
    const denganSpasi = plainToInstance(LoginDto, {
      phone: '0812 3456 7890',
      password: 'password123',
    });

    expect((await validate(denganNegara)).length).toBe(0);
    expect((await validate(denganSpasi)).length).toBe(0);
  });
});
