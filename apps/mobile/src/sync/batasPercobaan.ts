/**
 * Batas ack 'rejected' berturut-turut untuk satu pesan chat. Setelah batas
 * ini pesan tidak dikirim lagi dan ditandai FAILED.
 * Push yang habis waktu dan galat jaringan tidak dihitung.
 */
export const MAX_SYNC_ATTEMPTS = 5;
