/**
 * 构建 ImRoomMainContent 的 props 对象（纯函数，便于测试与复用）
 */
import type { ImRoomMainContentProps } from '@/src/components/im/ImRoomMainContent';

export type BuildImRoomContentPropsParams = ImRoomMainContentProps;

export function buildImRoomContentProps(p: BuildImRoomContentPropsParams): ImRoomMainContentProps {
  return p;
}
