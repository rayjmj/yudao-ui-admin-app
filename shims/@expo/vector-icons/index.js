/**
 * @expo/vector-icons shim for HarmonyOS RNOH builds.
 * Provides noop icon components so Metro can bundle files that import vector icons.
 */
const React = require('react');
const { Text } = require('react-native');

function createIconComponent(name) {
  function IconStub(props) {
    return React.createElement(Text, { style: [{ textAlign: 'center' }, props.style] }, '•');
  }
  IconStub.displayName = name;
  IconStub.font = {};
  return IconStub;
}

const FontAwesome = createIconComponent('FontAwesome');
const Ionicons = createIconComponent('Ionicons');
const MaterialIcons = createIconComponent('MaterialIcons');
const MaterialCommunityIcons = createIconComponent('MaterialCommunityIcons');
const Feather = createIconComponent('Feather');
const AntDesign = createIconComponent('AntDesign');
const Entypo = createIconComponent('Entypo');
const EvilIcons = createIconComponent('EvilIcons');
const Foundation = createIconComponent('Foundation');
const Octicons = createIconComponent('Octicons');
const SimpleLineIcons = createIconComponent('SimpleLineIcons');
const Zocial = createIconComponent('Zocial');

module.exports = {
  FontAwesome,
  Ionicons,
  MaterialIcons,
  MaterialCommunityIcons,
  Feather,
  AntDesign,
  Entypo,
  EvilIcons,
  Foundation,
  Octicons,
  SimpleLineIcons,
  Zocial,
  createIconSet: () => createIconComponent('CustomIcon'),
  createIconSetFromFontello: () => createIconComponent('FontelloIcon'),
  createIconSetFromIcoMoon: () => createIconComponent('IcoMoonIcon'),
};
