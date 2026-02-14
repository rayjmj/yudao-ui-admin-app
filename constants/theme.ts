/**
 * 企业微信风格设计变量（与 app-mobile 一致）
 * 尺寸按 750 设计稿，此处 2rpx ≈ 1px 便于 RN 使用
 */
export const Theme = {
  primary: '#07c160',
  primaryBlue: '#576b95',
  textPrimary: '#191919',
  textSecondary: '#888',
  textPlaceholder: '#b2b2b2',
  bgPage: '#edeeef',
  bgWhite: '#fff',
  /** 二级及以后页面 header 背景色（浅灰） */
  bgHeaderSecondary: '#edeeef',
  border: '#e7e7eb',
} as const

/** 设计稿 750 下 rpx → px，简化取一半约等于 375 宽 */
export function rpx(n: number): number {
  return Math.round(n / 2)
}
