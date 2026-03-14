/**
 * react-native-paper shim for HarmonyOS RNOH builds.
 * 鸿蒙端提供 Snackbar 等组件的空实现，避免 Metro 解析失败。
 */
const React = require('react');
const { View, Text } = require('react-native');

function Snackbar({ visible, onDismiss, duration, children }) {
  if (!visible) return null;
  if (duration && duration > 0) {
    setTimeout(() => onDismiss?.(), duration);
  }
  return React.createElement(
    View,
    { style: { padding: 12, backgroundColor: '#323232', margin: 8, borderRadius: 4 } },
    React.createElement(Text, { style: { color: '#fff', fontSize: 14 } }, children)
  );
}

module.exports = {
  Snackbar,
};
