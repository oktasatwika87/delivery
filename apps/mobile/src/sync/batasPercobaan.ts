/**
 * Batas ack 'rejected' berturut-turut untuk satu baris. Setelah batas ini
 * baris tidak dikirim lagi, dan pesan chat atau payment ditandai FAILED.
 * Push yang habis waktu dan galat jaringan tidak dihitung.
 */
export const MAX_SYNC_ATTEMPTS = 5;
