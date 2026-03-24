/**
 * 云盘传输 Tab：下载/上传子 Tab、任务列表、搜索、多选删除
 */
import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme, rpx } from '@/constants/theme';
import { formatFileSize } from '@/src/services/cloud/constants';
import { TRANSFER_SUB_TAB_KEYS, type TransferTask, type UploadTask } from '@/src/features/cloud/cloudConstants';
import { getFileIcon, fmtDate } from '@/src/features/cloud/cloudUtils';
import { cloudStyles } from './CloudStyles';

type CloudTransferTabProps = {
  transferSubTab: 'download' | 'upload';
  setTransferSubTab: (t: 'download' | 'upload') => void;
  transferSearchVisible: boolean;
  transferSearchKeyword: string;
  onTransferSearchChange: (v: string) => void;
  openTransferSearch: () => void;
  closeTransferSearch: () => void;
  handleTransferSearchBlur: () => void;
  skipCloseOnBlurRef: React.MutableRefObject<boolean>;
  filteredTransferTasks: TransferTask[];
  filteredUploadTasks: UploadTask[];
  setTransferTasks: React.Dispatch<React.SetStateAction<TransferTask[]>>;
  setUploadTasks: React.Dispatch<React.SetStateAction<UploadTask[]>>;
  deleteTransferTasksByIds: (ids: string[]) => void;
  deleteUploadTasksByIds: (ids: string[]) => void;
  showTransferTaskDetail: (task: TransferTask) => void;
  bottomInset?: number;
};

