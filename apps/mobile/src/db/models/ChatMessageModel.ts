import { Model } from '@nozbe/watermelondb';
import { field, text, date, readonly, json } from '@nozbe/watermelondb/decorators';

import type { ChatMessageStatus } from '@delivery/shared';

export class ChatMessageModel extends Model {
  static override table = 'chat_messages';

  @text('room_id') roomId!: string;
  @text('sender_id') senderId!: string;
  @text('body') body!: string;
  @json('attachment_json', sanitizeAttachment) attachmentJson!: unknown;
  @text('status') status!: ChatMessageStatus;
  @field('client_created_at') clientCreatedAt!: number;
  @field('server_created_at') serverCreatedAt?: number | null;
  @field('server_version') serverVersion!: number;
  @date('deleted_at') deletedAt?: Date | null;
  @field('failed_sync_attempts') failedSyncAttempts!: number;

  @readonly @date('created_at') createdAt!: Date;
  @readonly @date('updated_at') updatedAt!: Date;
}

function sanitizeAttachment(raw: unknown): unknown {
  return raw;
}
