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

/** 获取流程分类精简列表 */
export function getCategorySimpleList(): Promise<CategorySimple[]> {
  return get<CategorySimple[]>('/bpm/category/simple-list');
}
