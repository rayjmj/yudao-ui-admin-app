/**
 * 在线会议列表：筛选下拉 + 搜索
 * iOS/Android 用 PopoverOrModal；鸿蒙用内联下拉，避免 Modal + measureInWindow 定位错乱
 */
import React from 'react';
import { View, Text, Pressable, TextInput, Platform, StyleProp, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { Theme } from '@/constants/theme';
import { PopoverOrModal } from '@/src/platform/PopoverOrModal';
import { FILTER_OPTIONS, getDropdownWidth, SELECTED_COLOR, TRIGGER_TEXT_COLOR } from '@/src/features/meeting/onlineListConstants';
import { OnlineMeetingListStyles as s } from './OnlineMeetingListStyles';

const isHarmony = (Platform.OS as string) === 'harmony';

type Props = {
  filter: string;
  setFilter: (v: string) => void;
  searchKeyword: string;
  setSearchKeyword: (v: string) => void;
  searchExpanded: boolean;
  setSearchExpanded: (v: boolean) => void;
  filterDropdownVisible: boolean;
  setFilterDropdownVisible: (v: boolean) => void;
  getFilterLabel: (f: string) => string;
  screenWidth: number;
};

function renderDropdownContent(
  filter: string,
  setFilter: (v: string) => void,
  setFilterDropdownVisible: (v: boolean) => void,
  getFilterLabel: (f: string) => string,
  dropdownStyle: StyleProp<ViewStyle>,
) {
  return (
    <View style={[s.dropdown, dropdownStyle]}>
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
  );
}

export function OnlineMeetingFilterBar({
  filter,
  setFilter,
  searchKeyword,
  setSearchKeyword,
  searchExpanded,
  setSearchExpanded,
  filterDropdownVisible,
  setFilterDropdownVisible,
  getFilterLabel,
  screenWidth,
}: Props) {
  const { t } = useTranslation();
  const filterIcon = FILTER_OPTIONS.find((o) => o.key === filter)?.icon ?? 'list';
  const currentLabel = getFilterLabel(filter);
  const dropdownWidth = getDropdownWidth(screenWidth);

  const filterTrigger = (
    <Pressable
      style={s.filterCapsule}
      onPress={() => setFilterDropdownVisible(isHarmony ? !filterDropdownVisible : true)}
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
  );

  if (isHarmony) {
    return (
      <>
        <View style={s.filterRowWrap}>
          <View style={s.filterRow}>
            {filterTrigger}
            <Pressable
              style={[s.searchIconBtn, searchExpanded && s.searchIconBtnActive]}
              onPress={() => setSearchExpanded(!searchExpanded)}
            >
              <IconIon name="search" size={20} color={searchExpanded ? SELECTED_COLOR : TRIGGER_TEXT_COLOR} />
            </Pressable>
          </View>
          {filterDropdownVisible && (
            <View style={s.dropdownInlineWrap}>
              {renderDropdownContent(filter, setFilter, setFilterDropdownVisible, getFilterLabel, [
                s.dropdownInline,
                { width: dropdownWidth },
              ])}
            </View>
          )}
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
      </>
    );
  }

  const dropdownContent = renderDropdownContent(
    filter,
    setFilter,
    setFilterDropdownVisible,
    getFilterLabel,
    { width: dropdownWidth },
  );

  return (
    <>
      <View style={s.filterRowWrap}>
        <View style={s.filterRow}>
          <PopoverOrModal
          visible={filterDropdownVisible}
          onRequestClose={() => setFilterDropdownVisible(false)}
          trigger={filterTrigger}
          placement="bottom"
          offset={4}
          animationConfig={{ duration: 0, easing: (t) => t }}
          >
            {dropdownContent}
          </PopoverOrModal>
          <Pressable
            style={[s.searchIconBtn, searchExpanded && s.searchIconBtnActive]}
            onPress={() => setSearchExpanded(!searchExpanded)}
          >
            <IconIon name="search" size={20} color={searchExpanded ? SELECTED_COLOR : TRIGGER_TEXT_COLOR} />
          </Pressable>
        </View>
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
    </>
  );
}
