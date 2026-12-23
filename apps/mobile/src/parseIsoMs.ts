/**
 * Ubah waktu ISO dari server jadi milidetik. Hasilnya null kalau bukan teks,
 * kosong, atau tidak bisa dibaca.
 */
export function parseIsoMsOrNull(nilai: unknown): number | null {
  if (typeof nilai !== 'string' || nilai.length === 0) return null;
  const ms = Date.parse(nilai);
  return Number.isFinite(ms) ? ms : null;
}
