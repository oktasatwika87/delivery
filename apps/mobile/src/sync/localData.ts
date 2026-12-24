/**
 * Data lokal per akun.
 *
 * DB lokal berisi data dari satu akun pemilik. Akun lain hanya boleh
 * masuk setelah data lokal dibersihkan, dan pembersihan hanya boleh
 * kalau tidak ada data yang belum terkirim.
 *
 * Pemilik disimpan di AsyncStorage dengan kunci `local_data_owner`.
 * Bila pemilik sama dengan akun yang sedang login, sesi langsung aktif.
 * Bila beda atau kosong, ada dua jalur:
 * - Ada data belum terkirim (>0): login ditolak dengan pesan.
 * - Tidak ada data: clearLocalData() + setLocalDataOwner(userId), token
 *   disimpan, sesi aktif.
 *
 * Pesan chat yang sudah mencapai batas percobaan (MAX_SYNC_ATTEMPTS) tidak
 * dihitung, karena tidak akan terkirim lagi otomatis. Dengan sinkron berkala
 * tiap 30 detik, batas itu tercapai sekitar 2,5 menit.
 *
 * COD yatim menahan akun lain hanya selama server belum punya catatannya.
 * Yang sudah dilaporkan tidak menahan, supaya HP-nya tetap bisa dipakai akun
 * lain, tapi tidak ikut dihapus waktu pemiliknya keluar (lihat
 * hitungDataTersisa).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Q } from '@nozbe/watermelondb';
import type { Database, Model } from '@nozbe/watermelondb';
import { STATUS_COD_YATIM, type PendingActionStatus } from '../db/models/PendingActionModel';
import { MAX_SYNC_ATTEMPTS } from './batasPercobaan';
import { saveCursor } from './cursor';
import { saveToken } from './token-storage';

const OWNER_KEY = 'local_data_owner';

export async function getLocalDataOwner(): Promise<string | null> {
  const stored = await AsyncStorage.getItem(OWNER_KEY);
  return stored && stored.length > 0 ? stored : null;
}

export async function setLocalDataOwner(userId: string | null): Promise<void> {
  if (userId === null) {
    await AsyncStorage.removeItem(OWNER_KEY);
  } else {
    await AsyncStorage.setItem(OWNER_KEY, userId);
  }
}

/** Aksi yang belum diterima server, di luar COD yatim. */
const STATUS_BELUM_TERKIRIM: PendingActionStatus[] = ['pending', 'syncing', 'failed'];

/** COD yatim yang catatannya cuma ada di HP ini. */
const STATUS_YATIM_TANPA_CATATAN_SERVER: PendingActionStatus[] = [
  'orphaned_needs_review',
  'orphaned_report_rejected',
];

function hitungAksi(db: Database, status: readonly string[]): Promise<number> {
  return db
    .get('pending_actions')
    .query(Q.where('status', Q.oneOf([...status])))
    .fetchCount();
}

function hitungChatBelumTerkirim(db: Database): Promise<number> {
  return db
    .get('chat_messages')
    .query(
      Q.where('_status', Q.oneOf(['created', 'updated'])),
      Q.where('failed_sync_attempts', Q.lt(MAX_SYNC_ATTEMPTS)),
    )
    .fetchCount();
}

/** Data yang masih penting untuk pemiliknya waktu dia keluar. */
export interface DataTersisa {
  /** Aksi dan pesan yang belum diterima server, tanpa COD yatim. */
  belumTerkirim: number;
  /** COD yatim yang uangnya belum ditandai diserahkan. */
  codYatim: number;
}

/**
 * Hitung data yang tidak boleh hilang waktu driver keluar dari akunnya. COD
 * yatim yang sudah dilaporkan ikut dihitung, karena catatan itu yang
 * mengingatkan driver bahwa uangnya masih dia pegang.
 */
export async function hitungDataTersisa(db: Database): Promise<DataTersisa> {
  const aksi = await hitungAksi(db, STATUS_BELUM_TERKIRIM);
  const chat = await hitungChatBelumTerkirim(db);
  const codYatim = await hitungAksi(db, STATUS_COD_YATIM);
  return { belumTerkirim: aksi + chat, codYatim };
}