export function CloudTransferTab({
  transferSubTab,
  setTransferSubTab,
  transferSearchVisible,
  transferSearchKeyword,
  onTransferSearchChange,
  openTransferSearch,
  closeTransferSearch,
  handleTransferSearchBlur,
  skipCloseOnBlurRef,
  filteredTransferTasks,
  filteredUploadTasks,
  setTransferTasks,
  setUploadTasks,
  deleteTransferTasksByIds,
  deleteUploadTasksByIds,
  showTransferTaskDetail,
  bottomInset = 0,
}: CloudTransferTabProps) {
  const { t } = useTranslation();

  // 选择模式状态
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSelectMode = useCallback(() => {
    setSelectMode((prev) => {
      if (prev) setSelectedIds(new Set()); // 退出时清空选中
      return !prev;
    });
  }, []);

  // 切换子 tab 时退出选择模式
  const handleSubTabChange = useCallback((tab: 'download' | 'upload') => {
    setTransferSubTab(tab);
    setSelectMode(false);
    setSelectedIds(new Set());
  }, [setTransferSubTab]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const currentTasks = transferSubTab === 'download' ? filteredTransferTasks : filteredUploadTasks;

  const handleSelectAll = useCallback(() => {
    if (selectedIds.size === currentTasks.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(currentTasks.map((t) => t.id)));
    }
  }, [currentTasks, selectedIds.size]);

  const handleDeleteSelected = useCallback(() => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    Alert.alert(
      t('common.confirm'),
      t('cloud.deleteSelected', { count: ids.length }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          style: 'destructive',
          onPress: () => {
            if (transferSubTab === 'download') {
              deleteTransferTasksByIds(ids);
            } else {
              deleteUploadTasksByIds(ids);
            }
            setSelectedIds(new Set());
            setSelectMode(false);
          },
        },
      ],
    );
  }, [selectedIds, transferSubTab, deleteTransferTasksByIds, deleteUploadTasksByIds, t]);


  const renderCheckbox = (id: string) => {
    const checked = selectedIds.has(id);
    return (
      <Pressable
        style={[cloudStyles.checkbox, checked && cloudStyles.checkboxChecked]}
        onPress={() => toggleSelect(id)}
        hitSlop={8}
      >
        {checked && <Text style={cloudStyles.checkboxInner}>✓</Text>}
      </Pressable>
    );
  };

  return (
    <>
      <View style={cloudStyles.spaceTabs}>
        <View style={cloudStyles.spaceTabsLeft}>
          {TRANSFER_SUB_TAB_KEYS.map((tab) => (
            <Pressable
              key={tab.key}
              style={[cloudStyles.spaceTab, transferSubTab === tab.key && cloudStyles.spaceTabActive]}
              onPress={() => handleSubTabChange(tab.key)}
            >
              <Text style={[cloudStyles.spaceTabText, transferSubTab === tab.key && cloudStyles.spaceTabTextActive]}>
                {t(tab.labelKey)}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: rpx(16) }}>
          {/* 管理按钮（仅有记录时显示） */}
          {currentTasks.length > 0 && (
            <Pressable style={cloudStyles.manageBtn} onPress={toggleSelectMode} hitSlop={8}>
              <Text style={cloudStyles.manageBtnText}>
                {selectMode ? t('cloud.cancelManage') : t('cloud.manage')}
              </Text>
            </Pressable>
          )}
          <Pressable
            style={({ pressed }) => [cloudStyles.searchBtn, pressed && cloudStyles.searchBtnPressed]}
            onPress={() => (transferSearchVisible ? closeTransferSearch() : openTransferSearch())}
            hitSlop={16}
            accessibilityLabel={t('cloud.searchTransfer')}
          >
            <IconFA name="search" size={rpx(30)} color={transferSearchVisible ? '#1890ff' : Theme.textSecondary} />
          </Pressable>
        </View>
      </View>

      {transferSearchVisible && (
        <View style={cloudStyles.searchBar}>
          <View style={cloudStyles.searchInputWrap}>
            <SafeTextInput
              style={cloudStyles.searchInput}
              placeholder={t('cloud.searchFileName')}
              placeholderTextColor={Theme.textPlaceholder}
              value={transferSearchKeyword}
              onChangeText={onTransferSearchChange}
              autoFocus={resolveAutoFocus(true)}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={closeTransferSearch}
              onBlur={handleTransferSearchBlur}
            />
            {transferSearchKeyword.length > 0 && (
              <Pressable
                onPressIn={() => { skipCloseOnBlurRef.current = true; }}
                onPress={() => onTransferSearchChange('')}
                style={cloudStyles.searchClearIcon}
                hitSlop={8}
              >
                <IconFA name="times-circle" size={rpx(28)} color={Theme.textPlaceholder} />
              </Pressable>
            )}
          </View>
          <Pressable onPress={closeTransferSearch} style={cloudStyles.searchClose} hitSlop={8}>
            <Text style={cloudStyles.searchClearText}>{t('common.close')}</Text>
          </Pressable>
        </View>
      )}

      <ScrollView
        style={cloudStyles.list}
        contentContainerStyle={
          (transferSubTab === 'download' ? filteredTransferTasks.length === 0 : filteredUploadTasks.length === 0)
            ? cloudStyles.listEmpty
            : undefined
        }
        keyboardShouldPersistTaps="always"
      >
        {transferSubTab === 'download' && (
          <View style={[cloudStyles.transferSection, filteredTransferTasks.length === 0 && cloudStyles.transferSectionEmpty]}>
            {filteredTransferTasks.length === 0 ? (
              <View style={cloudStyles.emptyState}>
                <IconFA name="cloud-download" size={rpx(80)} color={Theme.textPlaceholder} style={cloudStyles.emptyIcon} />
                <Text style={cloudStyles.emptyText}>
                  {transferSearchKeyword ? t('cloud.noTransferRecord') : t('cloud.noDownloadRecord')}
                </Text>
                {!transferSearchKeyword && (
                  <Text style={cloudStyles.transferHint}>{t('cloud.downloadRecordHint')}</Text>
                )}
              </View>
            ) : (
              <>
                {filteredTransferTasks.map((task: TransferTask) => {
                  const fi = getFileIcon(task.fileName);
                  return (
                    <Pressable
                      key={task.id}
                      style={cloudStyles.row}
                      onPress={selectMode ? () => toggleSelect(task.id) : undefined}
                    >
                      <View style={cloudStyles.rowMain}>
                        {selectMode && renderCheckbox(task.id)}
                        {task.status === 'downloading' ? (
                          <View style={[cloudStyles.rowIconWrap, { backgroundColor: '#e6f4ff' }]}>
                            <ActivityIndicator size="small" color="#1890ff" />
                          </View>
                        ) : (
                          <View style={[cloudStyles.rowIconWrap, { backgroundColor: fi.color + '1A' }]}>
                            <IconFA name={fi.icon} size={rpx(40)} color={fi.color} />
                          </View>
                        )}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={cloudStyles.rowName} numberOfLines={1}>{task.fileName}</Text>
                          <Text style={cloudStyles.rowSub}>
                            {fmtDate(task.addTime)}  {task.fileSize != null ? formatFileSize(task.fileSize) : ''}
                          </Text>
                        </View>
                      </View>
                      {!selectMode && (
                        task.status === 'done' ? (
                          <Pressable style={cloudStyles.rowAction} onPress={() => showTransferTaskDetail(task)} hitSlop={12}>
                            <Text style={cloudStyles.rowActionMore}>⋯</Text>
                          </Pressable>
                        ) : task.status === 'downloading' ? (
                          <Text style={{ fontSize: rpx(22), color: '#1890ff', marginLeft: rpx(8) }}>
                            {task.progress != null ? `${task.progress}%` : t('cloud.downloading')}
                          </Text>
                        ) : (
                          <Text style={{ fontSize: rpx(22), color: '#ff4d4f', marginLeft: rpx(8) }}>{t('cloud.failed')}</Text>
                        )
                      )}
                    </Pressable>
                  );
                })}
              </>
            )}
          </View>
        )}

        {transferSubTab === 'upload' && (
          <View style={[cloudStyles.transferSection, filteredUploadTasks.length === 0 && cloudStyles.transferSectionEmpty]}>
            {filteredUploadTasks.length === 0 ? (
              <View style={cloudStyles.emptyState}>
                <IconFA name="cloud-upload" size={rpx(80)} color={Theme.textPlaceholder} style={cloudStyles.emptyIcon} />
                <Text style={cloudStyles.emptyText}>
                  {transferSearchKeyword ? t('cloud.noUploadRecord') : t('cloud.noUploadHistory')}
                </Text>
                {!transferSearchKeyword && (
                  <Text style={cloudStyles.transferHint}>{t('cloud.uploadRecordHint')}</Text>
                )}
              </View>
            ) : (
              <>
                {filteredUploadTasks.map((task: UploadTask) => {
                  const fi = getFileIcon(task.fileName);
                  return (
                    <Pressable
                      key={task.id}
                      style={cloudStyles.row}
                      onPress={selectMode ? () => toggleSelect(task.id) : undefined}
                    >
                      <View style={cloudStyles.rowMain}>
                        {selectMode && renderCheckbox(task.id)}
                        {task.status === 'uploading' ? (
                          <View style={[cloudStyles.rowIconWrap, { backgroundColor: '#e6f4ff' }]}>
                            <ActivityIndicator size="small" color="#1890ff" />
                          </View>
                        ) : (
                          <View style={[cloudStyles.rowIconWrap, { backgroundColor: fi.color + '1A' }]}>
                            <IconFA name={fi.icon} size={rpx(40)} color={fi.color} />
                          </View>
                        )}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={cloudStyles.rowName} numberOfLines={1}>{task.fileName}</Text>
                          <Text style={cloudStyles.rowSub}>
                            {fmtDate(task.addTime)}  {task.fileSize != null ? formatFileSize(task.fileSize) : ''}
                          </Text>
                        </View>
                      </View>
                      {!selectMode && (
                        task.status === 'uploading' ? (
                          <Text style={{ fontSize: rpx(22), color: '#1890ff', marginLeft: rpx(8) }}>
                            {task.progress != null ? `${task.progress}%` : t('cloud.uploading')}
                          </Text>
                        ) : task.status === 'done' ? (
                          <Text style={{ fontSize: rpx(22), color: '#52c41a', marginLeft: rpx(8) }}>{t('cloud.done')}</Text>
                        ) : (
                          <Text style={{ fontSize: rpx(22), color: '#ff4d4f', marginLeft: rpx(8) }}>{t('cloud.failed')}</Text>
                        )
                      )}
                    </Pressable>
                  );
                })}
              </>
            )}
          </View>
        )}
      </ScrollView>

      {/* 选择模式底部工具栏 */}
      {selectMode && currentTasks.length > 0 && (
        <View style={[cloudStyles.selectToolbar, { paddingBottom: rpx(16) + bottomInset }]}>
          <Pressable style={cloudStyles.selectToolbarBtn} onPress={handleSelectAll}>
            <Text style={cloudStyles.selectToolbarBtnText}>
              {selectedIds.size === currentTasks.length ? t('cloud.deselectAll') : t('cloud.selectAll')}
            </Text>
          </Pressable>
          <Pressable
            style={[cloudStyles.deleteBtn, selectedIds.size === 0 && cloudStyles.deleteBtnDisabled]}
            onPress={handleDeleteSelected}
            disabled={selectedIds.size === 0}
          >
            <Text style={cloudStyles.deleteBtnText}>
              {selectedIds.size > 0
                ? t('cloud.deleteSelected', { count: selectedIds.size })
                : t('cloud.deleted')}
            </Text>
          </Pressable>
        </View>
      )}
    </>
  );
}
