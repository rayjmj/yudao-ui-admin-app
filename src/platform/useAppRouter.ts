/**
 * 路由抽象：Expo 用 expo-router，鸿蒙用 React Navigation，供 app/ 与 app-harmony 共用同一页面组件时 1:1 行为。
 * 鸿蒙入口需在 NavigationContainer 内使用。
 * 鸿蒙会议/通话：使用 MeetingModule.openMeeting 而非 navigate('harmony-call')
 */
import { Platform } from 'react-native';
import {
  type PushParams,
  executeHarmonyPush,
  executeHarmonyReplace,
} from './routeHelpers';

const isHarmony = (Platform.OS as string) === 'harmony';

function useAppRouterExpo() {
  const { useRouter } = require('expo-router');
  return useRouter();
}

function useAppRouterHarmony() {
  const { useNavigation } = require('@react-navigation/native') as {
    useNavigation: () => {
      navigate: (a: string, b?: object) => void;
      replace?: (a: string) => void;
      dispatch: (action: any) => void;
      getParent: () => { reset: (r: object) => void; dispatch: (action: any) => void } | undefined;
      goBack?: () => void;
    };
  };
  const { CommonActions } = require('@react-navigation/native') as {
    CommonActions: { goBack: () => any };
  };
  const navigation = useNavigation();

  return {
    push: (pathOrObj: string | { pathname: string; params?: PushParams }, params?: PushParams) => {
      const path = typeof pathOrObj === 'string' ? pathOrObj : pathOrObj.pathname;
      const merged = params ?? (typeof pathOrObj === 'object' ? pathOrObj.params : undefined) ?? {};
      executeHarmonyPush(path, merged, navigation);
    },
    replace: (pathOrObj: string | { pathname: string; params?: PushParams }, params?: PushParams) => {
      const path = typeof pathOrObj === 'string' ? pathOrObj : pathOrObj.pathname;
      const merged = params ?? (typeof pathOrObj === 'object' ? pathOrObj.params : undefined) ?? {};
      executeHarmonyReplace(path, merged, navigation);
    },
    back: () => {
      try {
        if (typeof (navigation as any).goBack === 'function') {
          (navigation as any).goBack();
        } else {
          (navigation as any).dispatch(CommonActions.goBack());
        }
      } catch {
        (navigation as any).dispatch(CommonActions.goBack());
      }
    },
  };
}

export function useAppRouter() {
  if (isHarmony) return useAppRouterHarmony();
  return useAppRouterExpo();
}

export type Router = ReturnType<typeof useAppRouter>;
