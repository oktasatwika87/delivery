/**
 * Tes hook penyegar beranda customer.
 *
 * Modul sync ditiru supaya bisa memicu kabar dari socket dan mengatur
 * jawaban pull dari server.
 */

import { act, renderHook } from '@testing-library/react-native';

import { useSegarkanBeranda } from './useSegarkanBeranda';

var mockPullNow = jest.fn<Promise<null>, []>();
var mockAcceptedSubscribers: Array<() => void> = [];
var mockRejectedSubscribers: Array<() => void> = [];
var mockCancelledSubscribers: Array<() => void> = [];
var mockStatusSubscribers: Array<() => void> = [];
var mockCodSubscribers: Array<() => void> = [];
var mockConnectSubscribers: Array<() => void> = [];
var mockDisconnectSubscribers: Array<() => void> = [];
var mockLepas = {
  accepted: 0,
  rejected: 0,
  cancelled: 0,
  status: 0,
  connect: 0,
  disconnect: 0,
};
var mockCodPanggil = 0;

jest.mock('../sync', () => ({
  syncCoordinator: {
    pullNow: () => mockPullNow(),
  },
  ordersSocket: {
    onOrderAccepted: (cb: () => void): (() => void) => {
      mockAcceptedSubscribers.push(cb);
      return () => {
        mockLepas.accepted += 1;
      };
    },
    onOrderRejected: (cb: () => void): (() => void) => {
      mockRejectedSubscribers.push(cb);
      return () => {
        mockLepas.rejected += 1;
      };
    },
    onOrderCancelled: (cb: () => void): (() => void) => {
      mockCancelledSubscribers.push(cb);
      return () => {
        mockLepas.cancelled += 1;
      };
    },
    onOrderStatusUpdated: (cb: () => void): (() => void) => {
      mockStatusSubscribers.push(cb);
      return () => {
        mockLepas.status += 1;
      };
    },
    onOrderCodCollected: (cb: () => void): (() => void) => {
      mockCodSubscribers.push(cb);
      mockCodPanggil += 1;
      return () => {
        mockCodSubscribers = mockCodSubscribers.filter((s) => s !== cb);
      };
    },
    on: (event: string, cb: () => void): (() => void) => {
      if (event === 'connect') mockConnectSubscribers.push(cb);
      if (event === 'disconnect') mockDisconnectSubscribers.push(cb);
      return () => {
        if (event === 'connect') mockLepas.connect += 1;
        if (event === 'disconnect') mockLepas.disconnect += 1;
      };
    },
  },
}));

interface Tertunda {
  janji: Promise<null>;
  selesai: () => void;
}

function tertunda(): Tertunda {
  let selesai: () => void = () => {};
  const janji = new Promise<null>((res) => {
    selesai = () => res(null);
  });
  return { janji, selesai };
}

interface TertundaGagal {
  janji: Promise<null>;
  gagal: () => void;
}

