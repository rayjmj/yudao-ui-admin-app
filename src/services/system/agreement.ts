/**
 * 系统协议接口（公开接口，无需登录）
 */
import { get } from '@/src/services/api';

export interface AgreementVO {
  id: number;
  type: string;
  title: string;
  content: string;
  version?: string;
  createTime?: string;
}

/** 根据类型获取协议（公开接口，登录页协议链接等使用） */
export async function getAgreementByType(type: string): Promise<AgreementVO> {
  const url = `/system/agreement/get-by-type?type=${encodeURIComponent(type)}`;
  const vo = await get<AgreementVO>(url);
  const result = (vo ?? {}) as AgreementVO;
  if (result && typeof result === 'object' && result.content === undefined) {
    (result as unknown as Record<string, unknown>).content = '';
  }
  return result;
}
