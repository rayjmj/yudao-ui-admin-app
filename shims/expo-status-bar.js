/**
 * expo-status-bar shim for HarmonyOS RNOH builds.
 */
const React = require('react');

function StatusBar() {
  return null;
}

module.exports = {
  StatusBar,
  setStatusBarStyle: () => {},
  setStatusBarHidden: () => {},
  setStatusBarBackgroundColor: () => {},
  setStatusBarTranslucent: () => {},
};
