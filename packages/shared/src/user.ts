/**
 * Domain: User
 *
 * Role terpisah supaya mobile client bisa render nama driver/customer
 * di layar chat & order tanpa coupling ke auth layer.
 */

export const UserRole = {
  CUSTOMER: 'CUSTOMER',
  DRIVER: 'DRIVER',
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export interface User {
  id: string;
  role: UserRole;
  name: string;
  phone: string;
  version: number;
}

/** Pola nomor HP: diawali 08, lalu 8 sampai 11 angka. */
export const POLA_NOMOR_HP = /^08\d{8,11}$/;

/** Panjang minimal kata sandi, sama dengan aturan backend. */
export const PANJANG_MINIMAL_KATA_SANDI = 8;
