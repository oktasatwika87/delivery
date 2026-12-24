import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MaxLength,
  ValidateNested,
  ArrayMinSize,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';
import { Type } from 'class-transformer';

import { OrderStatus } from '@delivery/shared';

/**
 * Validator coordinates: tepat dua angka [lng, lat], lng -180 sampai 180,
 * lat -90 sampai 90. Tanpa ini, koordinat yang tertukar atau rusak tetap
 * tersimpan dan driver diarahkan ke tempat yang salah.
 */
@ValidatorConstraint({ name: 'IsLngLatTuple', async: false })
class IsLngLatTupleConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (value === undefined || value === null) return true;
    if (!Array.isArray(value)) return false;
    if (value.length !== 2) return false;
    const [lng, lat] = value;
    if (typeof lng !== 'number' || typeof lat !== 'number') return false;
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return false;
    if (lng < -180 || lng > 180) return false;
    if (lat < -90 || lat > 90) return false;
    return true;
  }

  defaultMessage(_args: ValidationArguments): string {
    return 'coordinates harus [lng, lat] dengan lng -180 sampai 180 dan lat -90 sampai 90';
  }
}

export function IsLngLatTuple(options?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options,
      constraints: [],
      validator: IsLngLatTupleConstraint,
    });
  };
}

/** Item dalam order. */
export class OrderItemDto {
  @IsString()
  @IsNotEmpty()
  productId!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsInt({ message: 'quantity harus bilangan bulat' })
  @Min(1, { message: 'quantity minimal 1' })
  quantity!: number;

  @IsNumber()
  @Min(1, { message: 'Harga satuan harus lebih dari 0' })
  unitPriceCents!: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

/** Alamat pengiriman. */
export class DeliveryAddressDto {
  @IsString()
  @IsNotEmpty({ message: 'Nama penerima wajib diisi' })
  recipientName!: string;

  @IsString()
  @IsNotEmpty({ message: 'Nomor HP wajib diisi' })
  phone!: string;

  @IsString()
  @IsNotEmpty({ message: 'Alamat wajib diisi' })
  street!: string;

  @IsString()
  @IsNotEmpty({ message: 'Kota wajib diisi' })
  city!: string;

  @IsString()
  @IsNotEmpty({ message: 'Kode pos wajib diisi' })
  postalCode!: string;

  /** [lng, lat], konsisten dengan GeoJSON convention. */
  @IsOptional()
  @IsLngLatTuple()
  coordinates?: [number, number];

  /** Index signature for Prisma Json compatibility. */
  [key: string]: string | number | boolean | object | null | undefined | [number, number] | undefined;
}

/** Request body untuk POST /orders. */
export class CreateOrderDto {
  /** Dibuat app dan dipakai lagi di kiriman ulang, supaya ordernya tidak dobel. */
  @IsOptional()
  @IsUUID('4', { message: 'id harus UUID v4' })
  id?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  @ArrayMinSize(1, { message: 'Minimal satu barang' })
  items!: OrderItemDto[];

  @IsObject()
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  deliveryAddress!: DeliveryAddressDto;

  @IsOptional()
  @IsString()
  notes?: string;
}

/**
 * Request body untuk PATCH /orders/:id/status.
 *
 * Endpoint ini mempersempit, hanya menerima dua transisi:
 * PREPARING jadi OUT_FOR_DELIVERY dan OUT_FOR_DELIVERY jadi DELIVERED,
 * dilakukan driver pemilik order. ValidationPipe global di main.ts
 * mengembalikan 400 untuk body yang tidak lolos aturan di sini.
 *
 * Status di sini adalah full OrderStatus enum (bukan hanya dua nilai yang
 * diizinkan), controller yang menyempitkan ke dua nilai, sehingga
 * respons 403 untuk target lain seragam dengan pola cancel/reject.
 */
export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus, { message: 'status harus salah satu dari OrderStatus enum' })
  status!: OrderStatus;

  @IsInt({ message: 'version harus bilangan bulat' })
  @Min(1, { message: 'version minimal 1' })
  version!: number;
}

/** Request body untuk POST /orders/:id/accept, /reject, dan /request-new-driver. */
export class OrderAcceptRejectDto {
  @IsInt({ message: 'version harus bilangan bulat' })
  @Min(1, { message: 'version minimal 1' })
  version!: number;
}

/** Request body untuk POST /orders/:id/cancel. */
export class CancelOrderDto {
  @IsInt({ message: 'version harus bilangan bulat' })
  @Min(1, { message: 'version minimal 1' })
  version!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'reason maksimal 500 karakter' })
  reason?: string;
}
