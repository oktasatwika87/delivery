/**
 * routeService, orchestration layer untuk offline-first routing.
 *
 * Tanggung jawab:
 *   1. Koordinasikan RoutingProvider (GraphHopper) dengan routeSnapshot (cache).
 *   2. Cek network status sebelum fetch, hemat waktu kalau offline.
 *   3. Simpan rute hasil fetch ke snapshot untuk fallback offline.
 *   4. Return flag `isFromCache` supaya UI bisa tampilkan indikator visual.
 *
 * Flow getRoute(request):
 *   - Online jadi fetch dari RoutingProvider, simpan snapshot, return live route
 *   - Online tapi fetch gagal + ada snapshot match, return snapshot (isFromCache: true)
 *   - Offline + ada snapshot match, return snapshot (isFromCache: true)
 *   - Offline + tidak ada snapshot, throw "Rute tidak tersedia..."
 *
 * Catatan desain:
 *   - Tidak hardcode GraphHopperRoutingProvider, terima RoutingProvider via
 *     constructor (DI pattern) supaya gampang di-swap atau di-mock untuk testing.
 *   - Tidak hardcode routeSnapshotService, juga terima via constructor.
 */

import type { Database } from '@nozbe/watermelondb';

import { networkMonitor } from './networkMonitor';
import { routeSnapshotService } from './routeSnapshot';
import { type RouteSnapshotModel } from '../db/models/RouteSnapshotModel';
import { InvalidConfigError } from './routing';
import type { Route, RouteRequest, RoutingProvider } from './routing';

/**
 * Result dari getRoute().
 * Flag isFromCache mengindikasikan apakah rute dari snapshot (stale) atau
 * hasil fetch live. UI bisa pakai flag ini untuk tampilkan "stale data"
 * indicator.
 */
export interface RouteResult {
  route: Route;
  /** true kalau rute dari snapshot, false kalau dari fetch live. */
  isFromCache: boolean;
  /**
   * Kapan rute diambil, epoch ms. Rute live pakai waktu provider selesai,
   * rute dari simpanan pakai waktu simpanannya.
   */
  fetchedAt: number;
}

/** Error yang dilempar kalau tidak ada rute sama sekali. */
export class RouteUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RouteUnavailableError';
  }
}

/** Nilai ini objek biasa, bukan null. */
function adalahObjek(nilai: unknown): nilai is Record<string, unknown> {
  return typeof nilai === 'object' && nilai !== null;
}

/** Nilai ini larik. */
function adalahLarik(nilai: unknown): nilai is unknown[] {
  return Array.isArray(nilai);
}

/**
 * Baca satu titik [lng, lat] dari larik yang bentuknya belum pasti.
 * Titik yang bukan dua angka dianggap bukan titik.
 */
function bacaTitik(nilai: unknown): [number, number] | null {
  if (!adalahLarik(nilai)) return null;
  if (nilai.length < 2) return null;
  const lng = nilai[0];
  const lat = nilai[1];
  if (typeof lng !== 'number' || typeof lat !== 'number') return null;
  return [lng, lat];
}

/**
 * Baca geometri LineString dari JSON yang bentuknya belum pasti.
 * Titik yang tidak valid dilewati, sisanya dipakai.
 */
function bacaGeometri(nilai: unknown): Array<[number, number]> {
  if (!adalahObjek(nilai)) return [];
  const koordinat = nilai.coordinates;
  if (!adalahLarik(koordinat)) return [];
  const titik: Array<[number, number]> = [];
  for (const satu of koordinat) {
    const pasangan = bacaTitik(satu);
    if (pasangan) titik.push(pasangan);
  }
  return titik;
}

export interface RouteServiceDependencies {
  /** Provider untuk fetch rute dari API (GraphHopper, OSRM, dll). */
  routingProvider: RoutingProvider;
  /** WatermelonDB instance untuk akses route_snapshots table. */
  database: Database;
}

/**
 * RouteService, menyusun RoutingProvider + routeSnapshot + networkMonitor
 * jadi satu interface yang gampang dipanggil dari MapScreen.
 */
export class RouteService {
  private readonly routingProvider: RoutingProvider;
  private readonly database: Database;

  constructor(deps: RouteServiceDependencies) {
    this.routingProvider = deps.routingProvider;
    this.database = deps.database;
  }

