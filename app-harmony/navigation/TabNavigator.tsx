/**
 * 鸿蒙端 Tab 导航：与 app/(tabs) 对应 — index, bi, message, workbench, contacts, me
 * 消息/工作台/通讯录/我的 使用 app/ 下同一页面组件（平台抽象层保证 1:1 行为）。
 */
import React from 'react';
import { Keyboard } from 'react-native';
import { createBottomTabNavigator, type BottomTabHeaderProps } from '@react-navigation/bottom-tabs';
import { IconFA } from '../../src/platform/IconFA';
import { IconIon } from '../../src/platform/IconIon';
import TabHeaderWithSearch from '../../components/TabHeaderWithSearch';
import MessagePlusMenu from '../../components/MessagePlusMenu';
import { hasDataEaseAccess } from '../../src/services/dataease';
import BiTabScreen from '../../app/(tabs)/bi';
import MessageScreen from '../../app/(tabs)/message';
import WorkbenchScreen from '../../app/(tabs)/workbench';
import ContactsScreen from '../../app/(tabs)/contacts';
import MeScreen from '../../app/(tabs)/me';

const Tab = createBottomTabNavigator();

const customHeader = (props: BottomTabHeaderProps) => {
  const { options } = props;
  // headerRight 可能接收 tintColor 等参数，我们的 MessagePlusMenu 不需要，直接调用即可
  const headerRightNode = options.headerRight
    ? (options.headerRight as (p?: unknown) => React.ReactNode)()
    : undefined;
  return <TabHeaderWithSearch title={options.title ?? ''} headerRight={headerRightNode} />;
};

export function TabNavigator() {
  const canAccessDataEase = hasDataEaseAccess();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: 'transparent' },
        headerShadowVisible: false,
        header: customHeader,
        // 防止切换 tab 时 detach 非活跃屏，避免通话小窗被意外关闭
        detachInactiveScreens: false,
      }}
      screenListeners={{ tabPress: () => Keyboard.dismiss() }}
      initialRouteName={canAccessDataEase ? 'bi' : 'message'}
    >
      {canAccessDataEase && (
        <Tab.Screen
          name="bi"
          component={BiTabScreen}
          options={{
            title: '报表',
            tabBarIcon: ({ color }) => <IconFA name="bar-chart" size={24} color={color} style={{ marginBottom: -2 }} />,
          }}
        />
      )}
      <Tab.Screen
        name="message"
        component={MessageScreen}
        options={{
          title: '消息',
          tabBarIcon: ({ color }) => <IconFA name="comments-o" size={24} color={color} style={{ marginBottom: -2 }} />,
          headerRight: () => <MessagePlusMenu />,
        }}
      />
      <Tab.Screen
        name="workbench"
        component={WorkbenchScreen}
        options={{
          title: '工作台',
          tabBarIcon: ({ color }) => <IconIon name="grid-outline" size={24} color={color} style={{ marginBottom: -2 }} />,
        }}
      />
      <Tab.Screen
        name="contacts"
        component={ContactsScreen}
        options={{
          title: '通讯录',
          tabBarIcon: ({ color }) => <IconFA name="user-o" size={24} color={color} style={{ marginBottom: -2 }} />,
        }}
      />
      <Tab.Screen name="me" component={MeScreen} options={{ tabBarButton: () => null }} />
    </Tab.Navigator>
  );
}
