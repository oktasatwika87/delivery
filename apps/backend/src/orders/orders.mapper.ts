import type { Order } from '@delivery/shared';

/** Kolom baris order yang ikut dikirim ke app. */
interface BarisOrder {
  id: string;
  customerId: string;
  driverId: string | null;
  status: Order['status'];
  itemsJson: unknown;
  addressJson: unknown;
  totalCents: number;
  currency: string;
  notes: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Ubah baris order dari database jadi bentuk yang dikirim ke app.
 *
 * Dipakai endpoint order dan sinkron, jadi isi keduanya selalu sama. Kolom
 * kosong jadi undefined, bukan null.
 */
export function orderKeDomain(row: BarisOrder): Order {
  return {
    id: row.id,
    customerId: row.customerId,
    driverId: row.driverId ?? undefined,
    status: row.status,
    items: row.itemsJson as Order['items'],
    deliveryAddress: row.addressJson as Order['deliveryAddress'],
    totalCents: row.totalCents,
    currency: row.currency,
    notes: row.notes ?? undefined,
    cancelledBy: row.cancelledBy ?? undefined,
    cancelReason: row.cancelReason ?? undefined,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
