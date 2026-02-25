/**
 * Harmony shim: react-native-maps
 * HarmonyOS 没有 react-native-maps 原生模块，提供空壳组件防止崩溃。
 */
const React = require('react');
const { View } = require('react-native');

function MapView(props) {
  return React.createElement(View, { style: [{ backgroundColor: '#E8EDF2' }, props.style] }, props.children);
}

function Marker() {
  return null;
}

MapView.Marker = Marker;

module.exports = MapView;
module.exports.default = MapView;
module.exports.Marker = Marker;
module.exports.PROVIDER_GOOGLE = 'google';
