/**
 * Tes keluar akun waktu masih ada COD yatim.
 *
 * Lembar dan localData.ts asli di atas database Loki, disambung sama seperti
 * di App.tsx.
 */

import React from 'react';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Database } from '@nozbe/watermelondb';
import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '../db/schema';
import { ChatMessageModel } from '../db/models/ChatMessageModel';
import { OrderModel } from '../db/models/OrderModel';
import { PaymentModel } from '../db/models/PaymentModel';
import { PendingActionModel } from '../db/models/PendingActionModel';
import { RouteSnapshotModel } from '../db/models/RouteSnapshotModel';
import { UserModel } from '../db/models/UserModel';
import { clearLocalDataForLogout, hitungDataTersisa, startLocalSession } from '../sync/localData';
import { LembarKeluar, useLembarKeluar } from './LembarKeluar';

let db: Database;
const akhiriSesi = jest.fn();

function Uji(): React.JSX.Element {
  const { buka, lembar } = useLembarKeluar({
    aktif: true,
    hitungTersisa: () => hitungDataTersisa(db),
    akhiriSesi,
    hapusDataLokal: () => clearLocalDataForLogout(db),
  });
  return (
    <>
      <Pressable accessibilityLabel="Buka lembar" onPress={buka}>
        <Text>Buka lembar</Text>
      </Pressable>
      <LembarKeluar {...lembar} />
    </>
  );
}

beforeEach(async () => {
  akhiriSesi.mockClear();
  db = new Database({
    adapter: new LokiJSAdapter({
      schema,
      useWebWorker: false,
      useIncrementalIndexedDB: false,
      onSetUpError: (e: Error) => {
        throw e;
      },
    }),
    modelClasses: [
      ChatMessageModel,
      OrderModel,
      PaymentModel,
      PendingActionModel,
      RouteSnapshotModel,
      UserModel,
    ],
  });
  expect(await startLocalSession('token-a', 'driver-a', db)).toEqual({ ok: true });
  await db.write(async () => {
    await db.batch(
      db.get<OrderModel>('orders').prepareCreateFromDirtyRaw({ id: 'order-1', driver_id: null }),
    );
  });
});

async function isiCod(status: string): Promise<void> {
  await db.write(async () => {
    await db.batch(
      db.get<PendingActionModel>('pending_actions').prepareCreateFromDirtyRaw({
        id: 'aksi-cod',
        action_type: 'collect_cod',
        target_order_id: 'order-1',
        status,
      }),
    );
  });
}

async function jumlahBaris(): Promise<{ order: number; aksi: number }> {
  return {
    order: await db.get('orders').query().fetchCount(),
    aksi: await db.get('pending_actions').query().fetchCount(),
  };
}

// Beri waktu hitungan dan tulisan database selesai.
async function ketuk(layar: ReturnType<typeof render>, label: string): Promise<void> {
  await act(async () => {
    fireEvent.press(layar.getByLabelText(label));
    await new Promise((selesai) => setTimeout(selesai, 30));
  });
}

test.each(['orphaned_needs_review', 'orphaned_reported', 'orphaned_report_rejected'])(
  'COD %s: driver diperingatkan, catatan dan ordernya tetap ada sesudah masuk lagi',
  async (status) => {
    await isiCod(status);
    const layar = render(<Uji />);
    await ketuk(layar, 'Buka lembar');
    expect(layar.getByText(/Masih ada uang COD yang belum beres/)).toBeTruthy();
    expect(layar.queryByText(/data yang belum terkirim/)).toBeNull();

    await ketuk(layar, 'Ya, keluar');

    expect(akhiriSesi).toHaveBeenCalledTimes(1);
    expect(await startLocalSession('token-baru', 'driver-a', db)).toEqual({ ok: true });
    expect(await jumlahBaris()).toEqual({ order: 1, aksi: 1 });
  },
);

test.each(['orphaned_needs_review', 'orphaned_report_rejected'])(
  'COD %s cuma tercatat di HP ini: akun lain ditahan',
  async (status) => {
    await isiCod(status);

    expect(await startLocalSession('token-b', 'driver-b', db)).toEqual({
      ok: false,
      unsentCount: 1,
    });
    expect(await jumlahBaris()).toEqual({ order: 1, aksi: 1 });
  },
);

test('COD yang sudah dilaporkan tidak menahan akun lain', async () => {
  await isiCod('orphaned_reported');

  expect(await startLocalSession('token-b', 'driver-b', db)).toEqual({ ok: true });
  expect(await jumlahBaris()).toEqual({ order: 0, aksi: 0 });
});

test('tanpa COD yatim data tetap dibersihkan waktu keluar', async () => {
  const layar = render(<Uji />);
  await ketuk(layar, 'Buka lembar');
  expect(layar.queryByText(/uang COD/)).toBeNull();
  await ketuk(layar, 'Ya, keluar');

  expect(await jumlahBaris()).toEqual({ order: 0, aksi: 0 });
});