  /**
   * Ambil rute dengan offline-first strategy.
   *
   * 1. Kalau online, coba fetch dari routingProvider.
   * 2. Fetch sukses, simpan ke snapshot (ditunggu sampai selesai),
   *    return live route.
   * 3. Fetch gagal ATAU offline, fallback ke snapshot match (cocok
   *    berdasarkan tujuan saja, radius 25 m).
   * 4. Tidak ada snapshot match, throw RouteUnavailableError.
   */
  async getRoute(request: RouteRequest): Promise<RouteResult> {
    const isOnline = networkMonitor.getStatus() === 'online';

    if (isOnline) {
      try {
        const route = await this.routingProvider.getRoute(request);
        const fetchedAt = Date.now();
        // Tunggu simpan selesai supaya pemanggil getRoute() mendapat
        // jaminan snapshot sudah tersimpan sebelum getRoute resolve.
        // Simpan gagal dicatat di log, getRoute tetap return rute live
        // (isFromCache false) dan TIDAK jatuh ke cabang cadangan.
        await this.saveSnapshot(route);
        return { route, isFromCache: false, fetchedAt };
      } catch (fetchError) {
        // Fetch gagal, catat galat aslinya supaya bisa ditelusuri, lalu
        // coba fallback ke snapshot.
        console.warn(
          '[routeService] fetch rute gagal:',
          fetchError instanceof Error ? fetchError.name : 'Error',
          fetchError instanceof Error ? fetchError.message : String(fetchError),
        );
        const snapshot = await this.findMatch(request);

        // Bedakan config error dari transient error
        if (fetchError instanceof InvalidConfigError) {
          console.error(
            '[routeService] Config error dari routing provider (bukan transient):',
            fetchError.message,
          );
          if (snapshot) {
            // Fallback tetap diberikan tapi root cause sudah di-log
            return {
              route: this.snapshotToRoute(snapshot),
              isFromCache: true,
              fetchedAt: snapshot.fetchedAt,
            };
          }
          throw new RouteUnavailableError(
            `Rute tidak tersedia. Root cause: ${fetchError.message} ` +
              '(tidak ada rute tersimpan untuk area ini).',
          );
        }

        if (snapshot) {
          return {
            route: this.snapshotToRoute(snapshot),
            isFromCache: true,
            fetchedAt: snapshot.fetchedAt,
          };
        }
        // Tidak ada snapshot, gagal total
        throw new RouteUnavailableError(
          'Rute belum bisa dihitung dan belum ada rute tersimpan untuk tujuan ini.',
        );
      }
    } else {
      // Offline langsung, tidak coba fetch
      const snapshot = await this.findMatch(request);
      if (snapshot) {
        return {
          route: this.snapshotToRoute(snapshot),
          isFromCache: true,
          fetchedAt: snapshot.fetchedAt,
        };
      }
      throw new RouteUnavailableError(
        `Rute tidak tersedia, tidak ada koneksi dan tidak ada rute tersimpan untuk area ini.`,
      );
    }
  }

  /**
   * Convert RouteSnapshotModel (WatermelonDB) ke Route (interface RoutingProvider).
   * Jarak dan waktu hanya ikut kalau simpanannya punya, jadi simpanan lama
   * tanpa angka tetap bisa dipakai.
   */
  private snapshotToRoute(snapshot: RouteSnapshotModel): Route {
    const parsed: unknown = JSON.parse(snapshot.geometryJson);
    const route: Route = {
      origin: { lat: Number(snapshot.originLat), lng: Number(snapshot.originLng) },
      destination: { lat: Number(snapshot.destLat), lng: Number(snapshot.destLng) },
      geometry: bacaGeometri(parsed),
    };
    const jarak = snapshot.distanceMeters;
    if (jarak !== null && jarak !== undefined) {
      route.distanceMeters = jarak;
    }
    const waktu = snapshot.durationSeconds;
    if (waktu !== null && waktu !== undefined) {
      route.durationSeconds = waktu;
    }
    return route;
  }

  /**
   * Simpan rute ke snapshot. Tunggu sampai insert selesai, tapi kalau
   * insert menolak (mis. DB penuh), catat di log dan lanjut - getRoute
   * tetap mengembalikan rute live karena fetch sudah berhasil.
   *
   * Rute tanpa garis tidak disimpan. Itu terjadi misalnya waktu driver sudah
   * di titik tujuan, dan kalau disimpan malah menutupi simpanan yang lengkap.
   */
  private async saveSnapshot(route: Route): Promise<void> {
    if (route.geometry.length < 2) return;
    try {
      await routeSnapshotService.insertFromRoute(this.database, route);
    } catch (err) {
      console.warn('[routeService] failed to save snapshot:', err);
    }
  }

  /**
   * Cari snapshot yang match dengan request (pencocokan tujuan saja,
   * radius 25 m). Asal diabaikan - lihat destMatches().
   */
  private async findMatch(request: RouteRequest) {
    return routeSnapshotService.findMatch(this.database, {
      origin: request.origin,
      destination: request.destination,
    });
  }
}
