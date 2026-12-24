/**
 * Tes COD yatim di detail order: keterangan sampai mana laporannya.
 *
 * Layar asli di atas database Loki asli. Yang ditiru cuma jaringan, navigasi,
 * dan modul native.
 */

import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel } from '../db/models/PendingActionModel';
import { OrderDetailScreen } from './OrderDetailScreen';

jest.mock('../map/networkMonitor', () => ({
  networkMonitor: { getStatus: () => 'online', subscribe: () => () => {} },
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() }),
  useRoute: () => ({ params: { orderId: 'order-1' } }),
}));
jest.mock('../sync/session', () => ({
  getCurrentUserId: jest.fn().mockResolvedValue('driver-1'),
  getCurrentToken: jest.fn().mockResolvedValue(null),
}));
jest.mock('../haptics', () => ({ hapticDelivered: jest.fn() }));
jest.mock('../db', () => ({ database: {} })); // adapter SQLite tidak bisa dimuat di Jest.
jest.mock('@nozbe/watermelondb/react', () => ({ withDatabase: (C: unknown) => C }));

let db: Database;

beforeEach(async () => {
  db = new Database({
    adapter: new LokiJSAdapter({
      schema,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      onSetUpError: (e: Error) => {
        throw e;
      },
    }),
    modelClasses: [OrderModel, PaymentModel, PendingActionModel],
  });
  await db.write(async () => {
    await db.batch(
      db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({
        id: 'order-1',
        _status: 'synced',
        _changed: '',
        driver_id: null,
        status: 'OUT_FOR_DELIVERY',
        items_json: '[]',
        address_json: '{}',
        total_cents: 5000,
        currency: 'IDR',
        server_version: 3,
        last_conflict_reason: 'released',
        last_conflict_at: Date.now() - 60_000,
        created_at: 1_600_000_000_000,
        updated_at: 1_600_000_000_000,
      }),
    );
  });
});

async function isiCod(status: string): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<PendingActionModel>('pending_actions').prepareCreateFromDirtyRaw({
        id: 'aksi-cod',
        _status: 'synced',
        _changed: '',
        action_type: 'collect_cod',
        target_order_id: 'order-1',
        payload_json: '{"amountCents":5000}',
        status,
        created_at: Date.now(),
        updated_at: Date.now(),
      }),
    );
  });
}

// Beri waktu tulisan database dan kiriman ulangnya selesai.
async function tunggu(): Promise<void> {
  await act(async () => {
    await new Promise((selesai) => setTimeout(selesai, 30));
  });
}

async function bukaLayar() {
  const layar = render(
    <OrderDetailScreen
      {...({ database: db } as React.ComponentProps<typeof OrderDetailScreen>)}
    />,
  );
  await waitFor(() => expect(layar.getByTestId('isi-detail')).toBeTruthy());
  await tunggu();
  return layar;
}

test.each([
  ['orphaned_needs_review', /belum sampai ke server dan akan dikirim lagi/],
  ['orphaned_reported', /Laporannya sudah tercatat di server/],
  ['orphaned_report_rejected', /ditolak server, jadi ceritakan kejadiannya ke support/],
])('COD %s: banner menyebut keadaan laporannya', async (status, keterangan) => {
  await isiCod(status);
  const layar = await bukaLayar();

  expect(layar.getByText(/Simpan uangnya dan hubungi support/)).toBeTruthy();
  expect(layar.getByText(keterangan)).toBeTruthy();
});
