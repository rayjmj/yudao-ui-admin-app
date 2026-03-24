/**
 * 企业云盘页（独立 Stack 页：左上角返回、无底部 tab）
 * 与 Web 端一致：我的云盘、部门云盘、企业空间、我的分享、回收站；右上角加号
 */
import React, { useState, useCallback, useRef } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppFocusEffect } from '@/src/platform/useFocusEffect';
import { SPACE_TYPE } from '@/src/services/cloud/constants';
import { type TopTab, TOP_TAB_KEYS } from '@/src/features/cloud/cloudConstants';
import { useCloudFiles, useCloudTransfer, useCloudShare, useCloudRecycle, useCloudModals, useCloudUploadActions, useCloudFileActions, useCloudShareForm, useCloudFolderOps, useCloudTransferDetail } from '@/src/hooks/cloud';
import { useCloudUpload } from '@/src/contexts/CloudUploadContext';
import {
  CloudFilesTab,
  CloudSharesTab,
  CloudTransferTab,
  CloudRecycleTab,
  NewFolderModal,
  RenameModal,
  ShareConfigModal,
  ShareResultModal,
  ShareEditModal,
  CloudActionSheetModal,
  CloudPlusMenuModal,
  TransferDetailModal,
  FilePreviewModal,
  cloudStyles,
} from '@/src/components/cloud';

