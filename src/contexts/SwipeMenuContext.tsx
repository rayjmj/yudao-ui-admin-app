/**
 * 消息列表滑出菜单：供 header、搜索栏等「无关区域」点击时关闭
 * 由消息页注册 close 回调，其他组件通过 useCloseSwipeMenu 调用
 */
import React, { createContext, useContext, useRef, useCallback } from 'react';

type SwipeMenuContextValue = {
  registerClose: (close: () => void) => () => void;
  close: () => void;
};

const SwipeMenuContext = createContext<SwipeMenuContextValue | null>(null);

export function SwipeMenuProvider({ children }: { children: React.ReactNode }) {
  const closeRef = useRef<(() => void) | null>(null);

  const registerClose = useCallback((close: () => void) => {
    closeRef.current = close;
    return () => { closeRef.current = null; };
  }, []);

  const close = useCallback(() => {
    closeRef.current?.();
  }, []);

  return (
    <SwipeMenuContext.Provider value={{ registerClose, close }}>
      {children}
    </SwipeMenuContext.Provider>
  );
}

export function useCloseSwipeMenu() {
  const ctx = useContext(SwipeMenuContext);
  return ctx?.close ?? null;
}

export function useRegisterSwipeMenuClose() {
  const ctx = useContext(SwipeMenuContext);
  return ctx?.registerClose ?? null;
}
