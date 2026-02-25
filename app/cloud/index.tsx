/**
 * 企业云盘页（独立 Stack 页：左上角返回、无底部 tab）
 * 与 Web 端一致：我的云盘、部门云盘、企业空间、我的分享、回收站；右上角加号
 */
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Theme, rpx } from '@/constants/theme';
import { isUnauthorizedError } from '@/src/services/api';
import { SPACE_TYPE, SPACE_TYPE_LABELS, VISIBLE_SCOPE, VISIBLE_SCOPE_LABELS, formatFileSize } from '@/src/services/cloud/constants';
import * as CloudFolder from '@/src/services/cloud/folder';
import * as CloudShare from '@/src/services/cloud/share';
import * as CloudRecycle from '@/src/services/cloud/recycle';
import type { CloudFolderVO, CloudFileVO, CloudFolderCreateReqVO } from '@/src/services/cloud/types';
import type { CloudShareVO } from '@/src/services/cloud/share';
import type { CloudRecycleItemVO } from '@/src/services/cloud/recycle';

function fmtDate(s: string | number): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return y + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}

/* ============== 顶部 Tab 定义 ============== */
type TopTab = 'files' | 'shares' | 'recycle';

const TOP_TABS: { key: TopTab; label: string }[] = [
  { key: 'files', label: '文件' },
  { key: 'shares', label: '我的分享' },
  { key: 'recycle', label: '回收站' },
];

const SPACE_TABS = [
  { key: SPACE_TYPE.PERSONAL, label: '我的云盘' },
  { key: SPACE_TYPE.DEPARTMENT, label: '部门云盘' },
  { key: SPACE_TYPE.ENTERPRISE, label: '企业空间' },
];

const UPLOAD_SHEET_HEIGHT = Math.min(Dimensions.get('window').height * 0.32, 220);

const SHARE_STATUS_LABELS: Record<number, string> = { 1: '正常', 2: '已过期', 3: '已取消' };
const SHARE_STATUS_COLORS: Record<number, string> = { 1: '#52c41a', 2: '#faad14', 3: '#ff4d4f' };
const RESOURCE_TYPE_LABELS: Record<number, string> = { 1: '文件', 2: '文件夹' };

