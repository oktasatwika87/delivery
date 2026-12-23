/** Pendengar satu acara. */
export type PendengarAcara<T = unknown> = (data: T) => void;

/**
 * Pemancar acara kecil, dipakai syncEvents dan kedua socket.
 *
 * Ditulis sendiri karena modul 'events' milik Node tidak ada di React Native.
 */
export class PemancarAcara<Nama extends string> {
  private pendengar = new Map<Nama, Set<PendengarAcara>>();

  /** Dengarkan satu acara. Hasilnya fungsi untuk berhenti mendengar. */
  on<T = unknown>(nama: Nama, panggil: PendengarAcara<T>): () => void {
    let kumpulan = this.pendengar.get(nama);
    if (!kumpulan) {
      kumpulan = new Set();
      this.pendengar.set(nama, kumpulan);
    }
    kumpulan.add(panggil as PendengarAcara);
    return () => this.off(nama, panggil);
  }

  /** Berhenti mendengar. Fungsinya harus sama dengan yang dipasang lewat on(). */
  off<T = unknown>(nama: Nama, panggil: PendengarAcara<T>): void {
    this.pendengar.get(nama)?.delete(panggil as PendengarAcara);
  }

  /** Kabari semua pendengar acara ini. */
  emit<T = unknown>(nama: Nama, data: T): void {
    this.pendengar.get(nama)?.forEach((panggil) => panggil(data));
  }
}
