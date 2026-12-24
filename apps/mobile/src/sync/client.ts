/**
 * Klien HTTP ke backend. Token dibaca dari sesi tiap kali permintaan dikirim.
 */

import Config from 'react-native-config';
import type { SyncPushPayload, SyncPushResponse, SyncPullResponse } from '@delivery/shared';
import { getCurrentToken } from './session';
import { syncEvents } from './syncEvents';
import type { CreateOrderInput, Order, OrderStatus, Payment } from '@delivery/shared';

/** Base URL API dari .env (react-native-config) */
const API_BASE = Config.API_BASE_URL;

/** Lama menunggu jawaban server sebelum permintaan dibatalkan. */
const BATAS_WAKTU_MS = 8_000;

/**
 * Build fetch options dengan Authorization header jika ada token
 *
 * Setelah fetch, kalau token dikirim dan server menjawab 401, syncEvents
 * memancarkan 'auth-expired' dengan token yang dipakai dan sumber 'http'.
 * Tanpa token: tidak ada event (jadi tidak menggangu saat register/login).
 * Fungsi pemanggil tidak berubah: tetap melempar UnauthorizedError untuk 401,
 * supaya jalur penanganan di koordinator / layar tidak bergeser.
 */
async function fetchWithAuth(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = await getCurrentToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string>),
  };
  const res = await fetch(url, { ...options, headers });
  if (token && res.status === 401) {
    syncEvents.emit('auth-expired', { source: 'http', token });
  }
  return res;
}

