import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconFA } from '@/src/platform/IconFA';
import { useAppRouter } from '@/src/platform/useAppRouter';
import type { ProcessDefinitionItem } from '@/src/services/bpm/definition';
import { getDefinitionStyle } from '@/src/features/approval/approvalConstants';
import type { GroupedDefinition } from '@/src/hooks/approval';
import { rpx } from '@/constants/theme';
import { Theme, ApprovalTheme } from '@/constants/theme';

type Props = {
  grouped: GroupedDefinition[];
  emptyText?: string;
};

export function StartApplyCategorySection({ grouped, emptyText }: Props) {
  const router = useAppRouter();

  const onSelect = (def: ProcessDefinitionItem) => {
    const name = encodeURIComponent(def.name?.trim() || '');
    const defId = def.processDefinition?.id ?? def.id;
    router.push(
      `/approval/create/${defId}${name ? `?name=${name}` : ''}` as any
    );
  };

  if (grouped.length === 0) {
    return (
      <View style={styles.emptyWrapper}>
        <IconFA
          name="clipboard"
          size={48}
          color={Theme.textPlaceholder}
          style={styles.emptyIcon}
        />
        <Text style={styles.emptyText}>{emptyText}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.flex1} contentContainerStyle={styles.startContent}>
      {grouped.map(({ category, items }) => (
        <View key={category.code} style={styles.categorySection}>
          <Text style={styles.categorySectionTitle}>{category.name}</Text>
          <View style={styles.categoryGrid}>
            {items.map((def, idx) => {
              const { iconName, color } = getDefinitionStyle(def, idx);
              return (
                <Pressable
                  key={def.id}
                  style={styles.gridItem}
                  onPress={() => onSelect(def)}
                >
                  <View
                    style={[styles.gridIconWrap, { backgroundColor: color + '18' }]}
                  >
                    <IconFA name={iconName} size={24} color={color} />
                  </View>
                  <Text style={styles.gridLabel} numberOfLines={1}>
                    {def.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  startContent: { paddingBottom: 20, paddingHorizontal: 12 },
  categorySection: {
    backgroundColor: Theme.bgWhite,
    marginTop: 12,
    borderRadius: 12,
    overflow: 'hidden',
    paddingTop: 16,
    paddingBottom: 8,
    paddingHorizontal: 16,
    shadowColor: ApprovalTheme.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  categorySectionTitle: {
    fontSize: 13,
    color: Theme.textSecondary,
    marginBottom: 16,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    width: '20%',
    alignItems: 'center',
    marginBottom: rpx(32),
  },
  gridIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  gridLabel: {
    fontSize: 12,
    color: Theme.textPrimary,
    textAlign: 'center',
  },
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 48,
  },
  emptyIcon: { marginBottom: 12 },
  emptyText: { fontSize: 14, color: Theme.textSecondary },
});
