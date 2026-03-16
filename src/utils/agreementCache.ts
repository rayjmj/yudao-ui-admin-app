import type { AgreementVO } from '@/src/services/system/agreement';

type AgreementType = 'software_agreement' | 'privacy_policy' | string;

let cache: Partial<Record<AgreementType, AgreementVO>> = {};

export function setAgreementCache(type: AgreementType, detail: AgreementVO | null): void {
  if (!detail) return;
  cache = { ...cache, [type]: detail };
}

export function getAgreementCache(type: AgreementType | undefined): AgreementVO | null {
  if (!type) return null;
  return cache[type] ?? null;
}

