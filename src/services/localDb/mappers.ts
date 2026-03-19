/**
 * RC 类型 ⇄ DB 行模型转换
 */
import type { RcSubscription, RcMessage } from '../im/rocketChat/types';
import type { DbConversation, DbMessage } from './types';

// ── RcSubscription ⇄ DbConversation ──────────────────────

export function subscriptionToDbRow(sub: RcSubscription): DbConversation {
  const lastMsgTs =
    sub.lastMessage && typeof sub.lastMessage === 'object' && 'ts' in sub.lastMessage
      ? (sub.lastMessage as { ts?: string }).ts
      : undefined;

  return {
    rid: sub.rid,
    subscription_id: sub._id,
    type: sub.t || 'd',
    name: sub.name || '',
    fname: sub.fname ?? null,
    unread: sub.unread ?? 0,
    user_mentions: sub.userMentions ?? 0,
    ts: sub.ts ?? null,
    last_msg_json: sub.lastMessage ? JSON.stringify(sub.lastMessage) : null,
    updated_at: lastMsgTs || sub.ts || new Date().toISOString(),
  };
}

export function dbRowToSubscription(row: DbConversation): RcSubscription {
  let lastMessage: RcSubscription['lastMessage'];
  if (row.last_msg_json) {
    try {
      lastMessage = JSON.parse(row.last_msg_json);
    } catch { /* ignore */ }
  }

  return {
    _id: row.subscription_id,
    rid: row.rid,
    name: row.name,
    fname: row.fname ?? undefined,
    t: row.type,
    unread: row.unread,
    userMentions: row.user_mentions,
    ts: row.ts ?? undefined,
    lastMessage,
  };
}

// ── RcMessage ⇄ DbMessage ───────────────────────────────

export function messageToDbRow(
  rid: string,
  msg: RcMessage,
  status: DbMessage['status'] = 'normal'
): DbMessage {
  return {
    id: msg._id,
    rid,
    ts: msg.ts,
    msg: msg.msg || '',
    msg_type: msg.t ?? null,
    sender_id: msg.u?._id ?? null,
    sender_username: msg.u?.username ?? null,
    sender_name: msg.u?.name ?? null,
    edited_at: msg.editedAt ?? null,
    attachments_json: msg.attachments ? JSON.stringify(msg.attachments) : null,
    file_json: msg.file ? JSON.stringify(msg.file) : null,
    extra_json: msg.extra ? JSON.stringify(msg.extra) : null,
    status,
  };
}

export function dbRowToMessage(row: DbMessage): RcMessage {
  let attachments: RcMessage['attachments'];
  if (row.attachments_json) {
    try { attachments = JSON.parse(row.attachments_json); } catch { /* ignore */ }
  }

  let file: RcMessage['file'];
  if (row.file_json) {
    try { file = JSON.parse(row.file_json); } catch { /* ignore */ }
  }

  let extra: RcMessage['extra'];
  if (row.extra_json) {
    try { extra = JSON.parse(row.extra_json); } catch { /* ignore */ }
  }

  return {
    _id: row.id,
    msg: row.msg,
    ts: row.ts,
    t: row.msg_type ?? undefined,
    u: row.sender_id
      ? { _id: row.sender_id, username: row.sender_username ?? undefined, name: row.sender_name ?? undefined }
      : undefined,
    editedAt: row.edited_at ?? undefined,
    attachments,
    file,
    extra,
  };
}
