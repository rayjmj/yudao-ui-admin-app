/**
 * 组织架构：按部门树展示，每部门下展示该部门人员
 */
import React from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useOrgStructureData } from '@/src/hooks/contacts/useOrgStructureData';
import { OrgStructureHeader, OrgStructureDeptNode } from '@/src/components/contacts';
import { orgStructureStyles } from '@/src/features/contacts/orgStructureStyles';

export default function OrgStructureScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const { tree, usersByDept, postMap, loading, expanded, toggle } = useOrgStructureData();

  const s = orgStructureStyles;

  if (loading) {
    return (
      <View style={s.page}>
        <OrgStructureHeader onBack={() => router.back()} topInset={insets.top} />
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={s.page}>
      <OrgStructureHeader onBack={() => router.back()} topInset={insets.top} />
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {tree.length === 0 ? (
          <View style={s.emptyWrap}>
            <Text style={s.emptyText}>{t('contacts.noDeptData')}</Text>
          </View>
        ) : (
          tree.map((node) => (
            <OrgStructureDeptNode
              key={node.id}
              node={node}
              depth={0}
              expanded={expanded}
              usersByDept={usersByDept}
              postMap={postMap}
              employeeLabel={t('common.employee')}
              onToggle={toggle}
              onUserPress={(id) => router.push(`/contact-detail/${id}`)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}
