/**
 * 通讯录（参照企业微信）
 * - 按人员姓/名首字母分组排序（A-Z、#）
 * - 右侧首字母滑动检索条，点击/滑动联动列表
 * - 点击人员进入详情
 */
import React, { useEffect, useRef } from 'react';
import { View, Text, SectionList, RefreshControl } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useContactsData, useLetterIndex } from '@/src/hooks/contacts';
import {
  ContactUserRow,
  ContactLetterIndex,
  ContactsListHeader,
  ContactsLoadingView,
  ContactsEmptyView,
} from '@/src/components/contacts';
import { contactsStyles } from '@/src/features/contacts';

export default function ContactsScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const router = useAppRouter();
  const sectionListRef = useRef<SectionList>(null);

  useEffect(() => {
    navigation.setOptions({ title: t('tabs.contacts'), tabBarLabel: t('tabs.contacts') });
  }, [navigation, t, i18n.language]);

  const {
    sections,
    letterToSectionIdx,
    loading,
    refreshing,
    onRefresh,
    getPostName,
  } = useContactsData();

  const {
    letterBlockRef,
    activeLetter,
    onLetterIndexTouch,
    onLetterIndexRelease,
    onLetterBlockLayout,
  } = useLetterIndex(sectionListRef, letterToSectionIdx);

  const handleUserPress = (user: import('@/src/services/systemUser').SystemUserVO) => {
    router.push(`/contact-detail/${user.id}` as any);
  };

  if (loading) {
    return <ContactsLoadingView />;
  }

  return (
    <View style={contactsStyles.page}>
      <View style={contactsStyles.scrollRow}>
        <SectionList
          ref={sectionListRef}
          style={contactsStyles.scroll}
          contentContainerStyle={contactsStyles.scrollContent}
          sections={sections.map((s) => ({ title: s.letter, data: s.data }))}
          keyExtractor={(u) => String(u.id)}
          ListHeaderComponent={
            <ContactsListHeader
              t={t}
              onSavedGroupsPress={() => router.push('/saved-groups')}
              onOrgStructurePress={() => router.push('/org-structure')}
            />
          }
          renderItem={({ item: u }) => (
            <ContactUserRow
              user={u}
              postName={getPostName(u.postIds)}
              onPress={handleUserPress}
            />
          )}
          renderSectionHeader={({ section }) => (
            <View style={contactsStyles.letterHeader}>
              <Text style={contactsStyles.letterHeaderText}>{section.title}</Text>
            </View>
          )}
          stickySectionHeadersEnabled={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<ContactsEmptyView message={t('contacts.noMembers')} />}
        />

        {sections.length > 0 && (
          <ContactLetterIndex
            letterBlockRef={letterBlockRef}
            letterToSectionIdx={letterToSectionIdx}
            activeLetter={activeLetter}
            onLetterBlockLayout={onLetterBlockLayout}
            onLetterIndexTouch={onLetterIndexTouch}
            onLetterIndexRelease={onLetterIndexRelease}
          />
        )}
      </View>
    </View>
  );
}
