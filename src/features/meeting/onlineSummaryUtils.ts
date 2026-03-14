/**
 * 会议议事录工具函数
 */
import type { MeetingSummaryResp } from '@/src/services/meeting/online';

export function isEmptyPlaceholder(x: MeetingSummaryResp): boolean {
  const hasReal = (x.decisions || x.actionItems)?.trim?.();
  if (hasReal) return false;
  const sum = (x.summary || '').trim();
  if (!sum) return true;
  return /共0条转写|0\s*transcription|0件の文字起こし/i.test(sum);
}

export function formatTimestamp(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
