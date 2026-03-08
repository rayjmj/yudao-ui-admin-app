/**
 * 类型声明：鸿蒙端使用 package.harmony.json 安装 @react-navigation/stack，
 * 主仓为 Expo/RN7 不安装此包，此处仅作后备以通过 TS 检查。
 */
declare module '@react-navigation/stack' {
  import type { ComponentType } from 'react';
  import type { ParamListBase } from '@react-navigation/native';

  export function createStackNavigator<
    ParamList extends ParamListBase = ParamListBase,
  >(): {
    Navigator: ComponentType<{
      screenOptions?: Record<string, unknown>;
      screenListeners?: Record<string, unknown>;
      children: React.ReactNode;
    }>;
    Screen: ComponentType<{
      name: string;
      component: ComponentType<unknown>;
      options?: Record<string, unknown>;
    }>;
  };
}
