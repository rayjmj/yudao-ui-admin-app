/**
 * 我审批的 - 申请人筛选：选择联系人后回写，支持多选，用于按发起人筛选
 */
import React, { createContext, useContext, useState } from 'react';

export interface ApplicantFilterUser {
  id: number;
  name: string;
}

const ApprovalApplicantFilterContext = createContext<{
  applicants: ApplicantFilterUser[];
  setApplicants: (users: ApplicantFilterUser[]) => void;
} | null>(null);

export function ApprovalApplicantFilterProvider({ children }: { children: React.ReactNode }) {
  const [applicants, setApplicants] = useState<ApplicantFilterUser[]>([]);
  return (
    <ApprovalApplicantFilterContext.Provider value={{ applicants, setApplicants }}>
      {children}
    </ApprovalApplicantFilterContext.Provider>
  );
}

export function useApprovalApplicantFilter() {
  const ctx = useContext(ApprovalApplicantFilterContext);
  if (!ctx) {
    return {
      applicants: [] as ApplicantFilterUser[],
      setApplicants: (() => {}) as (u: ApplicantFilterUser[]) => void,
    };
  }
  return ctx;
}