export default function CloudScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const cloudUpload = useCloudUpload();

  const [topTab, setTopTab] = useState<TopTab>('files');
  const [spaceType, setSpaceType] = useState<number>(SPACE_TYPE.PERSONAL);
  const [shareSpaceType, setShareSpaceType] = useState<number>(SPACE_TYPE.PERSONAL);

  const files = useCloudFiles(spaceType, setSpaceType);
  const transfer = useCloudTransfer();
  const share = useCloudShare(shareSpaceType);
  const recycle = useCloudRecycle(spaceType);
  const modals = useCloudModals();

  const [searchVisible, setSearchVisible] = useState(false);
  const [searchKeyword, setSearchKeyword] = useState('');
  const skipCloseOnBlurRef = useRef(false);

  const [localProgress, setLocalProgress] = useState<{ done: number; total: number; pct: number } | null>(null);
  const uploadProgress = cloudUpload?.progress ?? localProgress;
  const setUploadProgress = cloudUpload?.setProgress ?? setLocalProgress;

  const uploadActions = useCloudUploadActions({
    folderId: files.folderId,
    spaceType: files.spaceType,
    loadContent: files.loadContent,
    setUploadTasks: transfer.setUploadTasks,
    setTransferSubTab: transfer.setTransferSubTab,
    uploadTaskIdRef: transfer.uploadTaskIdRef,
    uploadProgress,
    setUploadProgress,
    closePlusMenu: modals.closePlusMenu,
    setTopTab,
  });

  const fileActions = useCloudFileActions(files, modals, transfer, setTopTab);
  const shareForm = useCloudShareForm(modals, share);
  const folderOps = useCloudFolderOps(files, modals);
  const transferDetail = useCloudTransferDetail({ modals, setTransferTasks: transfer.setTransferTasks });

  React.useEffect(() => {
    if (topTab === 'files') files.loadContent();
    else if (topTab === 'shares') share.loadSharesData();
    else if (topTab === 'recycle') recycle.loadRecycle();
  }, [topTab]);

  const hasBlurred = useRef(false);
  useAppFocusEffect(useCallback(() => () => { hasBlurred.current = true; }, []));
  useAppFocusEffect(useCallback(() => {
    if (!hasBlurred.current) return;
    if (topTab === 'files') files.loadContent();
    else if (topTab === 'shares') share.loadSharesData();
    else if (topTab === 'recycle') recycle.loadRecycle();
  }, [topTab]));

  const openSearch = useCallback(() => setSearchVisible(true), []);
  const closeSearch = useCallback(() => { setSearchKeyword(''); setSearchVisible(false); }, []);
  const handleSearchBlur = useCallback(() => {
    if (!skipCloseOnBlurRef.current) closeSearch();
    skipCloseOnBlurRef.current = false;
  }, [closeSearch]);

  return (
    <View style={cloudStyles.page}>
      <View style={[cloudStyles.safeTop, { height: insets.top }]} />
      <View style={cloudStyles.header}>
        <Pressable onPress={() => {
          if (topTab === 'files' && files.folderId != null) {
            // 在子文件夹内 → 返回上一级目录
            const bc = files.breadcrumb;
            if (bc.length >= 2) {
              files.setFolderId(bc[bc.length - 2].id);
            } else {
              files.setFolderId(null);
            }
          } else {
            router.back();
          }
        }} style={cloudStyles.headerBack} hitSlop={12}>
          <Text style={cloudStyles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={cloudStyles.headerTitle}>{t('cloud.title')}</Text>
        <Pressable style={({ pressed }) => [cloudStyles.headerRight, pressed && cloudStyles.headerBtnPressed]} hitSlop={16} onPress={topTab === 'files' ? modals.openPlusMenu : undefined}>
          {topTab === 'files' ? <Text style={cloudStyles.headerRightIcon}>+</Text> : <Text style={cloudStyles.headerRightIcon}>{' '}</Text>}
        </Pressable>
      </View>

      <View style={cloudStyles.topTabs}>
        {TOP_TAB_KEYS.map((tab) => (
          <Pressable key={tab.key} style={[cloudStyles.topTab, topTab === tab.key && cloudStyles.topTabActive]} onPress={() => setTopTab(tab.key)}>
            <Text style={[cloudStyles.topTabText, topTab === tab.key && cloudStyles.topTabTextActive]}>{t(tab.labelKey)}</Text>
            {topTab === tab.key && <View style={cloudStyles.topTabIndicator} />}
          </Pressable>
        ))}
      </View>

      {topTab === 'files' && (
        <CloudFilesTab
          spaceType={files.spaceType}
          setSpaceType={files.setSpaceType}
          folderId={files.folderId}
          breadcrumb={files.breadcrumb}
          folders={files.folders}
          files={files.files}
          loading={files.loading}
          refreshing={files.refreshing}
          searchVisible={searchVisible}
          searchKeyword={searchKeyword}
          onSearchChange={setSearchKeyword}
          openSearch={openSearch}
          closeSearch={closeSearch}
          handleSearchBlur={handleSearchBlur}
          skipCloseOnBlurRef={skipCloseOnBlurRef}
          onRefresh={files.onRefresh}
          handleFolderPress={files.handleFolderPress}
          handleBreadcrumbPress={files.handleBreadcrumbPress}
          showFolderActions={fileActions.showFolderActions}
          showFileActions={fileActions.showFileActions}
          handleFilePress={fileActions.handleFilePress}
        />
      )}

      {topTab === 'shares' && (
        <CloudSharesTab
          spaceType={shareSpaceType}
          setSpaceType={setShareSpaceType}
          shares={share.shares}
          sharesLoading={share.sharesLoading}
          sharesRefreshing={share.sharesRefreshing}
          shareListCopyId={share.shareListCopyId}
          onRefresh={share.onRefreshShares}
          handleCopyShareLinkFromList={share.handleCopyShareLinkFromList}
          openShareEdit={shareForm.openShareEditWithState}
          handleCancelShare={share.handleCancelShare}
        />
      )}

      {topTab === 'transfer' && (
        <CloudTransferTab
          transferSubTab={transfer.transferSubTab}
          setTransferSubTab={transfer.setTransferSubTab}
          transferSearchVisible={transfer.transferSearchVisible}
          transferSearchKeyword={transfer.transferSearchKeyword}
          onTransferSearchChange={transfer.setTransferSearchKeyword}
          openTransferSearch={transfer.openTransferSearch}
          closeTransferSearch={transfer.closeTransferSearch}
          handleTransferSearchBlur={transfer.handleTransferSearchBlur}
          skipCloseOnBlurRef={transfer.skipCloseOnBlurRef}
          filteredTransferTasks={transfer.filteredTransferTasks}
          filteredUploadTasks={transfer.filteredUploadTasks}
          setTransferTasks={transfer.setTransferTasks}
          setUploadTasks={transfer.setUploadTasks}
          deleteTransferTasksByIds={transfer.deleteTransferTasksByIds}
          deleteUploadTasksByIds={transfer.deleteUploadTasksByIds}
          showTransferTaskDetail={modals.showTransferTaskDetail}
          bottomInset={insets.bottom}
        />
      )}

      {topTab === 'recycle' && (
        <CloudRecycleTab
          spaceType={spaceType}
          setSpaceType={setSpaceType}
          recycleItems={recycle.recycleItems}
          recycleLoading={recycle.recycleLoading}
          recycleRefreshing={recycle.recycleRefreshing}
          onRefresh={recycle.onRefreshRecycle}
          handleRestoreRecycle={recycle.handleRestoreRecycle}
          handlePermanentDelete={recycle.handlePermanentDelete}
        />
      )}

      <CloudPlusMenuModal
        visible={modals.plusMenuVisible}
        onClose={modals.closePlusMenu}
        onNewFolder={modals.openNewFolder}
        onUploadPhoto={uploadActions.onUploadPhoto}
        onUploadFile={uploadActions.onUploadFile}
      />

      <CloudActionSheetModal
        visible={!!modals.actionSheet}
        actionSheet={modals.actionSheet}
        onClose={() => modals.setActionSheet(null)}
        bottomInset={insets.bottom}
      />

      <TransferDetailModal
        visible={!!modals.transferDetailTask}
        task={modals.transferDetailTask}
        onClose={modals.closeTransferDetail}
        onOpenWithThirdParty={transferDetail.handleOpenWithThirdParty}
        onSaveToAlbum={transferDetail.handleSaveToAlbum}
        bottomInset={insets.bottom}
      />

      <FilePreviewModal
        visible={!!modals.previewFile}
        file={modals.previewFile}
        onClose={modals.closeFilePreview}
      />

      <ShareConfigModal
        visible={modals.shareConfigVisible}
        target={modals.shareTarget}
        passwordMode={shareForm.sharePasswordMode}
        onPasswordModeChange={shareForm.setSharePasswordMode}
        passwordCustom={shareForm.sharePasswordCustom}
        onPasswordCustomChange={shareForm.setSharePasswordCustom}
        expire={shareForm.shareExpire}
        onExpireChange={shareForm.setShareExpire}
        creating={shareForm.shareCreating}
        onClose={modals.closeShareConfig}
        onSubmit={shareForm.handleShareCreate}
      />

      <ShareEditModal
        visible={modals.shareEditVisible}
        share={modals.shareEditTarget}
        passwordMode={shareForm.shareEditPasswordMode}
        onPasswordModeChange={shareForm.setShareEditPasswordMode}
        passwordCustom={shareForm.shareEditPasswordCustom}
        onPasswordCustomChange={shareForm.setShareEditPasswordCustom}
        expire={shareForm.shareEditExpire}
        onExpireChange={shareForm.setShareEditExpire}
        updating={shareForm.shareUpdating}
        onClose={modals.closeShareEdit}
        onSubmit={shareForm.handleShareUpdate}
      />

      <ShareResultModal
        visible={modals.shareResultVisible}
        share={modals.shareResult}
        copyFeedback={shareForm.copyFeedback}
        onClose={() => { modals.closeShareResult(); shareForm.resetCopyFeedback(); }}
        onGoToShares={() => { modals.closeShareResult(); shareForm.resetCopyFeedback(); setTopTab('shares'); }}
        onCopyLink={() => shareForm.handleCopyShareLink(modals.shareResult)}
        onCopyExtractCode={() => shareForm.handleCopyExtractCode(modals.shareResult)}
        onCopyAll={() => shareForm.handleCopyAll(modals.shareResult)}
      />

      <RenameModal
        visible={modals.renameVisible}
        target={modals.renameTarget}
        name={modals.renameName}
        onNameChange={modals.setRenameName}
        onClose={modals.closeRenameModal}
        onSubmit={folderOps.handleRenameSubmit}
      />

      <NewFolderModal
        visible={modals.newFolderVisible}
        newFolderName={folderOps.newFolderName}
        onNameChange={folderOps.setNewFolderName}
        visibleScope={folderOps.visibleScope}
        onVisibleScopeChange={folderOps.setVisibleScope}
        spaceType={files.spaceType}
        folderId={files.folderId}
        onClose={() => { modals.closeNewFolder(); folderOps.setNewFolderName(''); }}
        onSubmit={folderOps.handleCreateFolder}
      />
    </View>
  );
}