/** True kalau request dibatalkan AbortController, misalnya karena habis waktu. */
function adalahBatal(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

/**
 * Batasi satu permintaan 8 detik, supaya app cepat tahu kalau server tidak
 * bisa dihubungi. Habis waktu dicatat di log, lalu dilempar sebagai AbortError.
 *
 * Habis waktu hanya berarti jawabannya tidak sampai. Server bisa saja sudah
 * menyimpan kirimannya.
 */
async function denganBatasWaktu(
  nama: string,
  kirim: (signal: AbortSignal) => Promise<Response>,
  catatan = '',
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), BATAS_WAKTU_MS);

  try {
    return await kirim(controller.signal);
  } catch (err: unknown) {
    if (adalahBatal(err)) {
      console.warn(`[${nama}] Request aborted due to 8s timeout${catatan}`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Permintaan bertoken dengan batas waktu. 401 dilempar sebagai
 * UnauthorizedError. Jawaban lain dikembalikan apa adanya, jadi status selain
 * 2xx tetap diurus pemanggil.
 */
async function mintaBerbatasWaktu(
  nama: string,
  jalur: string,
  opsi: RequestInit = {},
  catatan = '',
): Promise<Response> {
  const res = await denganBatasWaktu(
    nama,
    (signal) => fetchWithAuth(`${API_BASE}${jalur}`, { ...opsi, signal }),
    catatan,
  );
  if (res.status === 401) {
    throw new UnauthorizedError();
  }
  return res;
}

/**
 * Kirim permintaan masuk atau daftar. Token yang tersimpan tidak ikut, jadi
 * 401 di sini tidak dianggap sesi berakhir.
 */
function kirimTanpaToken(nama: string, jalur: string, isi: object): Promise<Response> {
  return denganBatasWaktu(nama, (signal) =>
    fetch(`${API_BASE}${jalur}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(isi),
      signal,
    }),
  );
}

/**
 * Kirim aksi order, pembayaran, atau pesan berisi JSON. Status selain 2xx
 * dilempar sebagai ApiError yang membawa status dan code dari server.
 */
async function kirimAksi<T>(
  nama: string,
  metode: 'POST' | 'PATCH',
  jalur: string,
  isi: object,
): Promise<T> {
  const res = await mintaBerbatasWaktu(nama, jalur, {
    method: metode,
    body: JSON.stringify(isi),
  });
  if (!res.ok) {
    throw await buildApiError(nama, res);
  }
  return res.json() as Promise<T>;
}

/** Habis waktu dibalas acks kosong, supaya barisnya dikirim lagi nanti. */
export async function pushBatch(payload: SyncPushPayload): Promise<SyncPushResponse> {
  let res: Response;
  try {
    res = await mintaBerbatasWaktu(
      'pushBatch',
      '/sync/push',
      { method: 'POST', body: JSON.stringify(payload) },
      ', offline-first continues',
    );
  } catch (err: unknown) {
    if (adalahBatal(err)) {
      return { acks: [], pullDelta: undefined };
    }
    throw err;
  }
  if (!res.ok) throw new Error(`pushBatch failed: ${res.status}`);
  return res.json() as Promise<SyncPushResponse>;
}

/** Habis waktu dibalas tarikan kosong, jadi sinkron lanjut tanpa data baru. */
export async function pullBatch(
  deviceId: string,
  cursor: string | null,
  heldOrderIds: string[] = [],
): Promise<SyncPullResponse> {
  // Build query string manually, URL/URLSearchParams not available in React Native
  let queryString = `deviceId=${encodeURIComponent(deviceId)}`;
  if (cursor) {
    queryString += `&since=${encodeURIComponent(cursor)}`;
  }
  // Daftar id order yang masih dipegang driver di HP, dipakai server untuk
  // melaporkan mana yang sebenarnya sudah bukan milik driver (releasedOrders).
  if (heldOrderIds.length > 0) {
    queryString += `&heldOrderIds=${encodeURIComponent(heldOrderIds.join(','))}`;
  }

  let res: Response;
  try {
    res = await mintaBerbatasWaktu(
      'pullBatch',
      `/sync/pull?${queryString}`,
      {},
      ', offline-first continues',
    );
  } catch (err: unknown) {
    if (adalahBatal(err)) {
      return { nextCursor: null, records: [], serverTime: new Date().toISOString() };
    }
    throw err;
  }
  if (!res.ok) throw new Error(`pullBatch failed: ${res.status}`);
  return res.json() as Promise<SyncPullResponse>;
}

// Auth

export interface LoginResponse {
  token: string;
  user: {
    id: string;
    role: string;
    name: string;
    phone: string;
  };
}

/**
 * Login ke backend.
 *
 * throws InvalidCredentialsError kalau phone/password salah.
 */
export async function login(phone: string, password: string): Promise<LoginResponse> {
  const res = await kirimTanpaToken('login', '/auth/login', { phone, password });

  if (res.status === 401) {
    throw new InvalidCredentialsError('Nomor HP atau kata sandi salah');
  }

  if (!res.ok) {
    throw new Error(`Login failed: ${res.status}`);
  }

  return res.json() as Promise<LoginResponse>;
}

/** Register request payload */
export interface RegisterRequest {
  phone: string;
  password: string;
  name: string;
  role: 'CUSTOMER' | 'DRIVER';
}

/**
 * Register akun baru ke backend.
 *
 * throws RegisterError kalau registration gagal.
 */
export async function register(dto: RegisterRequest): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(dto),
  });

  if (!res.ok) {
    if (res.status === 409) {
      throw new RegisterError('Nomor HP ini sudah terdaftar', 409);
    }
    if (res.status === 400) {
      const isi = await res.text();
      throw new RegisterError(pesanDariJawaban(isi) ?? PESAN_DAFTAR_GAGAL, 400);
    }
    throw new RegisterError(PESAN_DAFTAR_GAGAL, res.status);
  }

  return res.json() as Promise<LoginResponse>;
}

/** Pesan umum waktu pendaftaran gagal dan server tidak memberi tahu sebabnya. */
const PESAN_DAFTAR_GAGAL = 'Pendaftaran gagal. Coba lagi.';

/** Bentuk jawaban server yang mungkin memuat pesan untuk pengguna. */
interface JawabanPesan {
  message?: unknown;
}

/**
 * Penjaga tipe: nilai yang diurai harus objek jawaban, bukan angka atau teks.
 */
function adalahJawabanPesan(nilai: unknown): nilai is JawabanPesan {
  return typeof nilai === 'object' && nilai !== null;
}

/**
 * Penjaga tipe: nilai harus larik.
 */
function adalahLarik(nilai: unknown): nilai is unknown[] {
  return Array.isArray(nilai);
}

/**
 * Urai isi jawaban sebagai JSON. Isi yang bukan JSON menghasilkan null.
 */
function uraiJson(isi: string): unknown {
  try {
    const hasil: unknown = JSON.parse(isi);
    return hasil;
  } catch {
    return null;
  }
}

/**
 * Ambil pesan galat dari isi jawaban server.
 *
 * Isi jawaban dibaca sebagai teks lalu diurai sebagai JSON. Pesannya diambil
 * dari properti `message`: kalau larik, elemen pertamanya yang berupa teks
 * tidak kosong; kalau teks, teksnya sendiri. Kalau tidak ada yang bisa
 * dipakai, hasilnya null supaya pemanggil memakai pesan umum.
 */
function pesanDariJawaban(isi: string): string | null {
  const diurai = uraiJson(isi);

  if (!adalahJawabanPesan(diurai)) {
    return null;
  }

  const pesan = diurai.message;

  if (typeof pesan === 'string') {
    const teks = pesan.trim();
    return teks.length > 0 ? teks : null;
  }

  if (adalahLarik(pesan)) {
    const pertama = pesan[0];
    if (typeof pertama === 'string' && pertama.trim().length > 0) {
      return pertama.trim();
    }
  }

  return null;
}

/** Error yang dilempar saat registration gagal. */
export class RegisterError extends Error {
  /** Status HTTP jawaban server, supaya pemakai bisa membedakan jenis galat. */
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'RegisterError';
    this.status = status;
  }
}

/** Error yang dilempar saat login gagal karena credentials salah. */
export class InvalidCredentialsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidCredentialsError';
  }
}

/** Error yang dilempar saat session expired (bukan wrong credentials). */
export class UnauthorizedError extends Error {
  constructor(message: string = 'Sesi berakhir, silakan login ulang') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Error generic dari API call non-2xx (selain 401 Unauthorized).
 *
 * Field `status` = HTTP status code, `code` = machine-readable code dari
 * backend (mis. `'VERSION_CONFLICT'`), `body` = parsed response body
 * (object kalau JSON, string kalau body plain text).
 *
 * Pesan Error tetap dalam format lama (`<prefix> failed: <status> - <body>`)
 * supaya log existing tetap kebaca. Mobile callers yang butuh branching
 * pakai `err.code` atau `err.status`, JANGAN parse pesan.
 */
export class ApiError extends Error {
  status: number;
  code?: string;
  body?: unknown;

  constructor(message: string, status: number, code?: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/**
 * Parse error response body & build ApiError untuk non-2xx response.
 * Try JSON parse first, fallback ke plain text. Extract field `code`
 * kalau ada di parsed object.
 */
async function buildApiError(prefix: string, res: Response): Promise<ApiError> {
  const rawText = await res.text();
  let body: unknown = rawText;
  let code: string | undefined;

  try {
    const parsed = JSON.parse(rawText);
    body = parsed;
    if (parsed && typeof parsed === 'object' && 'code' in parsed) {
      const codeVal = (parsed as Record<string, unknown>).code;
      if (typeof codeVal === 'string') {
        code = codeVal;
      }
    }
  } catch {
    // body bukan JSON, keep as text
  }

  const bodyStr = typeof body === 'string' ? body : JSON.stringify(body);
  console.error(`[${prefix}] Failed: status=${res.status}, body=${bodyStr}`);
  return new ApiError(
    `${prefix} failed: ${res.status} - ${bodyStr}`,
    res.status,
    code,
    body,
  );
}

export interface AvailableOrderItem {
  orderId: string;
  totalCents: number;
  currency: string;
  itemsCount: number;
  city?: string;
  createdAt: string;
  version: number;
}

export interface FetchAvailableOrdersResult {
  items: AvailableOrderItem[];
  hasMore: boolean;
}

/**
 * Ambil daftar order yang tersedia di driver pool.
 *
 * Timeout dilempar sebagai galat AbortError, bukan hasil kosong. Pemanggil
 * harus tahu kalau daftarnya tidak dapat diambil, supaya daftar pool yang
 * tersimpan tidak ikut terhapus.
 */
export async function fetchAvailableOrders(take?: number): Promise<FetchAvailableOrdersResult> {
  const saring = take === undefined ? '' : `?take=${String(take)}`;
  const res = await mintaBerbatasWaktu('fetchAvailableOrders', `/orders/available${saring}`);
  if (!res.ok) throw new Error(`fetchAvailableOrders failed: ${res.status}`);
  return res.json() as Promise<FetchAvailableOrdersResult>;
}

// Chat

export interface SendMessagePayload {
  /** Client-generated UUID, consistent ID across devices. */
  id: string;
  roomId: string;
  body: string;
  attachment?: Record<string, unknown>;
  clientCreatedAt: string; // ISO string
}

export interface SendMessageResponse {
  id: string;
  roomId: string;
  senderId: string;
  body: string;
  attachment?: Record<string, unknown>;
  status: string;
  clientCreatedAt: string;
  serverCreatedAt: string;
  version: number;
}

/**
 * Kirim pesan chat via REST.
 * Dipanggil setelah pesan dibuat lokal (offline-first, pesan sudah tampil di UI).
 *
 * Id pesan dibuat di HP, jadi pesan yang gagal atau habis waktu di sini aman
 * dikirim lagi oleh sinkron, server tidak mencatatnya dua kali.
 */
export async function sendChatMessage(
  payload: SendMessagePayload
): Promise<SendMessageResponse> {
  return kirimAksi('sendChatMessage', 'POST', '/chat/messages', payload);
}

// Orders

/**
 * Buat order baru.
 * Online-only, gagal langsung throw, tidak ada offline queue.
 */
export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const res = await fetchWithAuth(`${API_BASE}/orders`, {
    method: 'POST',
    body: JSON.stringify(input),
  });

  if (res.status === 401) {
    throw new UnauthorizedError();
  }

  if (!res.ok) {
    const body = await res.text();
    throw new ApiError(`Gagal membuat order: ${res.status} - ${body}`, res.status);
  }

  return res.json() as Promise<Order>;
}

/**
 * Fetch satu order by id.
 * Customer pakai ini untuk initial state di OrderTrackingScreen, backend
 * validate ownership (customer hanya bisa baca order miliknya sendiri,
 * kalau bukan jadi 403 ForbiddenException).
 *
 * Throw pada error, tracking screen harus tau kalau gagal fetch. Customer
 * yang baru saja create order wajib liat status aktualnya.
 */
export async function getOrderById(orderId: string): Promise<Order> {
  const res = await mintaBerbatasWaktu('getOrderById', `/orders/${orderId}`);
  if (!res.ok) throw new Error(`getOrderById failed: ${res.status}`);
  return res.json() as Promise<Order>;
}

// Driver Actions

/**
 * Respons `rejectOrder` dan `cancelOrder`.
 */
export interface DriverActionResponse {
  id: string;
  status: string;
  version: number;
  driverId?: string;
  [key: string]: unknown;
}

/**
 * Driver rejects an assigned order.
 * Order must be in status ASSIGNED.
 */
export async function rejectOrder(orderId: string, version: number): Promise<DriverActionResponse> {
  return kirimAksi('rejectOrder', 'POST', `/orders/${orderId}/reject`, { version });
}

/**
 * Driver cancels order mid-delivery.
 * Order must be in status ASSIGNED, PREPARING, or OUT_FOR_DELIVERY.
 */
export async function cancelOrder(
  orderId: string,
  version: number,
  reason?: string
): Promise<DriverActionResponse> {
  return kirimAksi('cancelOrder', 'POST', `/orders/${orderId}/cancel`, { version, reason });
}

/**
 * Driver accepts a pool order.
 * Order must be in status ASSIGNED with no driver assigned.
 * Returns the full order.
 */
export async function acceptOrder(orderId: string, version: number): Promise<Order> {
  return kirimAksi('acceptOrder', 'POST', `/orders/${orderId}/accept`, { version });
}

/**
 * Customer minta driver lain untuk order yang dipegang driver lama.
 *
 * Server hanya melepas order yang belum dibawa driver (order masih
 * PREPARING) dan kontak terakhir driver sudah lewat batas. Kalau order
 * sudah berubah, server balas 409 dengan kode VERSION_CONFLICT,
 * ORDER_NOT_RELEASABLE, atau DRIVER_STILL_REACHABLE.
 */
export async function requestNewDriver(
  orderId: string,
  version: number,
): Promise<Order> {
  return kirimAksi('requestNewDriver', 'POST', `/orders/${orderId}/request-new-driver`, {
    version,
  });
}

/**
 * Driver collects COD (cash on delivery) for an order.
 * Uses idempotency key to prevent double-collection.
 */
export async function collectCodOrder(
  orderId: string,
  amountCents: number,
  idempotencyKey: string
): Promise<Payment> {
  return kirimAksi('collectCodOrder', 'POST', `/payments/${orderId}/collect-cod`, {
    amountCents,
    idempotencyKey,
  });
}

/**
 * Flag COD as orphaned to server, driver collected COD offline but order
 * was reassigned before sync. Fire-and-forget: network failure here is
 * acceptable because the local `orphaned_needs_review` status is the fallback.
 */
export async function flagOrphanedCod(
  orderId: string,
  amountCents: number,
  idempotencyKey: string
): Promise<void> {
  try {
    const res = await mintaBerbatasWaktu(
      'flagOrphanedCod',
      `/payments/${orderId}/flag-orphaned`,
      { method: 'POST', body: JSON.stringify({ amountCents, idempotencyKey }) },
      ', non-fatal',
    );
    if (!res.ok) {
      const body = await res.text();
      console.warn(`[flagOrphanedCod] Server rejected: status=${res.status}, body=${body}`);
      // Tidak fatal, status yatim di HP tetap jadi pegangan.
    } else {
      console.log(`[flagOrphanedCod] Orphan flagged for order ${orderId}`);
    }
  } catch (err: unknown) {
    // Sengaja tidak dilempar lagi. Habis waktu sudah dicatat di atas.
    if (!adalahBatal(err)) {
      console.warn('[flagOrphanedCod] Network error, non-fatal, local orphan status preserved:', err instanceof Error ? err.message : err);
    }
  }
}

/**
 * Driver updates order status.
 * Transitions: PREPARING -> OUT_FOR_DELIVERY, OUT_FOR_DELIVERY -> DELIVERED.
 */
export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  version: number,
): Promise<Order> {
  return kirimAksi('updateOrderStatus', 'PATCH', `/orders/${orderId}/status`, { status, version });
}
