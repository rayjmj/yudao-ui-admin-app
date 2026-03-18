/**
 * BI 报表选择 Bottom Sheet
 */
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { IconFA } from '@/src/platform/IconFA';
import { Theme } from '@/constants/theme';
import type { DataEaseEntryItem } from '@/src/services/dataease';
import { biStyles } from '@/src/features/bi/biStyles';

export interface BiReportSheetProps {
  visible: boolean;
  onRequestClose: () => void;
  sheetHeight: number;
  searchQuery: string;
  onSearchChange: (text: string) => void;
  entryListLoading: boolean;
  entryListError: string | null;
  entryListLength: number;
  filteredList: DataEaseEntryItem[];
  selected: DataEaseEntryItem | null;
  onSelectEntry: (item: DataEaseEntryItem) => void;
  onRetryList: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
}

export function BiReportSheet({
  visible,
  onRequestClose,
  sheetHeight,
  searchQuery,
  onSearchChange,
  entryListLoading,
  entryListError,
  entryListLength,
  filteredList,
  selected,
  onSelectEntry,
  onRetryList,
  t,
}: BiReportSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onRequestClose}
    >
      <Pressable style={biStyles.sheetOverlay} onPress={onRequestClose}>
        <Pressable style={[biStyles.sheet, { height: sheetHeight }]} onPress={(ev) => ev.stopPropagation()}>
          <View style={biStyles.sheetHandle} />
          <Text style={biStyles.sheetTitle}>{t('bi.selectReportTitle')}</Text>
          <SafeTextInput
            style={biStyles.searchInput}
            placeholder={t('bi.searchPlaceholder')}
            placeholderTextColor={Theme.textSecondary}
            value={searchQuery}
            onChangeText={onSearchChange}
          />
          <View style={{ flex: 1, marginTop: 12 }}>
          {entryListLoading ? (
            <View style={biStyles.sheetLoading}>
              <ActivityIndicator size="small" color={Theme.primary} />
              <Text style={biStyles.sheetLoadingText}>{t('bi.loadingShort')}</Text>
            </View>
          ) : entryListError ? (
            <View style={biStyles.sheetEmpty}>
              <Text style={biStyles.sheetEmptyText}>{entryListError}</Text>
              <Pressable onPress={onRetryList}>
                <Text style={biStyles.sheetRetryText}>{t('bi.clickRetry')}</Text>
              </Pressable>
            </View>
          ) : filteredList.length === 0 ? (
            <View style={biStyles.sheetEmpty}>
              <Text style={biStyles.sheetEmptyText}>
                {searchQuery.trim() ? t('bi.noMatch') : entryListLength === 0 ? t('bi.noReport') : t('bi.noMatch')}
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredList}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <Pressable
                  style={biStyles.sheetItem}
                  onPress={() => onSelectEntry(item)}
                >
                  <Text style={biStyles.sheetItemText}>{item.name}</Text>
                  {selected?.dvId === item.dvId && (
                    <IconFA name="check" size={16} color={Theme.primary} style={{ marginLeft: 8 }} />
                  )}
                </Pressable>
              )}
            />
          )}
          </View>
          {!entryListLoading && filteredList.length > 0 && (
            <Text style={biStyles.sheetFooter}>{t('bi.totalCount', { count: filteredList.length })}</Text>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