export default function CloudScreen() {
  const router = useAppRouter();
  const insets = useSafeAreaInsets();

  /* ---- 顶部 Tab ---- */
  const [topTab, setTopTab] = useState<TopTab>('files');

  /* ---- 文件浏览状态 ---- */
  const [spaceType, setSpaceType] = useState(SPACE_TYPE.PERSONAL);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [breadcrumb, setBreadcrumb] = useState<CloudFolderVO[]>([]);
  const [folders, setFolders] = useState<CloudFolderVO[]>([]);
  const [files, setFiles] = useState<CloudFileVO[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  /* ---- 分享列表状态 ---- */
  const [shares, setShares] = useState<CloudShareVO[]>([]);
  const [sharesLoading, setSharesLoading] = useState(false);
  const [sharesRefreshing, setSharesRefreshing] = useState(false);

  /* ---- 回收站状态 ---- */
  const [recycleItems, setRecycleItems] = useState<CloudRecycleItemVO[]>([]);
  const [recycleLoading, setRecycleLoading] = useState(false);
  const [recycleRefreshing, setRecycleRefreshing] = useState(false);

  /* ---- 新建文件夹弹窗 ---- */
  const [plusMenuVisible, setPlusMenuVisible] = useState(false);
  const [newFolderVisible, setNewFolderVisible] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [visibleScope, setVisibleScope] = useState(VISIBLE_SCOPE.ALL_DEPT);
  const [visibleUserIds, setVisibleUserIds] = useState<number[]>([]);

  /* ============== 文件列表加载 ============== */
  const loadContent = useCallback(async () => {
    setLoading(true);
    try {
      const params: { spaceType: number; deptId?: number } = { spaceType };
      const data = await CloudFolder.getCloudFolderContent(folderId, params);
      setFolders(data.folders || []);
      setFiles(data.files || []);
      if (folderId != null) {
        const path = await CloudFolder.getCloudFolderPath(folderId);
        setBreadcrumb(path || []);
      } else {
        setBreadcrumb([]);
      }
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : '加载失败';
      Alert.alert('提示', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [spaceType, folderId]);

  /* ============== 分享列表加载 ============== */
  const loadShares = useCallback(async () => {
    setSharesLoading(true);
    try {
      const data = await CloudShare.getCloudSharePage({ pageNo: 1, pageSize: 100 });
      setShares(data.list || []);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : '加载失败';
      Alert.alert('提示', msg);
    } finally {
      setSharesLoading(false);
      setSharesRefreshing(false);
    }
  }, []);

  /* ============== 回收站加载 ============== */
  const loadRecycle = useCallback(async () => {
    setRecycleLoading(true);
    try {
      const data = await CloudRecycle.getCloudRecycleList({ spaceType });
      setRecycleItems(data || []);
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : '加载失败';
      Alert.alert('提示', msg);
    } finally {
      setRecycleLoading(false);
      setRecycleRefreshing(false);
    }
  }, [spaceType]);

  /* ============== 根据当前 Tab 加载数据 ============== */
  React.useEffect(() => {
    if (topTab === 'files') loadContent();
    else if (topTab === 'shares') loadShares();
    else if (topTab === 'recycle') loadRecycle();
  }, [topTab, loadContent, loadShares, loadRecycle]);

  /* ============== 上传/加号弹窗 ============== */
  const openPlusMenu = useCallback(() => setPlusMenuVisible(true), []);
  const closePlusMenu = useCallback(() => setPlusMenuVisible(false), []);

  const onUploadFile = useCallback(() => {
    closePlusMenu();
    Alert.alert('提示', '请安装 expo-document-picker 后使用上传文件');
  }, [closePlusMenu]);

  const onUploadPhoto = useCallback(() => {
    closePlusMenu();
    Alert.alert('提示', '请安装 expo-image-picker 后使用上传照片');
  }, [closePlusMenu]);

  const onNewFolder = useCallback(() => {
    closePlusMenu();
    setNewFolderVisible(true);
  }, [closePlusMenu]);

  /* ============== 文件 Tab 操作 ============== */
  const onRefreshFiles = () => { setRefreshing(true); loadContent(); };
  const handleFolderPress = (f: CloudFolderVO) => setFolderId(f.id);
  const handleBreadcrumbPress = (index: number) => {
    if (index < 0) { setFolderId(null); return; }
    const item = breadcrumb[index];
    setFolderId(item?.id ?? null);
  };

  const handleCreateFolder = async () => {
    const name = newFolderName.trim();
    if (!name) { Alert.alert('提示', '请输入文件夹名称'); return; }
    try {
      const createData: CloudFolderCreateReqVO = { name, parentId: folderId, spaceType };
      if (spaceType === SPACE_TYPE.DEPARTMENT && folderId == null) {
        createData.visibleScope = visibleScope;
        if (visibleScope === VISIBLE_SCOPE.SPECIFIED) createData.visibleUserIds = visibleUserIds;
      }
      const id = await CloudFolder.createCloudFolder(createData);
      if (spaceType === SPACE_TYPE.DEPARTMENT && folderId == null && id && visibleScope !== VISIBLE_SCOPE.ALL_DEPT) {
        try {
          await CloudFolder.updateCloudFolderPermission({
            id, visibleScope,
            visibleUserIds: visibleScope === VISIBLE_SCOPE.SPECIFIED ? visibleUserIds : undefined,
          });
        } catch (_) {}
      }
      setNewFolderVisible(false);
      setNewFolderName('');
      setVisibleScope(VISIBLE_SCOPE.ALL_DEPT);
      setVisibleUserIds([]);
      loadContent();
    } catch (e) {
      if (isUnauthorizedError(e)) return;
      const msg = e instanceof Error ? e.message : '创建失败';
      Alert.alert('失败', msg);
    }
  };

  /* ============== 分享 Tab 操作 ============== */
  const onRefreshShares = () => { setSharesRefreshing(true); loadShares(); };
  const handleCancelShare = (share: CloudShareVO) => {
    if (share.status !== 1) return;
    Alert.alert('取消分享', `确定取消「${share.resourceName}」的分享？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '确定',
        style: 'destructive',
        onPress: async () => {
          try {
            await CloudShare.cancelCloudShareById(share.id);
            loadShares();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert('失败', e instanceof Error ? e.message : '操作失败');
          }
        },
      },
    ]);
  };

  /* ============== 回收站 Tab 操作 ============== */
  const onRefreshRecycle = () => { setRecycleRefreshing(true); loadRecycle(); };

  const handleRestoreRecycle = (item: CloudRecycleItemVO) => {
    Alert.alert('恢复', `确定恢复「${item.resourceName}」？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '恢复',
        onPress: async () => {
          try {
            await CloudRecycle.restoreCloudRecycle({
              resourceType: item.resourceType,
              resourceIds: [item.resourceId],
            });
            loadRecycle();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert('失败', e instanceof Error ? e.message : '操作失败');
          }
        },
      },
    ]);
  };

  const handlePermanentDelete = (item: CloudRecycleItemVO) => {
    Alert.alert('彻底删除', `「${item.resourceName}」删除后不可恢复，确定？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await CloudRecycle.permanentDeleteCloudRecycle({
              resourceType: item.resourceType,
              resourceIds: [item.resourceId],
            });
            loadRecycle();
          } catch (e) {
            if (isUnauthorizedError(e)) return;
            Alert.alert('失败', e instanceof Error ? e.message : '操作失败');
          }
        },
      },
    ]);
  };

  /* ============== 渲染 ============== */
  const filesEmpty = !loading && folders.length === 0 && files.length === 0;
  const sharesEmpty = !sharesLoading && shares.length === 0;
  const recycleEmpty = !recycleLoading && recycleItems.length === 0;

  return (
    <View style={styles.page}>
      {/* 安全区 + 自定义导航栏（与打卡/申请一致，无系统 header 白圈） */}
      <View style={[styles.safeTop, { height: insets.top }]} />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.headerBack} hitSlop={12}>
          <Text style={styles.headerBackIcon}>{'‹'}</Text>
        </Pressable>
        <Text style={styles.headerTitle}>企业云盘</Text>
        {topTab === 'files' ? (
          <Pressable style={styles.headerRight} hitSlop={12} onPress={openPlusMenu}>
            <Text style={styles.headerRightIcon}>+</Text>
          </Pressable>
        ) : (
          <View style={styles.headerRight} />
        )}
      </View>

      {/* ---- 顶部 Tab 栏 ---- */}
      <View style={styles.topTabs}>
        {TOP_TABS.map((tab) => (
          <Pressable
            key={tab.key}
            style={[styles.topTab, topTab === tab.key && styles.topTabActive]}
            onPress={() => setTopTab(tab.key)}
          >
            <Text style={[styles.topTabText, topTab === tab.key && styles.topTabTextActive]}>
              {tab.label}
            </Text>
            {topTab === tab.key && <View style={styles.topTabIndicator} />}
          </Pressable>
        ))}
      </View>

      {/* ================== 文件 Tab ================== */}
      {topTab === 'files' && (
        <>
          {/* 空间切换 */}
          <View style={styles.spaceTabs}>
            {SPACE_TABS.map((tab) => (
              <Pressable
                key={tab.key}
                style={[styles.spaceTab, spaceType === tab.key && styles.spaceTabActive]}
                onPress={() => { setSpaceType(tab.key); setFolderId(null); }}
              >
                <Text style={[styles.spaceTabText, spaceType === tab.key && styles.spaceTabTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* 面包屑 */}
          {breadcrumb.length > 0 && (
            <View style={styles.breadcrumb}>
              <Pressable onPress={() => handleBreadcrumbPress(-1)}>
                <Text style={styles.breadcrumbItem}>{SPACE_TYPE_LABELS[spaceType]}</Text>
              </Pressable>
              {breadcrumb.map((item, index) => (
                <React.Fragment key={item.id}>
                  <Text style={styles.breadcrumbSep}> / </Text>
                  <Pressable onPress={() => handleBreadcrumbPress(index)}>
                    <Text style={styles.breadcrumbItem}>{item.name}</Text>
                  </Pressable>
                </React.Fragment>
              ))}
            </View>
          )}

          {/* 文件列表 */}
          <ScrollView
            style={styles.list}
            contentContainerStyle={filesEmpty ? styles.listEmpty : undefined}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefreshFiles} />}
          >
            {loading ? (
              <View style={styles.loadingWrap}><ActivityIndicator size="large" color={Theme.primary} /></View>
            ) : filesEmpty ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📁</Text>
                <Text style={styles.emptyText}>当前没有文件</Text>
              </View>
            ) : (
              <>
                {folders.map((f) => (
                  <Pressable key={'f-' + f.id} style={styles.row} onPress={() => handleFolderPress(f)}>
                    <Text style={styles.rowIcon}>📁</Text>
                    <Text style={styles.rowName} numberOfLines={1}>{f.name}</Text>
                  </Pressable>
                ))}
                {files.map((f) => (
                  <View key={'file-' + f.id} style={styles.row}>
                    <Text style={styles.rowIcon}>📄</Text>
                    <Text style={styles.rowName} numberOfLines={1}>{f.name}</Text>
                    <Text style={styles.rowMeta}>{formatFileSize(f.size)}</Text>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        </>
      )}

      {/* ================== 我的分享 Tab ================== */}
      {topTab === 'shares' && (
        <ScrollView
          style={styles.list}
          contentContainerStyle={sharesEmpty ? styles.listEmpty : undefined}
          refreshControl={<RefreshControl refreshing={sharesRefreshing} onRefresh={onRefreshShares} />}
        >
          {sharesLoading ? (
            <View style={styles.loadingWrap}><ActivityIndicator size="large" color={Theme.primary} /></View>
          ) : sharesEmpty ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>🔗</Text>
              <Text style={styles.emptyText}>暂无分享</Text>
            </View>
          ) : (
            shares.map((s) => (
              <Pressable
                key={s.id}
                style={styles.shareRow}
                onLongPress={() => handleCancelShare(s)}
              >
                <View style={styles.shareHeader}>
                  <Text style={styles.shareIcon}>{s.resourceType === 2 ? '📁' : '📄'}</Text>
                  <Text style={styles.shareName} numberOfLines={1}>{s.resourceName}</Text>
                  <View style={[styles.shareBadge, { backgroundColor: SHARE_STATUS_COLORS[s.status] || '#999' }]}>
                    <Text style={styles.shareBadgeText}>{SHARE_STATUS_LABELS[s.status] || '未知'}</Text>
                  </View>
                </View>
                <View style={styles.shareMeta}>
                  <Text style={styles.shareMetaText}>
                    {RESOURCE_TYPE_LABELS[s.resourceType] || ''}
                    {' · '}
                    浏览 {s.viewCount}  下载 {s.downloadCount}
                  </Text>
                  <Text style={styles.shareMetaText}>
                    {s.createTime ? fmtDate(s.createTime) : ''}
                    {s.expireTime ? ` · 过期 ${fmtDate(s.expireTime)}` : ' · 永久有效'}
                  </Text>
                </View>
                {s.status === 1 && (
                  <Text style={styles.shareHint}>长按可取消分享</Text>
                )}
              </Pressable>
            ))
          )}
        </ScrollView>
      )}

      {/* ================== 回收站 Tab ================== */}
      {topTab === 'recycle' && (
        <>
          {/* 回收站也按当前空间筛选 */}
          <View style={styles.spaceTabs}>
            {SPACE_TABS.map((tab) => (
              <Pressable
                key={tab.key}
                style={[styles.spaceTab, spaceType === tab.key && styles.spaceTabActive]}
                onPress={() => setSpaceType(tab.key)}
              >
                <Text style={[styles.spaceTabText, spaceType === tab.key && styles.spaceTabTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={recycleEmpty ? styles.listEmpty : undefined}
            refreshControl={<RefreshControl refreshing={recycleRefreshing} onRefresh={onRefreshRecycle} />}
          >
            {recycleLoading ? (
              <View style={styles.loadingWrap}><ActivityIndicator size="large" color={Theme.primary} /></View>
            ) : recycleEmpty ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>🗑️</Text>
                <Text style={styles.emptyText}>回收站为空</Text>
              </View>
            ) : (
              recycleItems.map((item) => (
                <View key={`${item.resourceType}-${item.resourceId}`} style={styles.recycleRow}>
                  <View style={styles.recycleInfo}>
                    <Text style={styles.rowIcon}>{item.resourceType === 2 ? '📁' : '📄'}</Text>
                    <View style={styles.recycleTexts}>
                      <Text style={styles.rowName} numberOfLines={1}>{item.resourceName}</Text>
                      <Text style={styles.recycleMeta}>
                        {item.size > 0 ? formatFileSize(item.size) + ' · ' : ''}
                        {item.deletedTime ? fmtDate(item.deletedTime) : ''} 删除
                        {item.deletedByName ? ` · ${item.deletedByName}` : ''}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.recycleActions}>
                    <Pressable style={styles.recycleBtn} onPress={() => handleRestoreRecycle(item)}>
                      <Text style={styles.recycleBtnRestore}>恢复</Text>
                    </Pressable>
                    <Pressable style={styles.recycleBtn} onPress={() => handlePermanentDelete(item)}>
                      <Text style={styles.recycleBtnDelete}>删除</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </>
      )}

      {/* =============== 上传加号弹窗 =============== */}
      <Modal visible={plusMenuVisible} transparent animationType="fade" onRequestClose={closePlusMenu}>
        <Pressable style={styles.uploadOverlay} onPress={closePlusMenu}>
          <Pressable style={styles.uploadSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.uploadHandle} />
            <View style={styles.uploadActions}>
              <Pressable style={styles.uploadActionItem} onPress={onNewFolder}>
                <View style={[styles.uploadActionIcon, styles.uploadActionIconFolder]}>
                  <Text style={styles.uploadActionIconText}>📁</Text>
                  <Text style={styles.uploadActionPlus}>+</Text>
                </View>
                <Text style={styles.uploadActionLabel}>新建文件夹</Text>
              </Pressable>
              <Pressable style={styles.uploadActionItem} onPress={onUploadPhoto}>
                <View style={[styles.uploadActionIcon, styles.uploadActionIconPhoto]}>
                  <Text style={styles.uploadActionIconText}>🖼</Text>
                </View>
                <Text style={styles.uploadActionLabel}>上传照片</Text>
              </Pressable>
              <Pressable style={styles.uploadActionItem} onPress={onUploadFile}>
                <View style={[styles.uploadActionIcon, styles.uploadActionIconFile]}>
                  <Text style={styles.uploadActionIconText}>📄</Text>
                </View>
                <Text style={styles.uploadActionLabel}>上传文件</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* =============== 新建文件夹弹窗 =============== */}
      {newFolderVisible && (
        <View style={styles.modalMask}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>新建文件夹</Text>
            <Text style={styles.modalLabel}>文件夹名称</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="请输入名称"
              placeholderTextColor={Theme.textPlaceholder}
              value={newFolderName}
              onChangeText={setNewFolderName}
              autoFocus
            />
            {spaceType === SPACE_TYPE.DEPARTMENT && folderId == null && (
              <>
                <Text style={styles.modalLabel}>可见范围（与 Web 一致）</Text>
                <View style={styles.visibleScopeRow}>
                  {[VISIBLE_SCOPE.ALL_DEPT, VISIBLE_SCOPE.SPECIFIED, VISIBLE_SCOPE.SELF_ONLY].map((s) => (
                    <Pressable
                      key={s}
                      style={[styles.visibleScopeBtn, visibleScope === s && styles.visibleScopeBtnActive]}
                      onPress={() => setVisibleScope(s)}
                    >
                      <Text style={[styles.visibleScopeText, visibleScope === s && styles.visibleScopeTextActive]}>
                        {VISIBLE_SCOPE_LABELS[s]}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {visibleScope === VISIBLE_SCOPE.SPECIFIED && (
                  <Text style={styles.modalHint}>指定人员：请在 Web 端选择或后续在权限设置中配置</Text>
                )}
              </>
            )}
            <View style={styles.modalActions}>
              <Pressable style={styles.modalBtn} onPress={() => { setNewFolderVisible(false); setNewFolderName(''); }}>
                <Text style={styles.modalBtnText}>取消</Text>
              </Pressable>
              <Pressable style={[styles.modalBtn, styles.modalBtnPrimary]} onPress={handleCreateFolder}>
                <Text style={[styles.modalBtnText, styles.modalBtnTextPrimary]}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

/* ==================== 样式 ==================== */
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Theme.bgPage },

  /* 自定义导航栏（与打卡/申请一致） */
  safeTop: { backgroundColor: Theme.bgWhite },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#eee',
  },
  headerBack: { width: 36, justifyContent: 'center' },
  headerBackIcon: { fontSize: 30, color: '#333', marginTop: -2 },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '600', color: '#333' },
  headerRight: { width: 36, alignItems: 'flex-end', justifyContent: 'center' },
  headerRightIcon: { fontSize: 18, color: '#333' },

  /* 顶部 Tab */
  topTabs: {
    flexDirection: 'row',
    backgroundColor: Theme.bgWhite,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  topTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: rpx(22),
    position: 'relative',
  },
  topTabActive: {},
  topTabText: { fontSize: rpx(28), color: Theme.textSecondary },
  topTabTextActive: { color: Theme.primaryBlue, fontWeight: '600' },
  topTabIndicator: {
    position: 'absolute',
    bottom: 0,
    width: rpx(48),
    height: rpx(4),
    borderRadius: rpx(2),
    backgroundColor: Theme.primaryBlue,
  },

  /* 空间切换 */
  spaceTabs: {
    flexDirection: 'row',
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(20),
    gap: rpx(24),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  spaceTab: { paddingVertical: rpx(8), paddingHorizontal: rpx(16) },
  spaceTabActive: { backgroundColor: Theme.bgPage, borderRadius: rpx(8) },
  spaceTabText: { fontSize: rpx(26), color: Theme.textSecondary },
  spaceTabTextActive: { color: Theme.primaryBlue, fontWeight: '600' },

  /* 面包屑 */
  breadcrumb: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingHorizontal: rpx(32),
    paddingVertical: rpx(16),
    borderBottomWidth: 1,
    borderBottomColor: Theme.border,
    backgroundColor: Theme.bgWhite,
  },
  breadcrumbItem: { fontSize: rpx(24), color: Theme.primaryBlue },
  breadcrumbSep: { fontSize: rpx(24), color: Theme.textSecondary },

  /* 通用列表 */
  list: { flex: 1, backgroundColor: Theme.bgWhite },
  listEmpty: { flex: 1 },
  loadingWrap: { paddingVertical: rpx(80), alignItems: 'center' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: rpx(120) },
  emptyIcon: { fontSize: rpx(100), marginBottom: rpx(24), opacity: 0.5 },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },

  /* 文件行 */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(24),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  rowIcon: { fontSize: rpx(40), marginRight: rpx(16) },
  rowName: { flex: 1, fontSize: rpx(28), color: Theme.textPrimary },
  rowMeta: { fontSize: rpx(22), color: Theme.textSecondary },

  /* 分享行 */
  shareRow: {
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  shareHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: rpx(8) },
  shareIcon: { fontSize: rpx(36), marginRight: rpx(12) },
  shareName: { flex: 1, fontSize: rpx(28), color: Theme.textPrimary, fontWeight: '500' },
  shareBadge: { paddingHorizontal: rpx(12), paddingVertical: rpx(4), borderRadius: rpx(6) },
  shareBadgeText: { fontSize: rpx(20), color: '#fff' },
  shareMeta: { paddingLeft: rpx(48) },
  shareMetaText: { fontSize: rpx(22), color: Theme.textSecondary, lineHeight: rpx(36) },
  shareHint: { fontSize: rpx(20), color: Theme.textPlaceholder, marginTop: rpx(6), paddingLeft: rpx(48) },

  /* 回收站行 */
  recycleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: rpx(20),
    paddingHorizontal: rpx(32),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Theme.border,
  },
  recycleInfo: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  recycleTexts: { flex: 1 },
  recycleMeta: { fontSize: rpx(22), color: Theme.textSecondary, marginTop: rpx(4) },
  recycleActions: { flexDirection: 'row', gap: rpx(20) },
  recycleBtn: { paddingVertical: rpx(10), paddingHorizontal: rpx(16) },
  recycleBtnRestore: { fontSize: rpx(26), color: Theme.primaryBlue },
  recycleBtnDelete: { fontSize: rpx(26), color: '#ff4d4f' },

  /* 新建文件夹弹窗 */
  modalMask: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: rpx(48),
    zIndex: 1000,
  },
  modal: { backgroundColor: Theme.bgWhite, borderRadius: rpx(16), padding: rpx(32) },
  modalTitle: { fontSize: rpx(32), fontWeight: '600', color: Theme.textPrimary, marginBottom: rpx(24) },
  modalLabel: { fontSize: rpx(26), color: Theme.textSecondary, marginBottom: rpx(8) },
  modalInput: {
    height: rpx(80),
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(8),
    paddingHorizontal: rpx(24),
    fontSize: rpx(28),
    color: Theme.textPrimary,
    marginBottom: rpx(20),
  },
  visibleScopeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rpx(12), marginBottom: rpx(16) },
  visibleScopeBtn: { paddingVertical: rpx(12), paddingHorizontal: rpx(20), borderRadius: rpx(8), backgroundColor: Theme.bgPage },
  visibleScopeBtnActive: { backgroundColor: Theme.primary, opacity: 0.9 },
  visibleScopeText: { fontSize: rpx(24), color: Theme.textSecondary },
  visibleScopeTextActive: { color: '#fff' },
  modalHint: { fontSize: rpx(22), color: Theme.textPlaceholder, marginBottom: rpx(16) },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: rpx(24), marginTop: rpx(16) },
  modalBtn: { paddingVertical: rpx(16), paddingHorizontal: rpx(32) },
  modalBtnPrimary: { backgroundColor: Theme.primary, borderRadius: rpx(8) },
  modalBtnText: { fontSize: rpx(28), color: Theme.textSecondary },
  modalBtnTextPrimary: { color: '#fff' },

  /* 上传弹窗 */
  uploadOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  uploadSheet: {
    backgroundColor: Theme.bgWhite,
    borderTopLeftRadius: rpx(20),
    borderTopRightRadius: rpx(20),
    paddingTop: rpx(12),
    paddingBottom: rpx(32),
    paddingHorizontal: rpx(40),
    minHeight: UPLOAD_SHEET_HEIGHT,
  },
  uploadHandle: {
    width: rpx(80), height: rpx(6), borderRadius: 3,
    backgroundColor: Theme.textPlaceholder, alignSelf: 'center', marginBottom: rpx(28),
  },
  uploadActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  uploadActionItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  uploadActionIcon: {
    width: rpx(100), height: rpx(100), borderRadius: rpx(16),
    alignItems: 'center', justifyContent: 'center', marginBottom: rpx(16),
  },
  uploadActionIconFolder: { backgroundColor: '#e6f4ff' },
  uploadActionIconPhoto: { backgroundColor: '#e6fffb' },
  uploadActionIconFile: { backgroundColor: '#e6f4ff' },
  uploadActionIconText: { fontSize: rpx(48) },
  uploadActionPlus: {
    position: 'absolute', right: rpx(8), bottom: rpx(8),
    fontSize: rpx(28), color: Theme.primaryBlue, fontWeight: 'bold',
  },
  uploadActionLabel: { fontSize: rpx(26), color: Theme.textPrimary },
});
