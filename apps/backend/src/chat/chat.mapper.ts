import type { ChatMessage } from '@delivery/shared';

/** Kolom baris chat yang ikut dikirim ke app. */
interface BarisChat {
  id: string;
  roomId: string;
  senderId: string;
  body: string;
  attachmentJson: unknown;
  status: string;
  clientCreatedAt: Date;
  serverCreatedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Ubah baris chat dari database jadi bentuk yang dikirim ke app. */
export function chatKeDomain(row: BarisChat): ChatMessage {
  return {
    id: row.id,
    roomId: row.roomId,
    senderId: row.senderId,
    body: row.body,
    attachment: (row.attachmentJson as ChatMessage['attachment']) ?? undefined,
    status: row.status as ChatMessage['status'],
    clientCreatedAt: row.clientCreatedAt.toISOString(),
    serverCreatedAt: row.serverCreatedAt?.toISOString(),
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
