/**
 * 鸿蒙端导航引用：供通知点击等非组件场景调用 navigate
 * App.harmony 在 NavigationContainer 挂载时设置 ref
 */
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let navigationRef: NavigationContainerRefWithCurrent<any> | null = null;

export function setHarmonyNavigationRef(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ref: NavigationContainerRefWithCurrent<any> | null
): void {
  navigationRef = ref;
}

export function getHarmonyNavigationRef(): typeof navigationRef {
  return navigationRef;
}

/** 从 extras 解析并导航到对应页面（审批/IM/汇报/会议/公告/资讯） */
export function navigateFromNotificationExtras(extras: Record<string, unknown>): void {
  const nav = navigationRef;
  if (!nav?.isReady?.()) return;

  const processInstanceId = extras?.processInstanceId as string | undefined;
  const taskId = extras?.taskId as string | undefined;
  const rid = extras?.rid as string | undefined;
  const name = (extras?.name as string) || '会话';
  const roomType = (extras?.type as string) || 'd';
  const reportId = extras?.reportId as string | undefined;
  const meetingId = extras?.meetingId as string | number | undefined;
  const meetingRoomId = extras?.meetingRoomId as string | undefined;
  const announcementId = extras?.announcementId as string | undefined;
  const newsId = extras?.newsId as string | undefined;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const go = (screen: string, params?: object) => (nav as any).navigate(screen, params);

  if (rid) {
    go('im-room', { roomId: rid, roomType, name });
    return;
  }
  if (processInstanceId) {
    go('approval-detail', { id: processInstanceId, ...(taskId && { taskId }) });
    return;
  }
  if (reportId) {
    go('report', { screen: 'report-detail', params: { id: reportId } });
    return;
  }
  if (meetingId != null && Number(meetingId) > 0) {
    go('meeting-online-detail', { id: String(meetingId) });
    return;
  }
  if (meetingRoomId) {
    go('meeting-book', { roomId: meetingRoomId });
    return;
  }
  if (announcementId) {
    go('announcement-detail', { id: announcementId });
    return;
  }
  if (newsId) {
    go('news-detail', { id: newsId });
    return;
  }
}
