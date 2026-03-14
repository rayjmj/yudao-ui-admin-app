import { useState } from 'react';
import type { TopTab } from '@/src/features/attendance/attendanceConstants';

export function useAttendanceFilter() {
  const [topTab, setTopTab] = useState<TopTab>('work');
  return { topTab, setTopTab };
}
