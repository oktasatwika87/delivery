/**
 * Bentuk isi kejadian Socket.IO untuk order, dipakai bersama oleh backend
 * (OrdersGateway, apps/backend/src/orders/orders.gateway.ts) dan app
 * (OrdersSocketManager, apps/mobile/src/sync/ordersSocket.ts).
 *
 * Kedua sisi mengimpor dari sini, jadi status yang berubah di satu sisi
 * langsung menjadi galat tipe di sisi lain, bukan salah tampil di layar.
 *
 * Namespace: /orders (lihat @WebSocketGateway di OrdersGateway).
 */

/** order:available, driver-targeted (broadcast to the drivers:available room). */
export interface OrderAvailablePayload {
  orderId: string;
  totalCents: number;
  currency: string;
  itemsCount: number;
  city?: string;
  createdAt: string;
}

/** order:unavailable, driver-targeted. Hanya dikirim saat order diterima driver. */
export interface OrderUnavailablePayload {
  orderId: string;
  reason: 'accepted';
}

/**
 * order:accepted, customer-targeted. Status hardcoded 'PREPARING' by the
 * server (see OrdersGateway.emitOrderAccepted).
 */
export interface OrderAcceptedPayload {
  orderId: string;
  driverId: string;
  status: 'PREPARING';
  version: number;
}

/**
 * order:cancelled, customer-targeted. Status hardcoded 'ASSIGNED' by the
 * server (lihat OrdersGateway.emitOrderCancelled dan OrdersService.cancelOrder).
 * Order balik ke pool, status ASSIGNED + driverId null, bukan terminal.
 *
 * Dipancarkan saat driver membatalkan order yang dipegangnya (alasan dari
 * driver) dan saat customer meminta driver lain (alasan 'driver_unreachable').
 * Order lama bisa membawa alasan 'system_timeout' dari pelepasan otomatis
 * yang dulu ada.
 */
export interface OrderCancelledPayload {
  orderId: string;
  status: 'ASSIGNED';
  version: number;
  reason?: string;
}

/**
 * order:cod_collected, customer-targeted. Fired when a driver collects
 * cash-on-delivery for an order (see PaymentsService.collectCod() and
 * OrdersGateway.emitOrderCodCollected).
 *
 * Deliberately has NO `status`/`version` field: collecting COD does not
 * change the order's status (it stays wherever it was, e.g. DELIVERING),
 * this event is a live payment confirmation only, not a state-sync event.
 * Emitted once, from the successful-create branch of collectCod() only,
 * NOT on idempotency-key replay, so an outbox retry after a flaky network
 * response never double-notifies the customer for the same collection.
 */
export interface OrderCodCollectedPayload {
  orderId: string;
  amountCents: number;
  currency: string;
  collectedAt: string;
}

/**
 * order:status_updated, customer-targeted. Dipakai oleh PATCH /orders/:id/status
 * untuk dua transisi yang sempit: PREPARING jadi OUT_FOR_DELIVERY
 * dan OUT_FOR_DELIVERY jadi DELIVERED, dilakukan driver pemilik order. Customer
 * room menerima event ini supaya OrderTrackingScreen tahu tanpa pull REST.
 *
 * Payload identik shape dengan OrderAcceptedPayload kecuali tanpa driverId
 * (transisi ini tidak mengubah driver, driver yang sama dengan order.driverId).
 */
export interface OrderStatusUpdatedPayload {
  orderId: string;
  status: 'OUT_FOR_DELIVERY' | 'DELIVERED';
  version: number;
  updatedAt: string;
}
