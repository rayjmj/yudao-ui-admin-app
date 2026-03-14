/**
 * 创建在线会议工具函数
 */
import * as ExpoLinking from 'expo-linking';

function padTwo(n: number) {
  return String(n).padStart(2, '0');
}

export function formatDate(d: Date): string {
  return `${d.getFullYear()}-${padTwo(d.getMonth() + 1)}-${padTwo(d.getDate())}`;
}

export function formatTime(d: Date): string {
  return `${padTwo(d.getHours())}:${padTwo(d.getMinutes())}`;
}

export function toLocalISO(dateStr: string, timeStr: string): string {
  return `${dateStr}T${timeStr}:00`;
}

export function formatDurationMinutes(durationMinutes: number): string {
  if (durationMinutes <= 0) return '';
  const h = Math.floor(durationMinutes / 60);
  const m = durationMinutes % 60;
  if (h > 0 && m > 0) return `${h}h ${m}min`;
  if (h > 0) return `${h}h`;
  return `${m}min`;
}

export function getMeetingLink(meetingId: number): string {
  return ExpoLinking.createURL('meeting/online-detail', { queryParams: { id: String(meetingId) } });
}
