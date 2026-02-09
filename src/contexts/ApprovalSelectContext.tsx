/**
 * 发起流程时「选择审批人」：在 create 页与 select-approvers 页之间传递当前节点与选择结果，支持通讯录结构多选
 */
import React, { createContext, useContext, useState, useCallback } from 'react';
import type { SystemUserVO } from '@/src/services/systemUser';

export interface PendingApproverNode {
  nodeId: string;
  nodeName: string;
  initialIds: number[];
}

export interface ApproverSelectResult {
  nodeId: string;
  userIds: number[];
  users: SystemUserVO[];
}

const ApprovalSelectContext = createContext<{
  pendingNode: PendingApproverNode | null;
  setPendingNode: (n: PendingApproverNode | null) => void;
  selectResult: ApproverSelectResult | null;
  setSelectResult: (r: ApproverSelectResult | null) => void;
} | null>(null);

export function ApprovalSelectProvider({ children }: { children: React.ReactNode }) {
  const [pendingNode, setPendingNode] = useState<PendingApproverNode | null>(null);
  const [selectResult, setSelectResult] = useState<ApproverSelectResult | null>(null);
  return (
    <ApprovalSelectContext.Provider
      value={{
        pendingNode,
        setPendingNode,
        selectResult,
        setSelectResult,
      }}
    >
      {children}
    </ApprovalSelectContext.Provider>
  );
}

export function useApprovalSelect() {
  const ctx = useContext(ApprovalSelectContext);
  if (!ctx) {
    return {
      pendingNode: null as PendingApproverNode | null,
      setPendingNode: (() => {}) as (n: PendingApproverNode | null) => void,
      selectResult: null as ApproverSelectResult | null,
      setSelectResult: (() => {}) as (r: ApproverSelectResult | null) => void,
    };
  }
  return ctx;
}
