/**
 * react-native-paper-dates shim for HarmonyOS RNOH builds.
 */
const React = require('react');

function DatePickerModal() {
  return null;
}

function registerTranslation() {}

const zh = {};

module.exports = {
  DatePickerModal,
  registerTranslation,
  zh,
};
