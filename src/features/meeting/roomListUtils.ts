/**
 * 会议室列表工具函数
 */
import { DAY_START, DAY_END, DAY_MINUTES, MEETING_TEAL, BOOKED_GRAY, PENDING_ORANGE } from './roomListConstants';

export function getSegmentColor(type: 'mine' | 'pending' | 'booked'): string {
  switch (type) {
    case 'mine':
      return MEETING_TEAL;
    case 'pending':
      return PENDING_ORANGE;
    case 'booked':
    default:
      return BOOKED_GRAY;
  }
}

export function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function timeToMinutes(s: string): number {
  if (!s) return 0;
  const d = new Date(s);
  return d.getHours() * 60 + d.getMinutes();
}

export function formatTimeRange(startTime: string, endTime: string): string {
  const fmt = (s: string) => {
    const d = new Date(s);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  return `${fmt(startTime)} - ${fmt(endTime)}`;
}

export function segmentPercent(startTime: string, endTime: string): { left: number; width: number } {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const leftMin = Math.max(DAY_START, start) - DAY_START;
  const rightMin = Math.min(DAY_END, end) - DAY_START;
  const widthMin = Math.max(0, rightMin - leftMin);
  return {
    left: (leftMin / DAY_MINUTES) * 100,
    width: (widthMin / DAY_MINUTES) * 100,
  };
}

export type BookingSegmentData = {
  id: string;
  left: number;
  width: number;
  type: 'mine' | 'pending' | 'booked';
  title: string;
  timeText: string;
  typeLabel: string;
  bookerName?: string;
  bookingData?: any;
};

const TYPE_LABELS: Record<string, string> = {
  mine: 'meeting.myBookingsLegend',
  pending: 'meeting.pending',
  booked: 'meeting.booked',
};

export function buildSegments(
  bookings: any[],
  currentUserId: number | null,
  t: (key: string) => string
): BookingSegmentData[] {
  return bookings
    .filter((b) => b.status !== 0)
    .map((b, idx) => {
      const { left, width } = segmentPercent(b.startTime, b.endTime);
      const isMine = currentUserId != null && b.bookerId === currentUserId;
      let type: 'mine' | 'pending' | 'booked' = 'booked';
      if (isMine) type = 'mine';
      else if (b.status === 2) type = 'pending';

      return {
        id: `b-${b.id}-${idx}`,
        left,
        width,
        type,
        title: b.title || t('meeting.bookingDefault'),
        timeText: formatTimeRange(b.startTime, b.endTime),
        typeLabel: t(TYPE_LABELS[type]),
        bookerName: b.bookerName,
        bookingData: b,
      };
    })
    .filter((s) => s.width > 0);
}
