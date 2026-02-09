/**
 * 写汇报时选择的「汇报对象」列表，在 create 页与 select-receivers 页之间共享
 */
import React, { createContext, useContext, useState, useCallback } from 'react';

export interface ReceiverItem {
  id: number;
  name: string;
}

type SetReceiverList = (list: ReceiverItem[]) => void;

const ReportReceiverContext = createContext<{
  receiverList: ReceiverItem[];
  setReceiverList: SetReceiverList;
} | null>(null);

export function ReportReceiverProvider({ children }: { children: React.ReactNode }) {
  const [receiverList, setReceiverList] = useState<ReceiverItem[]>([]);
  return (
    <ReportReceiverContext.Provider value={{ receiverList, setReceiverList }}>
      {children}
    </ReportReceiverContext.Provider>
  );
}

export function useReportReceivers() {
  const ctx = useContext(ReportReceiverContext);
  if (!ctx) {
    return {
      receiverList: [] as ReceiverItem[],
      setReceiverList: ((() => {}) as SetReceiverList),
    };
  }
  return ctx;
}
