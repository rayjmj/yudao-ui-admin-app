import React, { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import { useAppRouter } from '@/src/platform/useAppRouter';
import type { CategorySimple } from '@/src/services/bpm/category';
import type { ProcessDefinitionItem } from '@/src/services/bpm/definition';
import {
  DONE_STATUS_OPTIONS,
  CC_READ_OPTIONS,
  type ApprovalSubTab,
} from '@/src/features/approval/approvalConstants';
import type { FilterModalType } from '@/src/features/approval/myApprovalFilterBarConstants';
import { FILTER_BAR_ACTIVE_COLOR } from '@/src/features/approval/myApprovalFilterBarConstants';
import { myApprovalFilterBarStyles } from '@/src/features/approval/myApprovalFilterBarStyles';
import {
  computeFilterBarContentPadding,
  getFilterLabels,
} from '@/src/features/approval/myApprovalFilterBarUtils';
import { ApprovalDateRangeFilterModal } from './ApprovalDateRangeFilterModal';
import { FilterItem, FilterItemDate } from './MyApprovalFilterBarFilterItem';
import { MyApprovalFilterOptionModal } from './MyApprovalFilterOptionModal';
import { Theme } from '@/constants/theme';

type Applicant = { id: number; name: string };

type Props = {
  subTab: ApprovalSubTab;
  categories: CategorySimple[];
  definitions: ProcessDefinitionItem[];
  applicants: Applicant[];
  filterCategory: string;
  setFilterCategory: (v: string) => void;
  filterProcessKey: string;
  setFilterProcessKey: (v: string) => void;
  filterCreateTime: [string, string] | null;
  setFilterCreateTime: (v: [string, string] | null) => void;
  filterDoneStatus: number | undefined;
  setFilterDoneStatus: (v: number | undefined) => void;
  filterCcStatus: number | undefined;
  setFilterCcStatus: (v: number | undefined) => void;
  filterCcRead: 'all' | 'read' | 'unread';
  setFilterCcRead: (v: 'all' | 'read' | 'unread') => void;
  batchMode: boolean;
  onToggleBatchMode: () => void;
  updateQueryCreateTime: (range: [string, string] | null) => void;
  t: (key: string, opts?: { count?: number }) => string;
};

export function MyApprovalFilterBar({
  subTab,
  categories,
  definitions,
  applicants,
  filterCategory,
  setFilterCategory,
  filterProcessKey,
  setFilterProcessKey,
  filterCreateTime,
  setFilterCreateTime,
  filterDoneStatus,
  setFilterDoneStatus,
  filterCcStatus,
  setFilterCcStatus,
  filterCcRead,
  setFilterCcRead,
  batchMode,
  onToggleBatchMode,
  updateQueryCreateTime,
  t,
}: Props) {
  const router = useAppRouter();
  const doneStatusOpts = DONE_STATUS_OPTIONS(t);
  const ccReadOpts = CC_READ_OPTIONS(t);
  const [modalFilter, setModalFilter] = useState<FilterModalType>(null);
  const [filterScrollW, setFilterScrollW] = useState(0);
  const [filterContentW, setFilterContentW] = useState(0);
  const filterScrollWRef = useRef(0);
  const filterContentWRef = useRef(0);

  const labels = getFilterLabels({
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
  });

  const filterBarContentPadding = computeFilterBarContentPadding(
    filterScrollW,
    filterContentW
  );

  const handleDateConfirm = (range: [string, string]) => {
    setModalFilter(null);
    updateQueryCreateTime(range);
  };
  const handleDateClear = () => {
    setModalFilter(null);
    updateQueryCreateTime(null);
  };
  const clearDateAndClose = () => {
    setModalFilter(null);
    updateQueryCreateTime(null);
  };

  const goSelectApplicant = () => router.push('/approval/select-applicant' as any);

  const batchIcon = (
    <View style={myApprovalFilterBarStyles.filterBatchIconWrap}>
      <IconFA
        name={batchMode ? 'times-circle' : 'check-square-o'}
        size={14}
        color={batchMode ? FILTER_BAR_ACTIVE_COLOR : Theme.textSecondary}
      />
    </View>
  );

  const dateFilter = (
    <FilterItemDate
      label={labels.dateLabel}
      hasValue={filterCreateTime != null}
      onPress={() => setModalFilter('date')}
      onClear={clearDateAndClose}
    />
  );

  return (
    <>
      <View style={myApprovalFilterBarStyles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (Math.abs(w - filterScrollWRef.current) > 1) {
              filterScrollWRef.current = w;
              setFilterScrollW(w);
            }
          }}
          contentContainerStyle={[
            myApprovalFilterBarStyles.filterBarScrollContent,
            { paddingHorizontal: filterBarContentPadding },
          ]}
        >
          <View
            style={myApprovalFilterBarStyles.filterBarInner}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (Math.abs(w - filterContentWRef.current) > 1) {
                filterContentWRef.current = w;
                setFilterContentW(w);
              }
            }}
          >
            {subTab === 'done' && (
              <>
                <FilterItem
                  label={labels.doneStatusLabel}
                  active={filterDoneStatus !== undefined}
                  onPress={() => setModalFilter('status')}
                />
                <FilterItem
                  label={labels.categoryLabel}
                  active={!!filterCategory}
                  onPress={() => setModalFilter('category')}
                />
                <FilterItem
                  label={labels.applicantLabel}
                  active={applicants.length > 0}
                  onPress={goSelectApplicant}
                />
                {dateFilter}
              </>
            )}
            {subTab === 'cc' && (
              <>
                <FilterItem
                  label={labels.ccReadLabel}
                  active={filterCcRead !== 'all'}
                  onPress={() => setModalFilter('ccRead')}
                />
                <FilterItem
                  label={labels.ccStatusLabel}
                  active={filterCcStatus !== undefined}
                  onPress={() => setModalFilter('ccStatus')}
                />
                <FilterItem
                  label={labels.categoryLabel}
                  active={!!filterCategory}
                  onPress={() => setModalFilter('category')}
                />
                <FilterItem
                  label={labels.applicantLabel}
                  active={applicants.length > 0}
                  onPress={goSelectApplicant}
                />
                {dateFilter}
              </>
            )}
            {subTab === 'pending' && (
              <>
                <FilterItem
                  label={t('approval.filter.batch')}
                  active={batchMode}
                  onPress={onToggleBatchMode}
                  leftElement={batchIcon}
                  showCaret={false}
                />
                <FilterItem
                  label={labels.categoryLabel}
                  active={!!filterCategory}
                  onPress={() => setModalFilter('category')}
                />
                <FilterItem
                  label={labels.processLabel}
                  active={!!filterProcessKey}
                  onPress={() => setModalFilter('process')}
                />
                <FilterItem
                  label={labels.applicantLabel}
                  active={applicants.length > 0}
                  onPress={goSelectApplicant}
                />
                {dateFilter}
              </>
            )}
          </View>
        </ScrollView>
      </View>

      <ApprovalDateRangeFilterModal
        visible={modalFilter === 'date'}
        title={labels.dateTitle}
        value={filterCreateTime}
        onConfirm={handleDateConfirm}
        onClear={handleDateClear}
        onClose={() => setModalFilter(null)}
      />

      <MyApprovalFilterOptionModal
        visible={!!modalFilter && modalFilter !== 'date'}
        modalFilter={modalFilter}
        doneStatusOpts={doneStatusOpts}
        ccReadOpts={ccReadOpts}
        categories={categories}
        definitions={definitions}
        onClose={() => setModalFilter(null)}
        onSelectStatus={setFilterDoneStatus}
        onSelectCcRead={setFilterCcRead}
        onSelectCcStatus={setFilterCcStatus}
        onSelectCategory={setFilterCategory}
        onSelectProcess={setFilterProcessKey}
        t={t}
      />
    </>
  );
}
