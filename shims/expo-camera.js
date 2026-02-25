/**
 * expo-camera shim for HarmonyOS RNOH builds.
 */
const React = require('react');
const { View } = require('react-native');

function CameraView(props) {
  return React.createElement(View, props, props.children || null);
}

function useCameraPermissions() {
  return [{ status: 'undetermined', granted: false }, function requestPermission() { return Promise.resolve({ status: 'denied', granted: false }); }];
}

module.exports = {
  CameraView,
  useCameraPermissions,
};
