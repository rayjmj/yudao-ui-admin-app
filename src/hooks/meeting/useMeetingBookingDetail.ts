/**
 * 会议室预约详情弹窗状态
 */
import { useState, useCallback } from 'react';
import type { BookingSegmentData } from '@/src/features/meeting/roomListUtils';

export type BookingSegment = BookingSegmentData;

export function useMeetingBookingDetail() {
  const [selectedBooking, setSelectedBooking] = useState<BookingSegment | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const openDetail = useCallback((segment: BookingSegment) => {
    setSelectedBooking(segment);
    setShowDetailModal(true);
  }, []);

  const closeDetail = useCallback(() => {
    setShowDetailModal(false);
    setSelectedBooking(null);
  }, []);

  return { selectedBooking, showDetailModal, openDetail, closeDetail };
}
