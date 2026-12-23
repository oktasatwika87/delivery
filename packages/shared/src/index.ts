/**
 * Shared domain & sync contract types.
 *
 * Diimpor oleh:
 *   - apps/mobile (consumer / generator WatermelonDB adapter)
 *   - apps/backend  (NestJS DTOs & Prisma model shapes)
 *
 * Konvensi:
 *   - Field ber-prefix `local_` = hanya di sisi client (WatermelonDB),
 *     field ber-prefix `server_` = authoritative state dari backend.
 *   - Semua entity domain punya `id` (UUIDv4 string), `createdAt`, `updatedAt`.
 *   - Enum distri dengan union string literal + const object (TS-friendly & runtime-safe).
 */

export * from './order.js';
export * from './order-events.js';
export * from './payment.js';
export * from './chat.js';
export * from './sync.js';
export * from './user.js';
