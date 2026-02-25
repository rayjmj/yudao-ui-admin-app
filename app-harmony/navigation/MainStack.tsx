/**
 * 鸿蒙端主栈：与 app/_layout Stack 对应，全部 1:1 复用 app/ 页面组件（经 platform 抽象层）。
 */
import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { TabNavigator } from './TabNavigator';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
import { LoginScreen } from '../screens/LoginScreen.harmony';

import ApprovalScreen from '../../app/approval/index';
import ApprovalDetailScreen from '../../app/approval/[id]';
import AttendanceScreen from '../../app/attendance/index';
import ReportIndexScreen from '../../app/report/(tabs)/index';
import ReportDetailScreen from '../../app/report/detail/[id]';
import ReportCreateScreen from '../../app/report/create/[templateId]';
import ContactDetailScreen from '../../app/contact-detail/[id]';
import OrgStructureScreen from '../../app/org-structure';
import NotifyListScreen from '../../app/notify/index';
import NotifyDetailScreen from '../../app/notify/detail/[id]';
import MeetingRoomListScreen from '../../app/meeting/index';
import MeetingBookScreen from '../../app/meeting/book/[roomId]';
import MeetingMyScreen from '../../app/meeting/my';
import CloudScreen from '../../app/cloud/index';
import AnnouncementListScreen from '../../app/announcement/index';
import AnnouncementDetailScreen from '../../app/announcement/[id]';
import NewsListScreen from '../../app/news/index';
import NewsDetailScreen from '../../app/news/[id]';
import SearchScreen from '../../app/search/index';
import ScanScreen from '../../app/scan/index';
import AgreementScreen from '../../app/agreement';
import PhoneCodeScreen from '../../app/phone-code';
import SettingsScreen from '../../app/settings';
import ModalScreen from '../../app/modal';
import ImRoomScreen from '../../app/im/room/[roomId]';
import ImGroupScreen from '../../app/im/group/[roomId]';
import ImRoomDetailScreen from '../../app/im/room-detail';
import ImForwardScreen from '../../app/im/forward';
import ImSearchInRoomScreen from '../../app/im/search-in-room';
import ImGroupSearchMembersScreen from '../../app/im/group-search-members';
import AddGroupMembersScreen from '../../app/im/group/add-members/[roomId]';

const Stack = createStackNavigator();

export function MainStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: true }}>
      <Stack.Screen name="(tabs)" component={TabNavigator} options={{ headerShown: false }} />
      <Stack.Screen name="approval" component={ApprovalScreen} options={{ title: '审批' }} />
      <Stack.Screen name="approval-detail" component={ApprovalDetailScreen} options={{ title: '审批详情' }} />
      <Stack.Screen name="attendance" component={AttendanceScreen} options={{ title: '打卡' }} />
      <Stack.Screen name="report" component={ReportIndexScreen} options={{ title: '汇报' }} />
      <Stack.Screen name="report-detail" component={ReportDetailScreen} options={{ title: '汇报详情' }} />
      <Stack.Screen name="report-create" component={ReportCreateScreen} options={{ title: '写汇报' }} />
      <Stack.Screen name="contact-detail" component={ContactDetailScreen} options={{ title: '联系人' }} />
      <Stack.Screen name="org-structure" component={OrgStructureScreen} options={{ title: '组织架构' }} />
      <Stack.Screen name="group" component={PlaceholderScreen} options={{ title: 'group' }} />
      <Stack.Screen name="group-add-members" component={AddGroupMembersScreen} options={{ title: '添加群成员' }} />
      <Stack.Screen name="im-room" component={ImRoomScreen} options={{ headerShown: false }} />
      <Stack.Screen name="im-group" component={ImGroupScreen} options={{ title: '群聊信息' }} />
      <Stack.Screen name="im-room-detail" component={ImRoomDetailScreen} options={{ title: '聊天详情' }} />
      <Stack.Screen name="im-forward" component={ImForwardScreen} options={{ title: '转发' }} />
      <Stack.Screen name="im-search-in-room" component={ImSearchInRoomScreen} options={{ title: '查找聊天内容' }} />
      <Stack.Screen name="im-group-search-members" component={ImGroupSearchMembersScreen} options={{ title: '搜索群成员' }} />
      <Stack.Screen name="notify" component={NotifyListScreen} options={{ title: '工作通知' }} />
      <Stack.Screen name="notify-detail" component={NotifyDetailScreen} options={{ title: '通知详情' }} />
      <Stack.Screen name="meeting" component={MeetingRoomListScreen} options={{ title: '会议室' }} />
      <Stack.Screen name="meeting-book" component={MeetingBookScreen} options={{ title: '预约会议室' }} />
      <Stack.Screen name="meeting-my" component={MeetingMyScreen} options={{ title: '我的预约' }} />
      <Stack.Screen name="cloud" component={CloudScreen} options={{ title: '企业云盘' }} />
      <Stack.Screen name="announcement" component={AnnouncementListScreen} options={{ title: '公告' }} />
      <Stack.Screen name="announcement-detail" component={AnnouncementDetailScreen} options={{ title: '公告详情' }} />
      <Stack.Screen name="news" component={NewsListScreen} options={{ title: '新闻' }} />
      <Stack.Screen name="news-detail" component={NewsDetailScreen} options={{ title: '新闻详情' }} />
      <Stack.Screen name="search" component={SearchScreen} options={{ title: '搜索', headerShown: false }} />
      <Stack.Screen name="scan" component={ScanScreen} options={{ title: '扫一扫' }} />
      <Stack.Screen name="login" component={LoginScreen} options={{ title: '登录' }} />
      <Stack.Screen name="agreement" component={AgreementScreen} options={{ title: '协议' }} />
      <Stack.Screen name="phone-code" component={PhoneCodeScreen} options={{ title: '区号' }} />
      <Stack.Screen name="settings" component={SettingsScreen} options={{ title: '设置', headerShown: false }} />
      <Stack.Screen name="modal" component={ModalScreen} options={{ title: 'Modal' }} />
    </Stack.Navigator>
  );
}
