import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { myApprovalFilterBarStyles } from '@/src/features/approval/myApprovalFilterBarStyles';

type FilterItemProps = {
  label: string;
  active?: boolean;
  onPress: () => void;
  smallDate?: boolean;
  leftElement?: React.ReactNode;
  /** Show dropdown caret (default true). Set false for batch toggle. */
  showCaret?: boolean;
};

export function FilterItem({
  label,
  active,
  onPress,
  smallDate,
  leftElement,
  showCaret = true,
}: FilterItemProps) {
  return (
    <Pressable style={myApprovalFilterBarStyles.filterItem} onPress={onPress}>
      {leftElement}
      <Text
        style={[
          myApprovalFilterBarStyles.filterText,
          smallDate && myApprovalFilterBarStyles.filterTextDate,
          active && myApprovalFilterBarStyles.filterTextActive,
        ]}
        numberOfLines={1}
      >
        {label}{showCaret ? ' ▾' : ''}
      </Text>
    </Pressable>
  );
}

type FilterItemDateProps = {
  label: string;
  hasValue: boolean;
  onPress: () => void;
  onClear: () => void;
};

export function FilterItemDate({
  label,
  hasValue,
  onPress,
  onClear,
}: FilterItemDateProps) {
  return (
    <View style={myApprovalFilterBarStyles.filterItemDate}>
      <Pressable
        style={myApprovalFilterBarStyles.filterItemInner}
        onPress={onPress}
      >
        <Text
          style={[
            myApprovalFilterBarStyles.filterText,
            hasValue && myApprovalFilterBarStyles.filterTextDate,
            hasValue && myApprovalFilterBarStyles.filterTextActive,
          ]}
          numberOfLines={1}
        >
          {label} ▾
        </Text>
      </Pressable>
      {hasValue && (
        <Pressable
          hitSlop={8}
          onPress={(e) => {
            e.stopPropagation();
            onClear();
          }}
          style={myApprovalFilterBarStyles.filterClearWrap}
        >
          <Text style={myApprovalFilterBarStyles.filterClearText}>×</Text>
        </Pressable>
      )}
    </View>
  );
}