function tertundaGagal(): TertundaGagal {
  let gagal: () => void = () => {};
  const janji = new Promise<null>((_res, rej) => {
    gagal = () => rej(new Error('jaringan mati'));
  });
  return { janji, gagal };
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function triggerAccepted(): void {
  mockAcceptedSubscribers.forEach((cb) => cb());
}

function triggerRejected(): void {
  mockRejectedSubscribers.forEach((cb) => cb());
}

function triggerCancelled(): void {
  mockCancelledSubscribers.forEach((cb) => cb());
}

function triggerStatusUpdated(): void {
  mockStatusSubscribers.forEach((cb) => cb());
}

function triggerConnect(): void {
  mockConnectSubscribers.forEach((cb) => cb());
}

function triggerDisconnect(): void {
  mockDisconnectSubscribers.forEach((cb) => cb());
}

describe('useSegarkanBeranda', () => {
  beforeEach(() => {
    mockPullNow.mockReset();
    mockPullNow.mockResolvedValue(null);
    mockAcceptedSubscribers = [];
    mockRejectedSubscribers = [];
    mockCancelledSubscribers = [];
    mockStatusSubscribers = [];
    mockCodSubscribers = [];
    mockConnectSubscribers = [];
    mockDisconnectSubscribers = [];
    mockLepas = {
      accepted: 0,
      rejected: 0,
      cancelled: 0,
      status: 0,
      connect: 0,
      disconnect: 0,
    };
    mockCodPanggil = 0;
  });

  it('kabar accepted memanggil pull sekali', async () => {
    renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      triggerAccepted();
    });

    expect(mockPullNow).toHaveBeenCalledTimes(1);
  });

  it('kabar rejected memanggil pull sekali', async () => {
    renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      triggerRejected();
    });

    expect(mockPullNow).toHaveBeenCalledTimes(1);
  });

  it('kabar cancelled memanggil pull sekali', async () => {
    renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      triggerCancelled();
    });

    expect(mockPullNow).toHaveBeenCalledTimes(1);
  });

  it('kabar status updated memanggil pull sekali', async () => {
    renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      triggerStatusUpdated();
    });

    expect(mockPullNow).toHaveBeenCalledTimes(1);
  });

  it('hook tidak melanggan kabar cod collected', async () => {
    renderHook(() => useSegarkanBeranda(true));
    await flush();

    expect(mockCodPanggil).toBe(0);
    expect(mockCodSubscribers).toHaveLength(0);
  });

  it('tiga kabar selagi pull pertama jalan: total dua kali pull', async () => {
    const lambat = tertunda();
    mockPullNow.mockReturnValueOnce(lambat.janji);

    renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      triggerAccepted();
    });
    expect(mockPullNow).toHaveBeenCalledTimes(1);

    await act(async () => {
      triggerRejected();
      triggerCancelled();
    });
    expect(mockPullNow).toHaveBeenCalledTimes(1);

    await act(async () => {
      lambat.selesai();
    });
    expect(mockPullNow).toHaveBeenCalledTimes(2);
  });

  it('connect tanpa disconnect sebelumnya tidak memanggil pull', async () => {
    renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      triggerConnect();
    });

    expect(mockPullNow).not.toHaveBeenCalled();
  });

  it('disconnect lalu connect memanggil pull sekali', async () => {
    renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      triggerDisconnect();
      triggerConnect();
    });

    expect(mockPullNow).toHaveBeenCalledTimes(1);
  });

  it('terlihat di awal tidak memanggil pull', async () => {
    renderHook(() => useSegarkanBeranda(true));
    await flush();

    expect(mockPullNow).not.toHaveBeenCalled();
  });

  it('dari tidak terlihat ke terlihat memanggil pull sekali', async () => {
    const { rerender } = renderHook(
      ({ tk }: { tk: boolean }) => useSegarkanBeranda(tk),
      { initialProps: { tk: false } },
    );
    await flush();

    await act(async () => {
      rerender({ tk: true });
    });

    expect(mockPullNow).toHaveBeenCalledTimes(1);
  });

  it('dari terlihat ke tidak terlihat tidak memanggil pull', async () => {
    const { rerender } = renderHook(
      ({ tk }: { tk: boolean }) => useSegarkanBeranda(tk),
      { initialProps: { tk: true } },
    );
    await flush();

    await act(async () => {
      rerender({ tk: false });
    });

    expect(mockPullNow).not.toHaveBeenCalled();
  });

  it('segarkan menyalakan indikator sampai pull selesai', async () => {
    const lambat = tertunda();
    mockPullNow.mockReturnValueOnce(lambat.janji);

    const { result } = renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      result.current.segarkan();
    });
    expect(result.current.menyegarkan).toBe(true);

    await act(async () => {
      lambat.selesai();
    });
    expect(result.current.menyegarkan).toBe(false);
  });

  it('indikator mati lagi kalau pull mengembalikan null', async () => {
    const lambat = tertunda();
    mockPullNow.mockReturnValueOnce(lambat.janji);

    const { result } = renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      result.current.segarkan();
    });
    expect(result.current.menyegarkan).toBe(true);

    await act(async () => {
      lambat.selesai();
    });
    expect(result.current.menyegarkan).toBe(false);
  });

  it('indikator mati lagi kalau pull melempar galat', async () => {
    const lambat = tertundaGagal();
    mockPullNow.mockReturnValueOnce(lambat.janji);

    const { result } = renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      result.current.segarkan();
    });
    expect(result.current.menyegarkan).toBe(true);

    await act(async () => {
      lambat.gagal();
    });
    expect(result.current.menyegarkan).toBe(false);
  });

  it('segarkan selagi pull dari kabar jalan: indikator menyala sampai pull antrean beres', async () => {
    const lambatPertama = tertunda();
    const lambatKedua = tertunda();
    mockPullNow
      .mockReturnValueOnce(lambatPertama.janji)
      .mockReturnValueOnce(lambatKedua.janji);

    const { result } = renderHook(() => useSegarkanBeranda(true));
    await flush();

    await act(async () => {
      triggerAccepted();
    });
    expect(mockPullNow).toHaveBeenCalledTimes(1);

    await act(async () => {
      result.current.segarkan();
    });
    expect(result.current.menyegarkan).toBe(true);

    await act(async () => {
      lambatPertama.selesai();
    });
    expect(mockPullNow).toHaveBeenCalledTimes(2);
    expect(result.current.menyegarkan).toBe(true);

    await act(async () => {
      lambatKedua.selesai();
    });
    expect(result.current.menyegarkan).toBe(false);
  });

  it('dilepas: semua langganan dilepas dan pull yang telat tidak mengubah state', async () => {
    const lambat = tertunda();
    mockPullNow.mockReturnValueOnce(lambat.janji);
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const { result, unmount } = renderHook(() => useSegarkanBeranda(true));
      await flush();

      await act(async () => {
        result.current.segarkan();
      });
      expect(result.current.menyegarkan).toBe(true);

      unmount();

      expect(mockLepas.accepted).toBe(1);
      expect(mockLepas.rejected).toBe(1);
      expect(mockLepas.cancelled).toBe(1);
      expect(mockLepas.status).toBe(1);
      expect(mockLepas.connect).toBe(1);
      expect(mockLepas.disconnect).toBe(1);

      await act(async () => {
        lambat.selesai();
      });

      // State tidak berubah lagi, jadi tidak ada peringatan act.
      expect(result.current.menyegarkan).toBe(true);
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});
