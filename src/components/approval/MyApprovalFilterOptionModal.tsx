import React from 'react';
import { Modal, Pressable, ScrollView, Text } from 'react-native';
import type { CategorySimple } from '@/src/services/bpm/category';
import type { ProcessDefinitionItem } from '@/src/services/bpm/definition';
import type { FilterModalType } from '@/src/features/approval/myApprovalFilterBarConstants';
import { myApprovalFilterBarStyles } from '@/src/features/approval/myApprovalFilterBarStyles';

type OptionItem = { label: string; value: number | undefined };
type CcReadItem = { label: string; value: 'all' | 'read' | 'unread' };

type Props = {
  visible: boolean;
  modalFilter: FilterModalType;
  doneStatusOpts: OptionItem[];
  ccReadOpts: CcReadItem[];
  categories: CategorySimple[];
  definitions: ProcessDefinitionItem[];
  onClose: () => void;
  onSelectStatus: (v: number | undefined) => void;
  onSelectCcRead: (v: 'all' | 'read' | 'unread') => void;
  onSelectCcStatus: (v: number | undefined) => void;
  onSelectCategory: (code: string) => void;
  onSelectProcess: (key: string) => void;
  t: (key: string) => string;
};

export function MyApprovalFilterOptionModal({
  visible,
  modalFilter,
  doneStatusOpts,
  ccReadOpts,
  categories,
  definitions,
  onClose,
  onSelectStatus,
  onSelectCcRead,
  onSelectCcStatus,
  onSelectCategory,
  onSelectProcess,
  t,
}: Props) {
  const selectAndClose = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="none">
      <Pressable style={myApprovalFilterBarStyles.modalOverlay} onPress={onClose}>
        <Pressable
          style={myApprovalFilterBarStyles.modalContent}
          onPress={(e) => e.stopPropagation()}
        >
          {modalFilter === 'status' && (
            <ScrollView style={myApprovalFilterBarStyles.modalList}>
              {doneStatusOpts.map((o) => (
                <Pressable
                  key={o.value ?? 'all'}
                  style={myApprovalFilterBarStyles.modalRow}
                  onPress={() => selectAndClose(() => onSelectStatus(o.value))}
                >
                  <Text style={myApprovalFilterBarStyles.modalRowText}>
                    {o.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          {modalFilter === 'ccRead' && (
            <ScrollView style={myApprovalFilterBarStyles.modalList}>
              {ccReadOpts.map((o) => (
                <Pressable
                  key={o.value}
                  style={myApprovalFilterBarStyles.modalRow}
                  onPress={() => selectAndClose(() => onSelectCcRead(o.value))}
                >
                  <Text style={myApprovalFilterBarStyles.modalRowText}>
                    {o.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          {modalFilter === 'ccStatus' && (
            <ScrollView style={myApprovalFilterBarStyles.modalList}>
              {doneStatusOpts.map((o) => (
                <Pressable
                  key={o.value ?? 'all'}
                  style={myApprovalFilterBarStyles.modalRow}
                  onPress={() => selectAndClose(() => onSelectCcStatus(o.value))}
                >
                  <Text style={myApprovalFilterBarStyles.modalRowText}>
                    {o.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          {modalFilter === 'category' && (
            <ScrollView style={myApprovalFilterBarStyles.modalList}>
              <Pressable
                style={myApprovalFilterBarStyles.modalRow}
                onPress={() => selectAndClose(() => onSelectCategory(''))}
              >
                <Text style={myApprovalFilterBarStyles.modalRowText}>
                  {t('approval.status.all')}
                </Text>
              </Pressable>
              {categories.map((c) => (
                <Pressable
                  key={c.code}
                  style={myApprovalFilterBarStyles.modalRow}
                  onPress={() => selectAndClose(() => onSelectCategory(c.code))}
                >
                  <Text style={myApprovalFilterBarStyles.modalRowText}>
                    {c.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          {modalFilter === 'process' && (
            <ScrollView style={myApprovalFilterBarStyles.modalList}>
              <Pressable
                style={myApprovalFilterBarStyles.modalRow}
                onPress={() => selectAndClose(() => onSelectProcess(''))}
              >
                <Text style={myApprovalFilterBarStyles.modalRowText}>
                  {t('approval.status.all')}
                </Text>
              </Pressable>
              {definitions.map((d) => (
                <Pressable
                  key={d.id}
                  style={myApprovalFilterBarStyles.modalRow}
                  onPress={() => selectAndClose(() => onSelectProcess(d.key))}
                >
                  <Text style={myApprovalFilterBarStyles.modalRowText}>
                    {d.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
