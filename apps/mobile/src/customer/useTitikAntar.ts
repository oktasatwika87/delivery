/**
 * Titik antar dari GPS.
 *
 * Alurnya: minta izin lokasi, pakai posisi terakhir kalau ada supaya tidak
 * menunggu kiriman pertama, lalu berlangganan posisi baru.
 */

import { useCallback, useEffect, useState } from 'react';

import { locationService, type PermissionStatus } from '../map/location';

/** Fase permintaan izin lokasi. */
export type FaseTitikAntar = 'pending' | PermissionStatus;

/** Posisi yang dipakai jadi titik antar. */
export interface PosisiTitikAntar {
  lat: number;
  lng: number;
}

export interface TitikAntar {
  /** Posisi terakhir yang diketahui, null kalau belum ada. */
  posisi: PosisiTitikAntar | null;
  /** Fase izin lokasi. */
  fase: FaseTitikAntar;
  /** Ulangi alur dari awal. */
  cobaLagi: () => void;
}

export function useTitikAntar(): TitikAntar {
  const [posisi, setPosisi] = useState<PosisiTitikAntar | null>(null);
  const [fase, setFase] = useState<FaseTitikAntar>('pending');
  const [percobaan, setPercobaan] = useState(0);

  useEffect(() => {
    // Pembatalan dan pelepasan langganan sama, jadi layar yang ditutup
    // tidak lagi mengubah state dan tidak meninggalkan langganan hidup.
    let batal = false;
    let lepas: (() => void) | undefined;

    (async () => {
      const status = await locationService.requestPermission();
      if (batal) return;
      setFase(status);

      if (status !== 'granted') {
        return;
      }

      const terakhir = await locationService.getLastKnown();
      if (batal) return;
      if (terakhir) {
        setPosisi({ lat: terakhir.coords.latitude, lng: terakhir.coords.longitude });
      }

      const unsub = await locationService.subscribe((loc) => {
        if (batal) return;
        setPosisi({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      });
      if (batal) {
        // Layar sudah ditutup atau Coba lagi sudah ditekan: lepas lagi.
        unsub();
      } else {
        lepas = unsub;
      }
    })();

    return () => {
      batal = true;
      lepas?.();
    };
  }, [percobaan]);

  const cobaLagi = useCallback(() => {
    // Fase lama dibiarkan sampai hasil yang baru datang, jadi layar tidak
    // berkedip antara ditolak dan mencari.
    setPosisi(null);
    setPercobaan((nilai) => nilai + 1);
  }, []);

  return { posisi, fase, cobaLagi };
}
