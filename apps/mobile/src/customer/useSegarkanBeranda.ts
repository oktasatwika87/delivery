/**
 * Penyegaran data beranda customer.
 *
 * Beranda mengambil data dari server setiap ada kabar order, setiap socket
 * tersambung lagi, setiap layarnya kelihatan lagi, dan setiap pengguna
 * menarik layarnya untuk menyegarkan. Hook ini menghimpun semua pemicu itu
 * jadi satu tempat.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { ordersSocket, syncCoordinator } from '../sync';

export interface SegarkanBeranda {
  /** True selama pull yang diminta lewat tarik segarkan belum selesai. */
  menyegarkan: boolean;
  /** Dipanggil RefreshControl. */
  segarkan: () => void;
}

export function useSegarkanBeranda(terlihat: boolean): SegarkanBeranda {
  const [menyegarkan, setMenyegarkan] = useState(false);
  /** True selama ada pull yang sedang jalan. */
  const pullJalan = useRef(false);
  /** True kalau ada pull yang menunggu giliran. */
  const pullAntre = useRef(false);
  /** True kalau ada tarik segarkan yang belum selesai. */
  const tarikBelum = useRef(false);
  /** True kalau socket terakhirnya putus. */
  const socketPutus = useRef(false);
  /** True selama hook masih dipakai, jadi state tidak diubah setelah dilepas. */
  const masihDipakai = useRef(true);

  /**
   * Menjalankan rantai pull.
   *
   * Kalau sedang ada pull yang jalan, permintaannya ditumpuk jadi satu
   * pull lagi. Jadi berapa pun permintaan yang masuk, paling banyak satu
   * pull jalan dan satu menunggu.
   */
  const jalankanPull = useCallback(() => {
    if (pullJalan.current) {
      pullAntre.current = true;
      return;
    }
    pullJalan.current = true;
    void (async () => {
      for (;;) {
        try {
          await syncCoordinator.pullNow();
        } catch {
          // Galat pull ditelan, pull berikutnya atau pull periodik yang
          // mencoba lagi.
        }
        pullJalan.current = false;
        if (!pullAntre.current) break;
        pullAntre.current = false;
        pullJalan.current = true;
      }
      // Rantai pull habis, jadi tarik segarkan yang menggantung selesai.
      if (tarikBelum.current) {
        tarikBelum.current = false;
        if (masihDipakai.current) setMenyegarkan(false);
      }
    })();
  }, []);

  /** Meminta pull dari server. */
  const mintaPull = useCallback(() => {
    jalankanPull();
  }, [jalankanPull]);

  /**
   * Tarik segarkan oleh pengguna.
   *
   * Indikatornya menyala selama seluruh rantai pull berjalan, termasuk pull
   * yang antre, jadi layarnya tidak tampak sudah selesai padahal belum.
   */
  const segarkan = useCallback(() => {
    tarikBelum.current = true;
    setMenyegarkan(true);
    jalankanPull();
  }, [jalankanPull]);

  // Langganan dipasang sekali dan dilepas saat hook dibongkar.
  useEffect(() => {
    const lepas = [
      ordersSocket.onOrderAccepted(mintaPull),
      ordersSocket.onOrderRejected(mintaPull),
      ordersSocket.onOrderCancelled(mintaPull),
      ordersSocket.onOrderStatusUpdated(mintaPull),
    ];
    const lepasPutus = ordersSocket.on('disconnect', () => {
      socketPutus.current = true;
    });
    const lepasSambung = ordersSocket.on('connect', () => {
      // Socket yang langsung tersambung tanpa putus sebelumnya tidak perlu
      // pull, karena coordinator sudah menarik data saat sesi mulai.
      if (!socketPutus.current) return;
      socketPutus.current = false;
      mintaPull();
    });

    return () => {
      masihDipakai.current = false;
      lepas.forEach((lepasSatu) => lepasSatu());
      lepasPutus();
      lepasSambung();
    };
  }, [mintaPull]);

  // Layar yang baru kelihatan lagi perlu data terbaru, karena order bisa
  // saja berubah selagi layarnya tersembunyi.
  const terlihatSebelum = useRef(terlihat);
  useEffect(() => {
    const sebelumnya = terlihatSebelum.current;
    terlihatSebelum.current = terlihat;
    if (!sebelumnya && terlihat) mintaPull();
  }, [terlihat, mintaPull]);

  return { menyegarkan, segarkan };
}
