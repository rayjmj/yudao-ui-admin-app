/**
 * Tab 切换防护 — 切换后短时间内忽略 WebView 的 call-ended，避免小窗被误关
 */
const justSwitchedRef = { current: false };
let clearTimer: ReturnType<typeof setTimeout> | null = null;
const GUARD_MS = 4500;

export function getTabSwitchGuardRef(): { current: boolean } {
  return justSwitchedRef;
}

export function setTabJustSwitched(): void {
  justSwitchedRef.current = true;
  if (clearTimer) clearTimeout(clearTimer);
  clearTimer = setTimeout(() => {
    justSwitchedRef.current = false;
    clearTimer = null;
  }, GUARD_MS);
}
