/**
 * Acara dari lapisan sinkron untuk layar dan App, misalnya konflik order dan
 * sesi yang berakhir. Satu pemancar untuk seluruh app.
 */

import { PemancarAcara } from './pemancarAcara';

export interface OrderConflictEvent {
  orderId: string;
  reason: 'reassigned' | 'order-status-conflict' | 'rejected-oc' | 'cancelled-by-server';
  serverStatus: string;
  serverChangedAt: string;
  ackReason?: string; // dari server, kalau ada
}

/**
 * Dipancarkan saat server menolak token (HTTP 401 atau socket ditolak).
 * `source` menunjukkan jalur yang mengirim, `token` adalah token yang ditolak
 * server. Penerima bisa mengabaikan event untuk token yang sudah bukan
 * token tersimpan (mis. login ulang sambil ada permintaan lama yang
 * sedang dalam perjalanan).
 */
export interface AuthExpiredEvent {
  source: 'http' | 'orders-socket' | 'chat-socket';
  token: string;
}

type NamaAcara =
  | 'orderConflict'
  | 'orderRejected'
  | 'pendingActionOrphaned'
  | 'pool-refresh'
  | 'auth-expired';

export const syncEvents = new PemancarAcara<NamaAcara>();
