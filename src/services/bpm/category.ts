/**
 * BPM 流程分类接口（与 Web 端共用）
 */
import { get } from '@/src/services/api';

export type CategorySimple = {
  id: number;
  name: string;
  code: string;
  sort: number;
};

/** 统一转为数组：兼容 data 为 [] 或 { list/records } */
function toArray<T>(x: T[] | { list?: T[]; records?: T[] } | null | undefined): T[] {
  if (Array.isArray(x)) return x;
  if (x && typeof x === 'object') {
    if (Array.isArray((x as { list?: T[] }).list)) return (x as { list: T[] }).list;
    if (Array.isArray((x as { records?: T[] }).records)) return (x as { records: T[] }).records;
  }
  return [];
}

/** 获取流程分类精简列表 */
export async function getCategorySimpleList(): Promise<CategorySimple[]> {
  const res = await get<CategorySimple[] | { list?: CategorySimple[]; records?: CategorySimple[] }>(
    '/bpm/category/simple-list'
  );
  return toArray(res);
}
