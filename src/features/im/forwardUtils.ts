/**
 * 消息转发页工具函数
 */
import { getSimplePostList } from '@/src/services/post';

/** 删除最后一个字符/表情，避免 emoji 被拆成 � */
export function deleteLastChar(str: string): string {
  if (!str.length) return str;
  if (typeof Intl?.Segmenter === 'function') {
    const seg = new Intl.Segmenter('zh', { granularity: 'grapheme' });
    const arr = [...seg.segment(str)];
    arr.pop();
    return arr.map((s) => s.segment).join('');
  }
  const last = str.charCodeAt(str.length - 1);
  if (last >= 0xdc00 && last <= 0xdfff && str.length >= 2) return str.slice(0, -2);
  return str.slice(0, -1);
}

export function getPostName(
  postMap: Map<number | string, string>,
  postIds: number[] | string[] | undefined,
  employeeLabel: string
): string {
  if (!postIds || postIds.length === 0) return employeeLabel;
  const first = postIds[0];
  return postMap.get(first) ?? postMap.get(Number(first)) ?? postMap.get(String(first)) ?? employeeLabel;
}

export async function loadPostsMap(): Promise<Map<number | string, string>> {
  try {
    const list = await getSimplePostList();
    const map = new Map<number | string, string>();
    list.forEach((p) => {
      if (p.id != null) {
        map.set(p.id, p.name);
        map.set(String(p.id), p.name);
      }
    });
    return map;
  } catch {
    return new Map();
  }
}
