/**
 * 加入会议/通话按钮冷却 — 点击后显示 loading，防止反复点击导致小窗被误关
 * 仅鸿蒙端生效
 */
import { useState, useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

const COOLDOWN_MS = 1500;
const SHORT_COOLDOWN_MS = 400; // 弹窗冷却期内再次点击：仅短时 loading 作为反馈，不弹 Toast
const isHarmony = (Platform.OS as string) === 'harmony';

export function useJoinCallCooldown() {
  const [frozen, setFrozen] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startCooldown = useCallback((durationMs: number = COOLDOWN_MS) => {
    if (!isHarmony) return;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setFrozen(true);
    timeoutRef.current = setTimeout(() => {
      setFrozen(false);
      timeoutRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
  }, []);

  return { startCooldown, frozen };
}
