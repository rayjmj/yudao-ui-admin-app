/**
 * 鸿蒙端主栈：与 app/_layout Stack 对应，全部 1:1 复用 app/ 页面组件（经 platform 抽象层）。
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Keyboard } from 'react-native';
import { createStackNavigator } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Theme } from '../../constants/theme';
import { useAppRouter } from '../../src/platform/useAppRouter';
import { ApprovalSelectProvider } from '../../src/contexts/ApprovalSelectContext';
import { ApprovalApplicantFilterProvider } from '../../src/contexts/ApprovalApplicantFilterContext';
import { OfflineBanner } from '../../src/components/OfflineBanner';
import { TabNavigator } from './TabNavigator';
import { PlaceholderScreen } from '../screens/PlaceholderScreen';
import LoginScreen from '../../app/login';

import ApprovalScreen from '../../app/approval/index';
import ApprovalDetailScreen from '../../app/approval/[id]';
import ApprovalCreateScreen from '../../app/approval/create/[definitionId]';
import ApprovalSelectApprovers from '../../app/approval/select-approvers';
import ApprovalSelectApplicant from '../../app/approval/select-applicant';
import AttendanceTabs from './AttendanceTabs';
import ReportModule from './ReportTabs';
import ContactDetailScreen from '../../app/contact-detail/[id]';
import OrgStructureScreen from '../../app/org-structure';
import SavedGroupsScreen from '../../app/saved-groups';
import NotifyListScreen from '../../app/notify/index';
import NotifyDetailScreen from '../../app/notify/detail/[id]';
import MeetingRoomListScreen from '../../app/meeting/index';
import MeetingBookScreen from '../../app/meeting/book/[roomId]';
import MeetingMyScreen from '../../app/meeting/my';
import MeetingOnlineListScreen from '../../app/meeting/online-list';
import MeetingOnlineCreateScreen from '../../app/meeting/online-create';
import MeetingSelectParticipantsScreen from '../../app/meeting/select-participants';
import MeetingOnlineInviteScreen from '../../app/meeting/online-invite';
import MeetingOnlineDetailScreen from '../../app/meeting/online-detail';
import MeetingOnlineSummaryScreen from '../../app/meeting/online-summary';
import CloudScreen from '../../app/cloud/index';
import AnnouncementListScreen from '../../app/announcement/index';
import AnnouncementDetailScreen from '../../app/announcement/[id]';
import NewsListScreen from '../../app/news/index';
import NewsDetailScreen from '../../app/news/[id]';
import SearchScreen from '../../app/search/index';
import ScanScreen from '../../app/scan/index';
import BiCallbackScreen from '../../app/bi-callback';
import AgreementScreen from '../../app/agreement';
import PhoneCodeScreen from '../../app/phone-code';
import SettingsScreen from '../../app/settings';
import SettingsNotificationScreen from '../../app/settings/notification';
import SettingsGeneralScreen from '../../app/settings/general';
import SettingsAccountScreen from '../../app/settings/account';
import SettingsChangePasswordScreen from '../../app/settings/change-password';
import UpdateMobileScreen from '../../app/settings/update-mobile';
import SettingsLocaleScreen from '../../app/settings/locale';
import ModalScreen from '../../app/modal';
import ImRoomScreen from '../../app/im/room/[roomId]';
import ImGroupScreen from '../../app/im/group/[roomId]';
import ImIncomingCallScreen from '../../app/im/incoming-call';
import ImGroupCallInviteScreen from '../../app/im/group-call-invite';
import ImRoomDetailScreen from '../../app/im/room-detail';
import ImForwardScreen from '../../app/im/forward';
import ImSearchInRoomScreen from '../../app/im/search-in-room';
import ImGroupSearchMembersScreen from '../../app/im/group-search-members';
import ImCloudFilePickerScreen from '../../app/im/cloud-file-picker';
import ImApprovalPickerScreen from '../../app/im/approval-picker';
import AddGroupMembersScreen from '../../app/im/group/add-members/[roomId]';
import GroupCreateScreen from '../../app/group/create';
import { HarmonyCallWebViewScreen } from '../../src/components/HarmonyCallWebView';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const StackRaw = createStackNavigator<any>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const Stack = { ...StackRaw, Navigator: StackRaw.Navigator as React.ComponentType<any>, Screen: StackRaw.Screen as React.ComponentType<any> };

function CustomHeader({ title, translationKey }: { title?: string; translationKey?: string }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const displayTitle = translationKey ? t(translationKey) : title || '';
  return (
    <View style={[hStyles.header, { paddingTop: insets.top }]}>
      <View style={hStyles.headerInner}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={hStyles.backBtn}
        >
          <Text style={hStyles.backArrow}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={hStyles.headerTitle}>{displayTitle}</Text>
        <View style={hStyles.backBtn} />
      </View>
      <OfflineBanner mode="inline" />
    </View>
  );
}

const hStyles = StyleSheet.create({
  header: { backgroundColor: Theme.bgWhite },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  backArrow: {
    fontSize: 32,
    lineHeight: 34,
    color: Theme.textPrimary,
    fontWeight: '300',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
  },
});

export function MainStack({ initialRouteName }: { initialRouteName?: string }) {
  const { t } = useTranslation();
  return (
    <ApprovalSelectProvider>
    <ApprovalApplicantFilterProvider>
    <Stack.Navigator
      initialRouteName={initialRouteName ?? '(tabs)'}
      screenOptions={{
        headerShown: false,
        detachInactiveScreens: false,
      }}
      screenListeners={{ focus: () => Keyboard.dismiss() }}
    >
      <Stack.Screen name="(tabs)" component={TabNavigator} />
      <Stack.Screen name="approval" component={ApprovalScreen} />
      <Stack.Screen name="approval-detail" component={ApprovalDetailScreen} />
      <Stack.Screen name="approval-create" component={ApprovalCreateScreen} />
      <Stack.Screen name="approval-select-approvers" component={ApprovalSelectApprovers} options={{ headerShown: true, header: () => <CustomHeader title="选择审批人" /> }} />
      <Stack.Screen name="approval-select-applicant" component={ApprovalSelectApplicant} options={{ headerShown: true, header: () => <CustomHeader title="选择申请人" /> }} />
      <Stack.Screen name="attendance" component={AttendanceTabs} />
      <Stack.Screen name="report" component={ReportModule} />
      <Stack.Screen
        name="contact-detail"
        component={ContactDetailScreen}
        options={{
          headerShown: true,
          header: () => <CustomHeader translationKey="contacts.contactDetailTitle" />
        }}
      />
      <Stack.Screen name="org-structure" component={OrgStructureScreen} />
      <Stack.Screen name="saved-groups" component={SavedGroupsScreen} />
      <Stack.Screen name="group-create" component={GroupCreateScreen} />
      <Stack.Screen name="group-add-members" component={AddGroupMembersScreen} />
      <Stack.Screen name="im-room" component={ImRoomScreen} />
      <Stack.Screen name="im-group" component={ImGroupScreen} />
      <Stack.Screen name="im-incoming-call" component={ImIncomingCallScreen} />
      <Stack.Screen name="im-group-call-invite" component={ImGroupCallInviteScreen} />
      <Stack.Screen name="harmony-call" component={HarmonyCallWebViewScreen} />
      <Stack.Screen name="im-room-detail" component={ImRoomDetailScreen} />
      <Stack.Screen name="im-forward" component={ImForwardScreen} />
      <Stack.Screen name="im-search-in-room" component={ImSearchInRoomScreen} />
      <Stack.Screen name="im-group-search-members" component={ImGroupSearchMembersScreen} />
      <Stack.Screen name="im-cloud-file-picker" component={ImCloudFilePickerScreen} />
      <Stack.Screen name="im-approval-picker" component={ImApprovalPickerScreen} />
      <Stack.Screen name="notify" component={NotifyListScreen} options={{ headerShown: true, header: () => <CustomHeader title="工作通知" /> }} />
      <Stack.Screen name="notify-detail" component={NotifyDetailScreen} options={{ headerShown: true, header: () => <CustomHeader title="通知详情" /> }} />
      <Stack.Screen name="meeting" component={MeetingRoomListScreen} />
      <Stack.Screen name="meeting-book" component={MeetingBookScreen} />
      <Stack.Screen name="meeting-my" component={MeetingMyScreen} />
      <Stack.Screen name="meeting-online-list" component={MeetingOnlineListScreen} />
      <Stack.Screen name="meeting-online-create" component={MeetingOnlineCreateScreen} />
      <Stack.Screen name="meeting-select-participants" component={MeetingSelectParticipantsScreen} />
      <Stack.Screen name="meeting-online-invite" component={MeetingOnlineInviteScreen} />
      <Stack.Screen name="meeting-online-detail" component={MeetingOnlineDetailScreen} />
      <Stack.Screen name="meeting-online-summary" component={MeetingOnlineSummaryScreen} />
      <Stack.Screen name="cloud" component={CloudScreen} />
      <Stack.Screen name="announcement" component={AnnouncementListScreen} />
      <Stack.Screen name="announcement-detail" component={AnnouncementDetailScreen} />
      <Stack.Screen name="news" component={NewsListScreen} />
      <Stack.Screen name="news-detail" component={NewsDetailScreen} />
      <Stack.Screen name="search" component={SearchScreen} />
      <Stack.Screen name="scan" component={ScanScreen} />
      <Stack.Screen name="bi-callback" component={BiCallbackScreen} />
      <Stack.Screen name="login" component={LoginScreen} />
      <Stack.Screen name="agreement" component={AgreementScreen} />
      <Stack.Screen name="phone-code" component={PhoneCodeScreen} />
      <Stack.Screen name="settings" component={SettingsScreen} />
      <Stack.Screen name="settings-notification" component={SettingsNotificationScreen} options={{ headerShown: true, header: () => <CustomHeader title="消息通知" /> }} />
      <Stack.Screen name="settings-general" component={SettingsGeneralScreen} options={{ headerShown: true, header: () => <CustomHeader title="通用" /> }} />
      <Stack.Screen name="settings-account" component={SettingsAccountScreen} options={{ headerShown: true, header: () => <CustomHeader title="账号与安全" /> }} />
      <Stack.Screen name="settings-change-password" component={SettingsChangePasswordScreen} options={{ headerShown: true, header: () => <CustomHeader title="修改密码" /> }} />
      <Stack.Screen name="settings-update-mobile" component={UpdateMobileScreen} options={{ headerShown: true, header: () => <CustomHeader title="修改手机号" /> }} />
      <Stack.Screen name="settings-locale" component={SettingsLocaleScreen} options={{ headerShown: true, header: () => <CustomHeader title="语言与地区" /> }} />
      <Stack.Screen name="modal" component={ModalScreen} />
    </Stack.Navigator>
    </ApprovalApplicantFilterProvider>
    </ApprovalSelectProvider>
  );
}