/**
 * Hitung data yang menahan akun lain masuk di HP ini.
 *
 * Dihitung:
 * - pending_actions berstatus 'pending', 'syncing', atau 'failed'
 * - COD yatim yang laporannya belum sampai atau ditolak server
 * - chat_messages dengan _status 'created' atau 'updated' dan
 *   failed_sync_attempts < MAX_SYNC_ATTEMPTS
 *
 * Tidak dihitung:
 * - COD yatim yang sudah dilaporkan, karena catatannya sudah ada di server
 * - chat_messages dengan _status 'created'/'updated' tapi sudah
 *   gagal >= MAX_SYNC_ATTEMPTS kali
 * - chat_messages dengan _status 'synced' (sudah terkirim)
 * - order/payment kotor (push order/payment dari app selalu ditolak
 *   server, sehingga tidak relevan untuk pemblokiran login)
 */
export async function countUnsentData(db: Database): Promise<number> {
  const aksi = await hitungAksi(db, [
    ...STATUS_BELUM_TERKIRIM,
    ...STATUS_YATIM_TANPA_CATATAN_SERVER,
  ]);
  return aksi + (await hitungChatBelumTerkirim(db));
}

/**
 * Hapus semua baris di keenam tabel dalam satu database.write
 * berisi satu batch. Semua baris dihapus permanen dengan
 * `prepareDestroyPermanently()`.
 *
 * Dipakai oleh startLocalSession (saat pemilik berubah) dan
 * clearLocalDataForLogout (saat pengguna keluar). Tidak mengubah kursor
 * atau pemilik; tanggung jawab pemanggil.
 */
export async function clearLocalData(db: Database): Promise<void> {
  await db.write(async () => {
    const tables: ReadonlyArray<string> = [
      'users',
      'orders',
      'payments',
      'chat_messages',
      'route_snapshots',
      'pending_actions',
    ];
    const batch: Array<ReturnType<Model['prepareDestroyPermanently']>> = [];
    for (const tableName of tables) {
      const collection = db.get(tableName);
      const rows = await collection.query().fetch();
      for (const row of rows) {
        batch.push(row.prepareDestroyPermanently());
      }
    }
    if (batch.length > 0) {
      await db.batch(...batch);
    }
  });
}

/**
 * Mulai sesi lokal untuk akun baru.
 *
 * - Pemilik sudah cocok: `saveToken(token, userId)`, `{ ok: true }`.
 * - Pemilik beda/kosong, tidak ada data belum terkirim:
 *   berurutan `saveCursor(null)`, `clearLocalData(db)`,
 *   `setLocalDataOwner(userId)`, `saveToken(token, userId)`.
 *   Urutan: kursor dikosongkan sebelum DB dibersihkan (kalau putus
 *   di tengah, pull berikutnya membaca dari awal dan penuh), dan
 *   pemilik baru ditulis setelah DB bersih dan sebelum token (token
 *   akun baru tidak pernah ada bersama data akun lain).
 * - Pemilik beda/kosong, ada data belum terkirim:
 *   `{ ok: false, unsentCount }`. Token TIDAK disimpan sehingga
 *   tidak terjadi percampuran akun.
 */
export type StartLocalSessionResult =
  | { ok: true }
  | { ok: false; unsentCount: number };

export async function startLocalSession(
  token: string,
  userId: string,
  db: Database,
): Promise<StartLocalSessionResult> {
  const currentOwner = await getLocalDataOwner();
  if (currentOwner === userId) {
    await saveToken(token, userId);
    return { ok: true };
  }

  const unsentCount = await countUnsentData(db);
  if (unsentCount > 0) {
    return { ok: false, unsentCount };
  }

  await saveCursor(null);
  await clearLocalData(db);
  await setLocalDataOwner(userId);
  await saveToken(token, userId);
  return { ok: true };
}

/**
 * Bersihkan data lokal saat pengguna keluar dari akun. Berurutan
 * `saveCursor(null)`, `clearLocalData(db)`, `setLocalDataOwner(null)`.
 *
 * Dipakai waktu keluar dari App.tsx, hanya kalau tidak ada data yang belum
 * terkirim. Untuk driver, COD yatim juga menahan (lihat hitungDataTersisa).
 */
export async function clearLocalDataForLogout(db: Database): Promise<void> {
  await saveCursor(null);
  await clearLocalData(db);
  await setLocalDataOwner(null);
}

/**
 * Pesan untuk pengguna saat masuk atau daftar ditolak karena masih ada
 * data yang belum terkirim. Jumlahnya ikut ditampilkan.
 */
export function unsentDataBlockMessage(count: number): string {
  return `HP ini masih menyimpan ${count} data dari akun yang terakhir masuk, dan data itu belum terkirim. Masuk dulu dengan akun itu sampai datanya terkirim, lalu keluar dari akun itu.`;
}