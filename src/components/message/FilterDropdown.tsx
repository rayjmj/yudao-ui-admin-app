/**
 * 消息筛选下拉框
 */
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { rpx } from '@/constants/theme';
import { PopoverOrModal } from '@/src/platform/PopoverOrModal';
import { IconFA } from '@/src/platform/IconFA';
import { IconIon } from '@/src/platform/IconIon';
import { SELECTED_COLOR, TRIGGER_TEXT_COLOR } from '@/src/features/message/messageConstants';
import { messageStyles } from './MessageStyles';

export interface FilterOption {
  key: string;
  label: string;
  icon: string;
  badge?: boolean;
}

export interface FilterDropdownProps {
  visible: boolean;
  onRequestClose: () => void;
  filterKey: string;
  filterOptions: FilterOption[];
  currentLabel: string;
  unreadCount: number;
  onSelect: (key: string) => void;
  trigger: React.ReactNode;
  dropdownWidth: number;
}

export function FilterDropdown({
  visible,
  onRequestClose,
  filterKey,
  filterOptions,
  currentLabel,
  unreadCount,
  onSelect,
  trigger,
  dropdownWidth,
}: FilterDropdownProps) {
  return (
    <PopoverOrModal
      visible={visible}
      onRequestClose={onRequestClose}
      trigger={trigger}
      popoverShift={{ x: 0, y: -rpx(8) }}
      animationConfig={{ duration: 0 }}
    >
      <View style={[messageStyles.dropdown, { width: dropdownWidth }]}>
        {filterOptions.map((opt, index) => {
          const isActive = filterKey === opt.key;
          const iconColor = isActive ? SELECTED_COLOR : '#333';
          const badge = opt.badge ? (opt.key === 'unread' ? unreadCount : unreadCount) : undefined;
          return (
            <Pressable
              key={opt.key}
              style={[
                messageStyles.dropdownItem,
                isActive && messageStyles.dropdownItemActive,
                index < filterOptions.length - 1 && messageStyles.dropdownItemBorder,
              ]}
              onPress={() => onSelect(opt.key)}
            >
              <View style={messageStyles.dropdownItemLeft}>
                {opt.key === 'group' ? (
                  <IconIon
                    name="people-outline"
                    size={16}
                    color={iconColor}
                    style={messageStyles.dropdownItemIcon}
                  />
                ) : (
                  <IconFA
                    name={opt.icon as any}
                    size={16}
                    color={iconColor}
                    style={messageStyles.dropdownItemIcon}
                  />
                )}
                <Text style={[messageStyles.dropdownItemText, isActive && messageStyles.dropdownItemTextActive]}>
                  {opt.label}
                </Text>
              </View>
              {badge != null && badge > 0 && (
                <Text style={[messageStyles.badgeText, isActive && messageStyles.badgeTextActive]}>
                  {badge}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </PopoverOrModal>
  );
}
