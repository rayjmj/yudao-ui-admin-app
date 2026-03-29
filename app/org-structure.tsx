/**
 * 组织架构：按部门树展示，每部门下展示该部门人员
 * 支持搜索过滤 + 面包屑导航
 */
import React from 'react';
import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useOrgStructureData } from '@/src/hooks/contacts/useOrgStructureData';
import { OrgStructureHeader, OrgStructureDeptNode } from '@/src/components/contacts';
import { UserSelectSearchBar } from '@/src/components/userSelect/UserSelectSearchBar';
import { orgStructureStyles } from '@/src/features/contacts/orgStructureStyles';

export default function OrgStructureScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const {
    tree,
    usersByDept,
    postMap,
    loading,
    expanded,
    toggle,
    searchQuery,
    setSearchQuery,
    breadcrumb,
    collapseFromBreadcrumb,
    isSearching,
  } = useOrgStructureData();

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

      <UserSelectSearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder={t('contacts.searchPlaceholder')}
      />

      {breadcrumb.length > 0 && !isSearching && (
        <View style={s.breadcrumbWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.breadcrumbScroll}
          >
            {breadcrumb.map((item, idx) => {
              const isLast = idx === breadcrumb.length - 1;
              return (
                <React.Fragment key={item.id}>
                  {idx > 0 && <Text style={s.breadcrumbSep}>{'>'}</Text>}
                  <Pressable
                    style={s.breadcrumbItem}
                    onPress={() => !isLast && collapseFromBreadcrumb(item.id)}
                  >
                    <Text style={[s.breadcrumbText, isLast && s.breadcrumbTextActive]}>
                      {item.name}
                    </Text>
                  </Pressable>
                </React.Fragment>
              );
            })}
          </ScrollView>
        </View>
      )}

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
