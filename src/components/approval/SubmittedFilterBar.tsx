import React, { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { CategorySimple } from '@/src/services/bpm/category';
import type { ProcessDefinitionItem } from '@/src/services/bpm/definition';
import { PROCESS_INSTANCE_STATUS_OPTIONS } from '@/src/features/approval/approvalConstants';
import { formatDateRangeShort } from '@/src/features/approval/approvalUtils';
import { ApprovalDateRangeFilterModal } from './ApprovalDateRangeFilterModal';
import { Theme } from '@/constants/theme';

const BLUE = '#1890ff';

type FilterModalType = 'status' | 'category' | 'process' | 'date' | null;

type Props = {
  categories: CategorySimple[];
  definitions: ProcessDefinitionItem[];
  filterStatus: number | undefined;
  setFilterStatus: (v: number | undefined) => void;
  filterCategory: string;
  setFilterCategory: (v: string) => void;
  filterProcessKey: string;
  setFilterProcessKey: (v: string) => void;
  filterCreateTime: [string, string] | null;
  setFilterCreateTime: (v: [string, string] | null) => void;
  updateQueryCreateTime: (range: [string, string] | null) => void;
  t: (key: string) => string;
};

export function SubmittedFilterBar({
  categories,
  definitions,
  filterStatus,
  setFilterStatus,
  filterCategory,
  setFilterCategory,
  filterProcessKey,
  setFilterProcessKey,
  filterCreateTime,
  setFilterCreateTime,
  updateQueryCreateTime,
  t,
}: Props) {
  const statusOpts = PROCESS_INSTANCE_STATUS_OPTIONS(t);
  const [modalFilter, setModalFilter] = useState<FilterModalType>(null);
  const [filterScrollW, setFilterScrollW] = useState(0);
  const [filterContentW, setFilterContentW] = useState(0);
  const filterScrollWRef = useRef(0);
  const filterContentWRef = useRef(0);
  const filterBarContentPadding =
    filterScrollW > 0 && filterContentW > 0 && filterContentW < filterScrollW
      ? Math.round((filterScrollW - filterContentW) / 2)
      : 16;

  const statusLabel =
    filterStatus !== undefined
      ? (statusOpts.find((o) => o.value === filterStatus)?.label ??
        t('approval.filter.selected'))
      : t('approval.filter.approvalStatus');
  const categoryLabel = filterCategory
    ? (categories.find((c) => c.code === filterCategory)?.name ??
      t('approval.filter.selected'))
    : t('approval.filter.templateType');
  const processLabel = filterProcessKey
    ? (definitions.find((d) => d.key === filterProcessKey)?.name ??
      t('approval.filter.selected'))
    : t('approval.filter.process');
  const dateLabel = filterCreateTime
    ? formatDateRangeShort(filterCreateTime)
    : t('approval.filter.submitDate');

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

  return (
    <>
      <View style={styles.filterBar}>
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
            styles.filterBarScrollContent,
            { paddingHorizontal: filterBarContentPadding },
          ]}
        >
          <View
            style={styles.filterBarInner}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (Math.abs(w - filterContentWRef.current) > 1) {
                filterContentWRef.current = w;
                setFilterContentW(w);
              }
            }}
          >
            <Pressable
              style={styles.filterItem}
              onPress={() => setModalFilter('status')}
            >
              <Text
                style={[
                  styles.filterText,
                  filterStatus !== undefined && styles.filterTextActive,
                ]}
                numberOfLines={1}
              >
                {statusLabel} ▾
              </Text>
            </Pressable>
            <Pressable
              style={styles.filterItem}
              onPress={() => setModalFilter('category')}
            >
              <Text
                style={[
                  styles.filterText,
                  !!filterCategory && styles.filterTextActive,
                ]}
                numberOfLines={1}
              >
                {categoryLabel} ▾
              </Text>
            </Pressable>
            <Pressable
              style={styles.filterItem}
              onPress={() => setModalFilter('process')}
            >
              <Text
                style={[
                  styles.filterText,
                  !!filterProcessKey && styles.filterTextActive,
                ]}
                numberOfLines={1}
              >
                {processLabel} ▾
              </Text>
            </Pressable>
            <View style={styles.filterItemDate}>
              <Pressable
                style={styles.filterItemInner}
                onPress={() => setModalFilter('date')}
              >
                <Text
                  style={[
                    styles.filterText,
                    filterCreateTime && styles.filterTextDate,
                    filterCreateTime && styles.filterTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {dateLabel} ▾
                </Text>
              </Pressable>
              {filterCreateTime != null && (
                <Pressable
                  hitSlop={8}
                  onPress={(e) => {
                    e.stopPropagation();
                    clearDateAndClose();
                  }}
                  style={styles.filterClearWrap}
                >
                  <Text style={styles.filterClearText}>×</Text>
                </Pressable>
              )}
            </View>
          </View>
        </ScrollView>
      </View>

      <ApprovalDateRangeFilterModal
        visible={modalFilter === 'date'}
        title={t('approval.filter.submitDate')}
        value={filterCreateTime}
        onConfirm={handleDateConfirm}
        onClear={handleDateClear}
        onClose={() => setModalFilter(null)}
      />

      <Modal
        visible={!!modalFilter && modalFilter !== 'date'}
        transparent
        animationType="none"
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setModalFilter(null)}
        >
          <Pressable
            style={styles.modalContent}
            onPress={(e) => e.stopPropagation()}
          >
            {modalFilter === 'status' && (
              <ScrollView style={styles.modalList}>
                {statusOpts.map((o) => (
                  <Pressable
                    key={o.label}
                    style={styles.modalRow}
                    onPress={() => {
                      setFilterStatus(o.value);
                      setModalFilter(null);
                    }}
                  >
                    <Text style={styles.modalRowText}>{o.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {modalFilter === 'category' && (
              <ScrollView style={styles.modalList}>
                <Pressable
                  style={styles.modalRow}
                  onPress={() => {
                    setFilterCategory('');
                    setModalFilter(null);
                  }}
                >
                  <Text style={styles.modalRowText}>
                    {t('approval.status.all')}
                  </Text>
                </Pressable>
                {categories.map((c) => (
                  <Pressable
                    key={c.code}
                    style={styles.modalRow}
                    onPress={() => {
                      setFilterCategory(c.code);
                      setModalFilter(null);
                    }}
                  >
                    <Text style={styles.modalRowText}>{c.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            {modalFilter === 'process' && (
              <ScrollView style={styles.modalList}>
                <Pressable
                  style={styles.modalRow}
                  onPress={() => {
                    setFilterProcessKey('');
                    setModalFilter(null);
                  }}
                >
                  <Text style={styles.modalRowText}>
                    {t('approval.status.all')}
                  </Text>
                </Pressable>
                {definitions.map((d) => (
                  <Pressable
                    key={d.id}
                    style={styles.modalRow}
                    onPress={() => {
                      setFilterProcessKey(d.key);
                      setModalFilter(null);
                    }}
                  >
                    <Text style={styles.modalRowText}>{d.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  filterBar: {
    backgroundColor: Theme.bgWhite,
    paddingVertical: 10,
    minHeight: 44,
    flexShrink: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  filterBarScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  filterBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterItem: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  filterItemDate: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    minWidth: 72,
  },
  filterItemInner: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterClearWrap: {
    flexShrink: 0,
    paddingLeft: 2,
    paddingRight: 2,
    paddingVertical: 2,
    marginLeft: 0,
  },
  filterClearText: {
    fontSize: 14,
    color: Theme.textSecondary,
    lineHeight: 18,
  },
  filterText: { fontSize: 12, color: Theme.textSecondary },
  filterTextActive: { color: BLUE },
  filterTextDate: { fontSize: 11, color: Theme.textSecondary },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    maxHeight: '70%',
    paddingBottom: 34,
  },
  modalList: { maxHeight: 280 },
  modalRow: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalRowText: {
    fontSize: 15,
    color: Theme.textPrimary,
    textAlign: 'center',
  },
});
