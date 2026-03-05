/**
 * Ionicons 图标抽象：iOS/Android 用 @expo/vector-icons；鸿蒙端依赖 font.registerFont。
 */
import React from 'react';
import { ViewStyle } from 'react-native';

export type IconIonProps = {
  name: string;
  size?: number;
  color?: string;
  style?: ViewStyle;
};

export function IconIon(props: IconIonProps) {
  const { Ionicons } = require('@expo/vector-icons');
  return <Ionicons {...props} />;
}
