/**
 * expo-router shim for HarmonyOS RNOH builds.
 * Provides noop/stub exports so Metro can bundle app/ files that import expo-router.
 */
const React = require('react');
const { View, Text } = require('react-native');

function noop() {}
function noopComponent(props) {
  return props.children || null;
}

const Stack = {
  Screen: noopComponent,
  Navigator: noopComponent,
};
const Tabs = {
  Screen: noopComponent,
  Navigator: noopComponent,
};

function Link(props) {
  return React.createElement(Text, null, props.children);
}

function Redirect() {
  return null;
}

function useRouter() {
  return {
    push: noop,
    replace: noop,
    back: noop,
    canGoBack: () => false,
    navigate: noop,
    setParams: noop,
  };
}

function useLocalSearchParams() {
  return {};
}

function useGlobalSearchParams() {
  return {};
}

function useSegments() {
  return [];
}

function usePathname() {
  return '/';
}

const router = {
  push: noop,
  replace: noop,
  back: noop,
  canGoBack: () => false,
  navigate: noop,
  setParams: noop,
};

module.exports = {
  Stack,
  Tabs,
  Link,
  Redirect,
  useRouter,
  useLocalSearchParams,
  useGlobalSearchParams,
  useSegments,
  usePathname,
  router,
  useFocusEffect: noop,
  useNavigation: () => ({ navigate: noop, goBack: noop }),
};
