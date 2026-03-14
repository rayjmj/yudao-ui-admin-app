/**
 * 云盘传输 Tab：下载/上传子 Tab、任务列表、搜索
 */
import React from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { IconFA } from '@/src/platform/IconFA';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { resolveAutoFocus } from '@/src/platform/useAutoFocus';
import { Theme, rpx } from '@/constants/theme';
import { formatFileSize } from '@/src/services/cloud/constants';
import { TRANSFER_SUB_TAB_KEYS, type TransferTask, type UploadTask } from '@/src/features/cloud/cloudConstants';
import { fmtDate, getFileIcon } from '@/src/features/cloud/cloudUtils';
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
  showTransferTaskDetail: (task: TransferTask) => void;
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
  showTransferTaskDetail,
}: CloudTransferTabProps) {
  const { t } = useTranslation();

  return (
    <>
      <View style={cloudStyles.spaceTabs}>
        <View style={cloudStyles.spaceTabsLeft}>
          {TRANSFER_SUB_TAB_KEYS.map((tab) => (
            <Pressable
              key={tab.key}
              style={[cloudStyles.spaceTab, transferSubTab === tab.key && cloudStyles.spaceTabActive]}
              onPress={() => setTransferSubTab(tab.key)}
            >
              <Text style={[cloudStyles.spaceTabText, transferSubTab === tab.key && cloudStyles.spaceTabTextActive]}>
                {t(tab.labelKey)}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          style={({ pressed }) => [cloudStyles.searchBtn, pressed && cloudStyles.searchBtnPressed]}
          onPress={() => (transferSearchVisible ? closeTransferSearch() : openTransferSearch())}
          hitSlop={16}
          accessibilityLabel={t('cloud.searchTransfer')}
        >
          <IconFA name="search" size={rpx(30)} color={transferSearchVisible ? '#1890ff' : Theme.textSecondary} />
        </Pressable>
      </View>

      {transferSearchVisible && (
        <View style={cloudStyles.searchBar}>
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
              style={cloudStyles.searchClear}
              hitSlop={8}
            >
              <Text style={cloudStyles.searchClearText}>{t('cloud.clear')}</Text>
            </Pressable>
          )}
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
                    <View key={task.id} style={cloudStyles.row}>
                      <View style={cloudStyles.rowMain}>
                        {task.status === 'downloading' ? (
                          <ActivityIndicator size="small" color="#1890ff" style={cloudStyles.rowIcon} />
                        ) : (
                          <IconFA name={fi.icon} size={rpx(40)} color={fi.color} style={cloudStyles.rowIcon} />
                        )}
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={cloudStyles.rowName} numberOfLines={1}>{task.fileName}</Text>
                          <Text style={cloudStyles.rowMeta}>
                            {fmtDate(task.addTime)}{task.fileSize != null ? `  ${formatFileSize(task.fileSize)}` : ''}
                          </Text>
                        </View>
                      </View>
                      {task.status === 'done' ? (
                        <Pressable style={cloudStyles.rowAction} onPress={() => showTransferTaskDetail(task)} hitSlop={12}>
                          <Text style={cloudStyles.rowActionMore}>⋯</Text>
                        </Pressable>
                      ) : task.status === 'downloading' ? (
                        <Text style={{ fontSize: rpx(22), color: '#1890ff', marginLeft: rpx(8) }}>
                          {task.progress != null ? `${task.progress}%` : t('cloud.downloading')}
                        </Text>
                      ) : (
                        <Text style={{ fontSize: rpx(22), color: '#ff4d4f', marginLeft: rpx(8) }}>{t('cloud.failed')}</Text>
                      )}
                    </View>
                  );
                })}
                <Pressable style={cloudStyles.transferClearBtn} onPress={() => setTransferTasks([])}>
                  <Text style={cloudStyles.transferClearText}>{t('cloud.clearRecord')}</Text>
                </Pressable>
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
                <View style={cloudStyles.transferTableHeader}>
                  <Text style={[cloudStyles.transferColName, cloudStyles.transferHeaderText]}>{t('cloud.name')}</Text>
                  <Text style={[cloudStyles.transferColSize, cloudStyles.transferHeaderText]}>{t('cloud.size')}</Text>
                  <Text style={[cloudStyles.transferColTime, cloudStyles.transferHeaderText]}>{t('cloud.modifyTime')}</Text>
                  <Text style={[cloudStyles.transferColCreator, cloudStyles.transferHeaderText]}>{t('cloud.creator')}</Text>
                  <Text style={[cloudStyles.transferColAction, cloudStyles.transferHeaderText]}>{t('cloud.status')}</Text>
                </View>
                {filteredUploadTasks.map((task: UploadTask) => (
                  <View key={task.id} style={cloudStyles.transferTableRow}>
                    <View style={cloudStyles.transferColName}>
                      {task.status === 'uploading' ? (
                        <ActivityIndicator size="small" color="#1890ff" style={cloudStyles.transferRowIcon} />
                      ) : (
                        <IconFA
                          name={getFileIcon(task.fileName).icon}
                          size={rpx(32)}
                          color={getFileIcon(task.fileName).color}
                          style={cloudStyles.transferRowIcon}
                        />
                      )}
                      <Text style={cloudStyles.transferRowName} numberOfLines={1}>{task.fileName}</Text>
                    </View>
                    <Text style={cloudStyles.transferColSize} numberOfLines={1}>
                      {task.status === 'uploading' ? t('cloud.uploadingEllipsis') : (task.fileSize != null ? formatFileSize(task.fileSize) : '-')}
                    </Text>
                    <Text style={cloudStyles.transferColTime} numberOfLines={1}>
                      {task.createTime ? fmtDate(task.createTime) : fmtDate(task.addTime)}
                    </Text>
                    <Text style={cloudStyles.transferColCreator} numberOfLines={1}>
                      {task.creator || '-'}
                    </Text>
                    <View style={cloudStyles.transferColAction}>
                      <Text
                        style={{
                          fontSize: rpx(22),
                          color: task.status === 'uploading' ? '#1890ff' : task.status === 'done' ? '#52c41a' : '#ff4d4f',
                        }}
                      >
                        {task.status === 'uploading' ? t('cloud.uploading') : task.status === 'done' ? t('cloud.done') : t('cloud.failed')}
                      </Text>
                    </View>
                  </View>
                ))}
                <Pressable style={cloudStyles.transferClearBtn} onPress={() => setUploadTasks([])}>
                  <Text style={cloudStyles.transferClearText}>{t('cloud.clearUploadRecord')}</Text>
                </Pressable>
              </>
            )}
          </View>
        )}
      </ScrollView>
    </>
  );
}
