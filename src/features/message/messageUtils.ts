/**
 * 消息 Tab 工具函数
 */
import { rpx } from '@/constants/theme';
import type { RcSubscription } from '@/src/services/im/rocketChat';

export function isSubscriptionSame(a: RcSubscription, b: RcSubscription): boolean {
  if (a.rid !== b.rid) return false;
  if ((a.unread ?? 0) !== (b.unread ?? 0)) return false;
  if (a.ts !== b.ts) return false;
  const am = a.lastMessage as { ts?: string } | undefined;
  const bm = b.lastMessage as { ts?: string } | undefined;
  return (am?.ts ?? '') === (bm?.ts ?? '');
}

export function mergeLastMsgMap(
  prev: Record<string, { msg: string; ts?: string }>,
  next: Record<string, { msg: string; ts?: string }>
): Record<string, { msg: string; ts?: string }> {
  const out = { ...next };
  for (const [rid, v] of Object.entries(prev)) {
    const newVal = next[rid];
    if (!newVal?.msg?.trim() && v?.msg?.trim()) {
      out[rid] = v;
    }
  }
  return out;
}

export function shouldCacheLastMsg(
  lastMsgMap: Record<string, { msg: string; ts?: string }>,
  listLength: number
): boolean {
  if (listLength === 0) return false;
  const nonEmpty = Object.values(lastMsgMap).filter((v) => v?.msg?.trim()).length;
  return nonEmpty >= Math.max(1, listLength * 0.15);
}

export function customMsgPreview(msgType: string | undefined, tr: (key: string) => string): string {
  if (!msgType) return '';
  const map: Record<string, string> = {
    group_call_started: tr('im.groupCallInProgress'),
    group_call_ended: tr('im.groupCallEnded'),
    call_started: tr('im.voiceCallMsg'),
    call_ended: tr('im.callEnded'),
    call_missed: tr('im.callMissed'),
    recalled: tr('im.recallMessage'),
    meeting_invite: tr('im.meetingInviteTitle'),
  };
  return map[msgType] || '';
}

export function extractLastMessagePreview(
  lm: Record<string, unknown> | undefined,
  t: (key: string) => string
): string {
  if (!lm || typeof lm !== 'object') return '';

  const preview = customMsgPreview(lm.t as string | undefined, t);
  if (preview) return preview;

  const raw = (lm.msg ?? lm.message ?? lm.text ?? lm.content) as string | undefined;
  const text = typeof raw === 'string' ? raw.trim() : String(raw ?? '').trim();
  if (text) return text;

  const atts = lm.attachments as Array<Record<string, unknown> | undefined> | undefined;
  if (Array.isArray(atts) && atts.length > 0) {
    const hasImg = atts.some((a) => a && (a.image_url || a.image_type));
    const hasAud = atts.some((a) => a && (a.audio_url || a.audio_type));
    const hasFile = atts.some(
      (a) => a && (a.title_link || a.title) && !a.image_url && !a.audio_url
    );
    if (hasImg) return t('im.imageLabel');
    if (hasAud) return t('im.voiceLabel');
    if (hasFile) return t('im.fileLabel');
    return t('im.attachmentLabel');
  }
  return '';
}

export function formatTimeWeChat(ts: string | undefined, t: (key: string) => string): string {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const hh = d.getHours();
    const mm = d.getMinutes();
    const timeStr = (hh < 10 ? '0' + hh : hh) + ':' + (mm < 10 ? '0' + mm : mm);
    if (msgDay.getTime() === today.getTime()) return timeStr;
    if (msgDay.getTime() === yesterday.getTime()) return `${t('im.yesterday')} ${timeStr}`;
    const diffDays = Math.floor((today.getTime() - msgDay.getTime()) / 86400000);
    if (diffDays < 7 && d.getDay() !== now.getDay()) {
      return t(`im.weekday${d.getDay()}`);
    }
    if (d.getFullYear() === now.getFullYear()) {
      return `${d.getMonth() + 1}/${d.getDate()}`;
    }
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  } catch {
    return '';
  }
}

export function buildLastMessageMapFromSubs(
  subs: RcSubscription[],
  t: (key: string) => string
): Record<string, { msg: string; ts?: string }> {
  const map: Record<string, { msg: string; ts?: string }> = {};
  subs.forEach((s) => {
    const lm = s.lastMessage as Record<string, unknown> | undefined;
    const msg = extractLastMessagePreview(lm, t);
    const ts =
      (lm && typeof lm === 'object' ? (lm.ts as string) : undefined) ?? s.ts;
    map[s.rid] = { msg, ts };
  });
  return map;
}

export function normalizeRoomSettings(
  initSettings?: Record<string, unknown>,
  batch?: Record<string, unknown>,
  overrides?: Record<string, unknown>
): Record<string, { mute?: boolean; pin?: boolean }> {
  const normalized: Record<string, { mute?: boolean; pin?: boolean }> = {};
  if (initSettings && typeof initSettings === 'object') {
    for (const [k, v] of Object.entries(initSettings)) {
      if (v && typeof v === 'object') {
        normalized[String(k)] = { mute: !!(v as { mute?: boolean }).mute, pin: !!(v as { pin?: boolean }).pin };
      }
    }
  }
  if (batch && typeof batch === 'object') {
    for (const [k, v] of Object.entries(batch)) {
      if (v && typeof v === 'object') {
        const entry = v as { mute?: boolean; pin?: boolean };
        normalized[String(k)] = { mute: !!entry.mute, pin: !!entry.pin };
      }
    }
  }
  if (overrides && typeof overrides === 'object') {
    for (const [rid, s] of Object.entries(overrides)) {
      if (s && typeof s === 'object') {
        const key = String(rid);
        normalized[key] = { ...normalized[key], ...(s as { mute?: boolean; pin?: boolean }) };
      }
    }
  }
  return normalized;
}

export function getDropdownWidth(screenWidth: number): number {
  const base = rpx(280);
  const maxByScreen = Math.min(screenWidth * 0.44, 260);
  return Math.round(Math.min(base, Math.max(160, maxByScreen)));
}
