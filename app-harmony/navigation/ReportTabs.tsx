/**
 * 汇报模块 - 底部 Tab 导航 + 外层 Stack（对应 Expo 端 app/report/_layout.tsx + (tabs)/_layout.tsx）
 * Tab：写汇报 / 我的汇报
 * Stack 子页面：写汇报详情、选择汇报对象、汇报详情、我提交的、我收到的
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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

function CustomHeader({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  return (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      <View style={styles.headerInner}>
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.5}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.backBtn}
        >
          <Text style={styles.backArrow}>{'‹'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={styles.backBtn} />
      </View>
    </View>
  );
}

function ReportTabNavigator() {
  return (
    <Tab.Navigator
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
          height: Platform.OS === 'ios' ? 84 : 60,
          paddingBottom: Platform.OS === 'ios' ? 28 : 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '500' },
      }}
    >
      <Tab.Screen
        name="write"
        component={WriteReportTab}
        options={{
          title: '写汇报',
          tabBarIcon: ({ color }) => <IconFA name="pencil-square-o" size={20} color={color} />,
          headerTitle: '汇报',
        }}
      />
      <Tab.Screen
        name="mine"
        component={MineReportTab}
        options={{
          title: '我的汇报',
          tabBarIcon: ({ color }) => <IconFA name="list-alt" size={20} color={color} />,
          headerTitle: '我的汇报',
        }}
      />
    </Tab.Navigator>
  );
}

export default function ReportModule() {
  return (
    <ReportReceiverProvider>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="report-tabs" component={ReportTabNavigator} />
        <Stack.Screen
          name="report-create"
          component={ReportCreateScreen}
          options={{ headerShown: true, header: () => <CustomHeader title="写汇报" /> }}
        />
        <Stack.Screen
          name="report-detail"
          component={ReportDetailScreen}
          options={{ headerShown: true, header: () => <CustomHeader title="汇报详情" /> }}
        />
        <Stack.Screen
          name="select-receivers"
          component={ReportSelectReceivers}
          options={{ headerShown: true, header: () => <CustomHeader title="选择汇报对象" /> }}
        />
        <Stack.Screen
          name="report-my"
          component={ReportMyScreen}
          options={{ headerShown: true, header: () => <CustomHeader title="我提交的" /> }}
        />
        <Stack.Screen
          name="report-received"
          component={ReportReceivedScreen}
          options={{ headerShown: true, header: () => <CustomHeader title="我收到的" /> }}
        />
      </Stack.Navigator>
    </ReportReceiverProvider>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: Theme.bgWhite },
  headerInner: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backBtn: { width: 32, alignItems: 'flex-start', justifyContent: 'center' },
  backArrow: { fontSize: 32, lineHeight: 34, color: Theme.textPrimary, fontWeight: '300' },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: Theme.textPrimary,
  },
});
