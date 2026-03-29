import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { Animated, Dimensions } from 'react-native';

const SIDEBAR_WIDTH = Math.min(Dimensions.get('window').width * 0.78, 320);

type SidebarContextValue = {
  visible: boolean;
  openSidebar: () => void;
  closeSidebar: () => void;
  slideAnim: Animated.Value;
  sidebarWidth: number;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const slideAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;

  const openSidebar = useCallback(() => {
    setVisible(true);
    Animated.timing(slideAnim, { toValue: 0, duration: 250, useNativeDriver: true }).start();
  }, [slideAnim]);

  const closeSidebar = useCallback(() => {
    Animated.timing(slideAnim, { toValue: -SIDEBAR_WIDTH, duration: 200, useNativeDriver: true }).start(() => {
      setVisible(false);
    });
  }, [slideAnim]);

  return (
    <SidebarContext.Provider value={{ visible, openSidebar, closeSidebar, slideAnim, sidebarWidth: SIDEBAR_WIDTH }}>
      {children}
    </SidebarContext.Provider>
  );
}

export function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) throw new Error('useSidebar must be used within SidebarProvider');
  return ctx;
}
