import type { Model } from '@nozbe/watermelondb';

/**
 * Tutup baris yang isinya sudah sama dengan server. Pesan chat yang tidak
 * ditutup ikut dikirim lagi di sinkron berikutnya.
 *
 * Dipanggil paling akhir di dalam prepareUpdate, karena setiap kolom yang
 * diubah sesudahnya menandai baris itu kotor lagi.
 */
export function tandaiTersinkron(baris: Model): void {
  baris._raw._status = 'synced';
  baris._raw._changed = '';
}
