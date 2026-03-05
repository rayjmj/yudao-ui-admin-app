/**
 * FontAwesome 图标抽象：iOS/Android 用 @expo/vector-icons；鸿蒙端依赖 font.registerFont。
 */
import React from 'react';
import { ViewStyle, TextStyle } from 'react-native';

export type IconFAProps = {
  name: string;
  size?: number;
  color?: string;
  style?: ViewStyle | TextStyle;
};

export function IconFA(props: IconFAProps) {
  const FontAwesome = require('@expo/vector-icons/FontAwesome').default;
  return <FontAwesome {...props} />;
}
