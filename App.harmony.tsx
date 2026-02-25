/**
 * 鸿蒙 RNOH 根组件：裸 RN + React Navigation，与 app/ 路由结构等价。
 * 当前为占位页；后续阶段可逐屏替换为复用 app/** 或鸿蒙专用实现。
 */
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { RootNavigator } from './app-harmony/navigation/RootNavigator';

export default function App() {
  return (
    <NavigationContainer>
      <RootNavigator />
    </NavigationContainer>
  );
}
