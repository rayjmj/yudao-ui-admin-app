/**
 * 汇报模块 - 底部 Tab 导航 + 外层 Stack（对应 Expo 端 app/report/_layout.tsx + (tabs)/_layout.tsx）
 * Tab：写汇报 / 我的汇报；Stack 子页面标题均走 i18n，切换语言后同步更新
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { IconFA } from '../../src/platform/IconFA';
import { useAppRouter } from '../../src/platform/useAppRouter';
import { ReportReceiverProvider } from '../../src/contexts/ReportReceiverContext';
import { Theme, ReportTheme } from '../../constants/theme';
import WriteReportTab from '../../app/report/(tabs)/index';
import MineReportTab from '../../app/report/(tabs)/mine';
import ReportCreateScreen from '../../app/report/create/[templateId]';
import ReportDetailScreen from '../../app/report/detail/[id]';
import ReportSelectReceivers from '../../app/report/select-receivers';
import ReportMyScreen from '../../app/report/my';
import ReportReceivedScreen from '../../app/report/received';
import { ReportStackHeader } from '../../components/ReportStackHeader';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

const TAB_ACTIVE = ReportTheme.primary;
const TAB_INACTIVE = '#999';

function BackButton() {
  const router = useAppRouter();
  return (
    <TouchableOpacity
      onPress={() => router.back()}
      activeOpacity={0.5}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
    >
      <Text style={styles.backArrow}>{'‹'}</Text>
    </TouchableOpacity>
  );
}

function ReportTabNavigator() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.min(Math.max(insets.bottom, 8), 34);
  return (
    <Tab.Navigator
      key={i18n.language}
      screenOptions={{
        headerStyle: { backgroundColor: Theme.bgWhite },
        headerTitleStyle: { fontSize: 17, fontWeight: '600', color: Theme.textPrimary },
        headerTitleAlign: 'center',
        headerShadowVisible: false,
        headerLeft: () => <BackButton />,
        headerLeftContainerStyle: { paddingLeft: 16 },
        tabBarActiveTintColor: TAB_ACTIVE,
        tabBarInactiveTintColor: TAB_INACTIVE,
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 0.5,
          borderTopColor: ReportTheme.border,
          height: 52 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '500' },
      }}
    >
      <Tab.Screen
        name="write"
        component={WriteReportTab}
        options={{
          title: t('report.write'),
          tabBarIcon: ({ color }) => <IconFA name="pencil-square-o" size={20} color={color} />,
          headerTitle: t('report.title'),
        }}
      />
      <Tab.Screen
        name="mine"
        component={MineReportTab}
        options={{
          title: t('report.mine'),
          tabBarIcon: ({ color }) => <IconFA name="list-alt" size={20} color={color} />,
          headerTitle: t('report.mine'),
        }}
      />
    </Tab.Navigator>
  );
}

export default function ReportModule() {
  const { t, i18n } = useTranslation();
  return (
    <ReportReceiverProvider>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="report-tabs" component={ReportTabNavigator} />
        <Stack.Screen
          name="report-create"
          component={ReportCreateScreen}
          options={{ headerShown: true, header: () => <ReportStackHeader title={t('report.write')} /> }}
        />
        <Stack.Screen
          name="report-detail"
          component={ReportDetailScreen}
          options={{ headerShown: true, header: () => <ReportStackHeader title={t('report.detailTitle')} /> }}
        />
        <Stack.Screen
          name="select-receivers"
          component={ReportSelectReceivers}
          options={{ headerShown: true, header: () => <ReportStackHeader title={t('report.selectReceivers')} /> }}
        />
        <Stack.Screen
          name="report-my"
          component={ReportMyScreen}
          options={{ headerShown: true, header: () => <ReportStackHeader title={t('report.submitted')} /> }}
        />
        <Stack.Screen
          name="report-received"
          component={ReportReceivedScreen}
          options={{ headerShown: true, header: () => <ReportStackHeader title={t('report.received')} /> }}
        />
      </Stack.Navigator>
    </ReportReceiverProvider>
  );
}

const styles = StyleSheet.create({
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
});
