/**
 * MyApprovalFilterBar 工具函数
 */
import type { CategorySimple } from '@/src/services/bpm/category';
import type { ProcessDefinitionItem } from '@/src/services/bpm/definition';
import { formatDateRangeShort } from './approvalUtils';
import type { ApprovalSubTab } from './approvalConstants';
import type { Applicant } from './myApprovalFilterBarConstants';

type DoneStatusOption = { label: string; value: number | undefined };
type CcReadOption = { label: string; value: 'all' | 'read' | 'unread' };

export function computeFilterBarContentPadding(
  filterScrollW: number,
  filterContentW: number
): number {
  return filterScrollW > 0 && filterContentW > 0 && filterContentW < filterScrollW
    ? Math.round((filterScrollW - filterContentW) / 2)
    : 16;
}

export function getFilterLabels(params: {
  subTab: ApprovalSubTab;
  categories: CategorySimple[];
  definitions: ProcessDefinitionItem[];
  applicants: Applicant[];
  filterCategory: string;
  filterProcessKey: string;
  filterCreateTime: [string, string] | null;
  filterDoneStatus: number | undefined;
  filterCcStatus: number | undefined;
  filterCcRead: 'all' | 'read' | 'unread';
  doneStatusOpts: DoneStatusOption[];
  ccReadOpts: CcReadOption[];
  t: (key: string, opts?: { count?: number }) => string;
}) {
  const {
    subTab,
    categories,
    definitions,
    applicants,
    filterCategory,
    filterProcessKey,
    filterCreateTime,
    filterDoneStatus,
    filterCcStatus,
    filterCcRead,
    doneStatusOpts,
    ccReadOpts,
    t,
  } = params;

  const categoryLabel = filterCategory
    ? (categories.find((c) => c.code === filterCategory)?.name ??
        t('approval.filter.selected'))
    : t('approval.filter.templateType');

  const processLabel = filterProcessKey
    ? (definitions.find((d) => d.key === filterProcessKey)?.name ??
        t('approval.filter.selected'))
    : t('approval.filter.process');

  const doneStatusLabel =
    filterDoneStatus === undefined
      ? t('approval.filter.approvalStatus')
      : doneStatusOpts.find((o) => o.value === filterDoneStatus)?.label ??
        t('approval.filter.selected');

  const ccReadLabel =
    ccReadOpts.find((o) => o.value === filterCcRead)?.label ??
    t('approval.filter.readStatus');

  const ccStatusLabel =
    filterCcStatus === undefined
      ? t('approval.filter.approvalStatus')
      : doneStatusOpts.find((o) => o.value === filterCcStatus)?.label ??
        t('approval.filter.selected');

  const dateLabel = filterCreateTime
    ? formatDateRangeShort(filterCreateTime)
    : subTab === 'done'
      ? t('approval.filter.handleDate')
      : t('approval.filter.arriveDate');

  const dateTitle =
    subTab === 'done'
      ? t('approval.filter.handleDate')
      : t('approval.filter.arriveDate');

  const applicantLabel =
    applicants.length === 0
      ? t('approval.filter.applicant')
      : applicants.length === 1
        ? applicants[0].name
        : t('approval.filter.selectedCount', { count: applicants.length });

  return {
    categoryLabel,
    processLabel,
    doneStatusLabel,
    ccReadLabel,
    ccStatusLabel,
    dateLabel,
    dateTitle,
    applicantLabel,
  };
}
