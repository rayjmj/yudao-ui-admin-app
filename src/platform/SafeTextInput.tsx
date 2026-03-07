/**
 * 平台安全 TextInput（解决鸿蒙 TextInput 自动抢焦点问题）
 *
 * 鸿蒙问题：输入框即使不显示焦点，触摸仍会被阻断，按钮/ Tab 首次点击无效。
 *
 * 方案（仅 Harmony 生效）：未激活时不渲染真实 TextInput，只渲染占位 View+Text，
 * 完全不在焦点链中，不可能拦截触摸。只有用户点击占位区才挂载真实 TextInput 并聚焦。
 *
 * iOS/Android：直接透传原生 TextInput，零开销。
 */
import React, { forwardRef, useRef, useState, useImperativeHandle } from 'react';
import {
  TextInput,
  View,
  Text,
  Pressable,
  StyleSheet,
  Platform,
  type TextInputProps,
  type ViewStyle,
  type TextStyle,
} from 'react-native';

const SafeTextInput = forwardRef<TextInput, TextInputProps>((props, ref) => {
  if (Platform.OS !== 'harmony') {
    return <TextInput ref={ref} {...props} />;
  }

  const innerRef = useRef<TextInput>(null);
  const [ready, setReady] = useState(false);

  useImperativeHandle(ref, () => innerRef.current as TextInput, []);

  const {
    style,
    value = '',
    placeholder,
    placeholderTextColor = '#999',
    editable = true,
    multiline,
    ...rest
  } = props;

  const handlePlaceholderPress = () => {
    setReady(true);
    setTimeout(() => innerRef.current?.focus(), 50);
  };

  if (!ready) {
    const flatStyle = StyleSheet.flatten(style) as (ViewStyle & TextStyle) | undefined;
    const textColor = flatStyle?.color ?? '#333';
    const fontSize = flatStyle?.fontSize ?? 14;
    const displayText = value || placeholder || '';
    const displayColor = value ? textColor : placeholderTextColor;

    return (
      <Pressable
        style={[styles.placeholder, multiline && styles.placeholderTop, style]}
        onPress={handlePlaceholderPress}
      >
        <Text
          style={[styles.placeholderText, { color: displayColor, fontSize }]}
          numberOfLines={1}
        >
          {displayText || ' '}
        </Text>
      </Pressable>
    );
  }

  return (
    <TextInput
      ref={innerRef}
      {...rest}
      style={style}
      value={value}
      placeholder={placeholder}
      placeholderTextColor={placeholderTextColor}
      editable={editable}
    />
  );
});

SafeTextInput.displayName = 'SafeTextInput';

const styles = StyleSheet.create({
  placeholder: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    justifyContent: 'center',
  },
  placeholderTop: {
    justifyContent: 'flex-start',
  },
  placeholderText: {
    includeFontPadding: false,
  },
});

export default SafeTextInput;
