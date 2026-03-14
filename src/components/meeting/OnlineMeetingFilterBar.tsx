/**
 * 在线会议列表：筛选下拉 + 搜索
 */
import React, { useRef } from 'react';
import { View, Text, Pressable, Modal, StyleSheet, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import { FILTER_OPTIONS, getDropdownWidth, SELECTED_COLOR, TRIGGER_TEXT_COLOR } from '@/src/features/meeting/onlineListConstants';
import { OnlineMeetingListStyles as s } from './OnlineMeetingListStyles';

type Props = {
  filter: string;
  setFilter: (v: string) => void;
  searchKeyword: string;
  setSearchKeyword: (v: string) => void;
  searchExpanded: boolean;
  setSearchExpanded: (v: boolean) => void;
  filterDropdownVisible: boolean;
  setFilterDropdownVisible: (v: boolean) => void;
  dropdownTop: number;
  setDropdownTop: (v: number) => void;
  getFilterLabel: (f: string) => string;
  screenWidth: number;
  insetsTop: number;
};

export function OnlineMeetingFilterBar({
  filter,
  setFilter,
  searchKeyword,
  setSearchKeyword,
  searchExpanded,
  setSearchExpanded,
  filterDropdownVisible,
  setFilterDropdownVisible,
  dropdownTop,
  setDropdownTop,
  getFilterLabel,
  screenWidth,
  insetsTop,
}: Props) {
  const { t } = useTranslation();
  const filterRowRef = useRef<View>(null);
  const filterIcon = FILTER_OPTIONS.find((o) => o.key === filter)?.icon ?? 'list';
  const currentLabel = getFilterLabel(filter);
  const dropdownWidth = getDropdownWidth(screenWidth);

  return (
    <>
      <View ref={filterRowRef} style={s.filterRow}>
        <Pressable
          style={s.filterCapsule}
          onPress={() => {
            filterRowRef.current?.measureInWindow((_x, y, _w, h) => {
              setDropdownTop(y + h);
              setFilterDropdownVisible(true);
            });
          }}
        >
          <IconFA
            name={filterIcon}
            size={15}
            color={filter === 'ALL' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
            style={s.capsuleIcon}
          />
          <Text style={[s.filterTextTrigger, filter !== 'ALL' && s.filterTextTriggerActive]}>
            {currentLabel}
          </Text>
          <IconFA
            name="angle-down"
            size={12}
            color={filter === 'ALL' ? TRIGGER_TEXT_COLOR : SELECTED_COLOR}
            style={s.filterArrow}
          />
        </Pressable>
        <Pressable
          style={[s.searchIconBtn, searchExpanded && s.searchIconBtnActive]}
          onPress={() => setSearchExpanded(!searchExpanded)}
        >
          <IconIon name="search" size={20} color={searchExpanded ? SELECTED_COLOR : TRIGGER_TEXT_COLOR} />
        </Pressable>
      </View>

      {searchExpanded && (
        <View style={s.searchRow}>
          <View style={s.searchInputWrap}>
            <TextInput
              style={s.searchInput}
              placeholder={t('meeting.searchPlaceholder')}
              placeholderTextColor={Theme.textSecondary}
              value={searchKeyword}
              onChangeText={setSearchKeyword}
              returnKeyType="search"
              autoFocus
            />
          </View>
          <Pressable
            style={s.searchCloseBtn}
            onPress={() => {
              setSearchExpanded(false);
              setSearchKeyword('');
            }}
          >
            <Text style={s.searchCloseText}>{t('common.close')}</Text>
          </Pressable>
        </View>
      )}

      <Modal
        visible={filterDropdownVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFilterDropdownVisible(false)}
      >
        <View style={[s.dropdownOverlay, { paddingTop: dropdownTop || insetsTop + 228 }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setFilterDropdownVisible(false)} />
          <View style={[s.dropdown, { width: dropdownWidth, alignSelf: 'flex-start' }]}>
            {FILTER_OPTIONS.map((opt, idx) => {
              const isActive = filter === opt.key;
              const iconColor = isActive ? SELECTED_COLOR : '#333';
              return (
                <Pressable
                  key={opt.key}
                  style={[
                    s.dropdownItem,
                    isActive && s.dropdownItemActive,
                    idx < FILTER_OPTIONS.length - 1 && s.dropdownItemBorder,
                  ]}
                  onPress={() => {
                    setFilter(opt.key);
                    setFilterDropdownVisible(false);
                  }}
                >
                  <View style={s.dropdownItemLeft}>
                    <IconFA name={opt.icon} size={16} color={iconColor} style={s.dropdownItemIcon} />
                    <Text style={[s.dropdownItemText, isActive && s.dropdownItemTextActive]}>
                      {getFilterLabel(opt.key)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
}
