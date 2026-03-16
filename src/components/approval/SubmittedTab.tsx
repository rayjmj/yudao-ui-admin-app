import { useTranslation } from 'react-i18next';
import { View, FlatList, Pressable, Text, ActivityIndicator } from 'react-native';
import { Theme } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import { useAppRouter } from '@/src/platform/useAppRouter';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { RefreshControl } from 'react-native';
import type { SubmittedListItem } from '@/src/hooks/approval/useSubmittedList';
import { useSubmittedList } from '@/src/hooks/approval/useSubmittedList';
import { SubmittedFilterBar } from '@/src/components/approval/SubmittedFilterBar';
import { SubmittedListCard } from '@/src/components/approval/SubmittedListCard';
import { approvalScreenStyles } from '@/src/features/approval/approvalStyles';

export function SubmittedTab() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const submitted = useSubmittedList();

  const onItemPress = (item: SubmittedListItem) => {
    if (item.isDraft) {
      const name = encodeURIComponent(item.name || '');
      router.push(
        `/approval/create/${item.definitionId}${name ? `?name=${name}&draftId=${item.id}` : `?draftId=${item.id}`}` as any
      );
      return;
    }
    router.push(`/approval/${item.id}` as any);
  };

  return (
    <View style={approvalScreenStyles.flex1}>
      <View style={approvalScreenStyles.searchBar}>
        <View style={approvalScreenStyles.searchInputWrap}>
          <IconFA name="search" size={14} color={Theme.textPlaceholder} style={approvalScreenStyles.searchIcon} />
          <SafeTextInput
            style={approvalScreenStyles.searchInput}
            placeholder={t('approval.searchPlaceholder')}
            placeholderTextColor={Theme.textPlaceholder}
            value={submitted.search}
            onChangeText={submitted.setSearch}
            onSubmitEditing={submitted.handleQuery}
            returnKeyType="search"
          />
        </View>
      </View>
      <SubmittedFilterBar
        categories={submitted.categories}
        definitions={submitted.definitions}
        filterStatus={submitted.filterStatus}
        setFilterStatus={submitted.setFilterStatus}
        filterCategory={submitted.filterCategory}
        setFilterCategory={submitted.setFilterCategory}
        filterProcessKey={submitted.filterProcessKey}
        setFilterProcessKey={submitted.setFilterProcessKey}
        filterCreateTime={submitted.filterCreateTime}
        setFilterCreateTime={submitted.setFilterCreateTime}
        updateQueryCreateTime={submitted.updateQueryCreateTime}
        t={t}
      />
      {submitted.error ? (
        <View style={approvalScreenStyles.centered}>
          <Text style={approvalScreenStyles.errorText}>{submitted.error}</Text>
          <Pressable style={approvalScreenStyles.retryBtn} onPress={submitted.handleQuery}>
            <Text style={approvalScreenStyles.retryBtnText}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      ) : submitted.loading && submitted.list.length === 0 ? (
        <View style={approvalScreenStyles.centered}>
          <ActivityIndicator size="large" color={Theme.primary} />
        </View>
      ) : submitted.list.length === 0 ? (
        <View style={approvalScreenStyles.emptyWrapper}>
          <Text style={approvalScreenStyles.emptyText}>{t('approval.empty.noSubmit')}</Text>
        </View>
      ) : (
        <FlatList
          data={submitted.list}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <SubmittedListCard
              item={item}
              definitions={submitted.definitions}
              onPress={() => onItemPress(item)}
              t={t}
            />
          )}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          windowSize={5}
          maxToRenderPerBatch={10}
          removeClippedSubviews
          refreshControl={
            <RefreshControl
              refreshing={submitted.refreshing}
              onRefresh={submitted.refresh}
              colors={[Theme.primary]}
            />
          }
          contentContainerStyle={approvalScreenStyles.listContent}
        />
      )}
    </View>
  );
}
