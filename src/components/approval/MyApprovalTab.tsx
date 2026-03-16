import { useTranslation } from 'react-i18next';
import { View, FlatList, Pressable, Text, ActivityIndicator } from 'react-native';
import { Theme, ApprovalTheme } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import { useAppRouter } from '@/src/platform/useAppRouter';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { RefreshControl } from 'react-native';
import type { ApprovalSubTab } from '@/src/features/approval/approvalConstants';
import { useMyApprovalList } from '@/src/hooks/approval/useMyApprovalList';
import { MyApprovalFilterBar } from '@/src/components/approval/MyApprovalFilterBar';
import { ApprovalListCard } from '@/src/components/approval/ApprovalListCard';
import { approvalScreenStyles } from '@/src/features/approval/approvalStyles';

const SUB_TABS: { key: ApprovalSubTab; labelKey: string }[] = [
  { key: 'pending', labelKey: 'approval.subTabs.pending' },
  { key: 'done', labelKey: 'approval.subTabs.done' },
  { key: 'cc', labelKey: 'approval.subTabs.cc' },
];

interface MyApprovalTabProps {
  onPendingCountChange?: (n: number) => void;
}

export function MyApprovalTab({ onPendingCountChange }: MyApprovalTabProps) {
  const { t } = useTranslation();
  const router = useAppRouter();
  const myApproval = useMyApprovalList(onPendingCountChange);

  const onItemPress = (processInstanceId: string, taskId?: string) => {
    if (myApproval.batchMode && myApproval.subTab === 'pending') {
      const id = taskId ?? processInstanceId;
      myApproval.toggleSelect(id);
      return;
    }
    if (myApproval.subTab === 'cc' && taskId) {
      myApproval.markCcAsRead(taskId);
    }
    const q = taskId ? `?taskId=${encodeURIComponent(taskId)}` : '';
    router.push(`/approval/${processInstanceId}${q}` as any);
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
            value={myApproval.search}
            onChangeText={myApproval.setSearch}
            onSubmitEditing={myApproval.handleQuery}
            returnKeyType="search"
          />
        </View>
      </View>
      <View style={approvalScreenStyles.subTabBar}>
        {SUB_TABS.map(({ key, labelKey }) => (
          <Pressable
            key={key}
            style={approvalScreenStyles.subTab}
            onPress={() => myApproval.setSubTab(key)}
          >
            <Text
              style={[
                approvalScreenStyles.subTabText,
                myApproval.subTab === key && approvalScreenStyles.subTabTextActive,
              ]}
            >
              {t(labelKey)}
            </Text>
            {myApproval.subTab === key && <View style={approvalScreenStyles.subTabIndicator} />}
          </Pressable>
        ))}
      </View>
      <MyApprovalFilterBar
        subTab={myApproval.subTab}
        categories={myApproval.categories}
        definitions={myApproval.definitions}
        applicants={myApproval.applicants}
        filterCategory={myApproval.filterCategory}
        setFilterCategory={myApproval.setFilterCategory}
        filterProcessKey={myApproval.filterProcessKey}
        setFilterProcessKey={myApproval.setFilterProcessKey}
        filterCreateTime={myApproval.filterCreateTime}
        setFilterCreateTime={myApproval.setFilterCreateTime}
        filterDoneStatus={myApproval.filterDoneStatus}
        setFilterDoneStatus={myApproval.setFilterDoneStatus}
        filterCcStatus={myApproval.filterCcStatus}
        setFilterCcStatus={myApproval.setFilterCcStatus}
        filterCcRead={myApproval.filterCcRead}
        setFilterCcRead={myApproval.setFilterCcRead}
        batchMode={myApproval.batchMode}
        onToggleBatchMode={myApproval.toggleBatchMode}
        updateQueryCreateTime={myApproval.updateQueryCreateTime}
        t={t}
      />
      {myApproval.error ? (
        <View style={approvalScreenStyles.centered}>
          <Text style={approvalScreenStyles.errorText}>{myApproval.error}</Text>
          <Pressable style={approvalScreenStyles.retryBtn} onPress={myApproval.handleQuery}>
            <Text style={approvalScreenStyles.retryBtnText}>{t('common.retry')}</Text>
          </Pressable>
        </View>
      ) : myApproval.loading && myApproval.list.length === 0 ? (
        <View style={approvalScreenStyles.centered}>
          <ActivityIndicator size="large" color={ApprovalTheme.primary} />
        </View>
      ) : myApproval.list.length === 0 ? (
        <View style={approvalScreenStyles.emptyWrapper}>
          <Text style={approvalScreenStyles.emptyText}>
            {myApproval.subTab === 'pending'
              ? t('approval.empty.noPending')
              : myApproval.subTab === 'done'
                ? t('approval.empty.noDone')
                : t('approval.empty.noCc')}
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            data={myApproval.list}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <ApprovalListCard
                item={item}
                subTab={myApproval.subTab}
                definitions={myApproval.definitions}
                batchMode={myApproval.batchMode}
                selected={myApproval.selectedIds.has(item.id)}
                onPress={() => onItemPress(item.processInstanceId, item.id)}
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
                refreshing={myApproval.refreshing}
                onRefresh={myApproval.refresh}
                colors={[ApprovalTheme.primary]}
              />
            }
            contentContainerStyle={approvalScreenStyles.listContent}
          />
          {myApproval.batchMode &&
            myApproval.selectedIds.size > 0 &&
            myApproval.subTab === 'pending' && (
              <View style={approvalScreenStyles.batchBar}>
                <Pressable
                  style={[approvalScreenStyles.batchBtn, approvalScreenStyles.batchBtnReject]}
                  onPress={myApproval.handleBatchReject}
                  disabled={myApproval.batchSubmitting}
                >
                  <Text style={approvalScreenStyles.modalBtnTextWhite}>
                    {t('approval.batch.rejectBtn')}
                  </Text>
                </Pressable>
                <Pressable
                  style={[approvalScreenStyles.batchBtn, approvalScreenStyles.batchBtnApprove]}
                  onPress={myApproval.handleBatchApprove}
                  disabled={myApproval.batchSubmitting}
                >
                  <Text style={approvalScreenStyles.modalBtnTextWhite}>
                    {myApproval.batchSubmitting
                      ? t('approval.batch.processing')
                      : t('approval.batch.approveBtn')}
                  </Text>
                </Pressable>
              </View>
            )}
        </>
      )}
    </View>
  );
}
