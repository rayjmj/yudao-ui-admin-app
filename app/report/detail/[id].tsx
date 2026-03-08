/**
 * 汇报详情 — 内容展示 + 接收人已读状态 + 评论区
 */
import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ReportStackHeader } from '@/components/ReportStackHeader';
import SafeTextInput from '@/src/platform/SafeTextInput';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { Theme, ReportTheme, rpx } from '@/constants/theme';
import { getReport, ReportVO } from '@/src/services/report/report';
import { getTemplate, ReportTemplateVO, TemplateField } from '@/src/services/report/template';
import { getCommentList, createComment, ReportCommentVO } from '@/src/services/report/comment';

export default function ReportDetailScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useAppLocalSearchParams<{ id: string }>();
  const router = useAppRouter();
  useEffect(() => {
    navigation.setOptions({ header: () => <ReportStackHeader title={t('report.detailTitle')} /> });
  }, [navigation, t, i18n.language]);
  const [report, setReport] = useState<ReportVO | null>(null);
  const [template, setTemplate] = useState<ReportTemplateVO | null>(null);
  const [comments, setComments] = useState<ReportCommentVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const lang = i18n.language?.startsWith('zh') ? 'zh' : i18n.language?.startsWith('ja') ? 'ja' : i18n.language?.startsWith('en') ? 'en' : undefined;

  useEffect(() => {
    if (!id) return;
    loadDetail();
  }, [id, lang]);

  const loadDetail = async () => {
    try {
      const data = await getReport(Number(id));
      setReport(data);
      // 加载模板（获取 fields 定义；传 lang 与审批一致，后端按语言返回 label）
      if (data?.templateId) {
        const tmpl = await getTemplate(data.templateId, lang ? { lang } : undefined);
        setTemplate(tmpl);
      }
      // 加载评论
      const commentList = await getCommentList(Number(id));
      setComments(commentList || []);
    } catch (e: any) {
      Alert.alert(t('report.loadFailed'), e?.message || t('report.getDetailFailed'));
    } finally {
      setLoading(false);
    }
  };

  /** 发表评论 */
  const handleSendComment = async () => {
    const text = commentText.trim();
    if (!text) return;
    setSubmittingComment(true);
    try {
      await createComment({ reportId: Number(id), content: text });
      setCommentText('');
      // 刷新评论
      const commentList = await getCommentList(Number(id));
      setComments(commentList || []);
    } catch (e: any) {
      Alert.alert(t('report.commentFailed'), e?.message || t('common.retryLater'));
    } finally {
      setSubmittingComment(false);
    }
  };

  /** 渲染汇报字段内容 */
  const renderFieldContent = (field: TemplateField) => {
    const value = report?.content?.[field.key];
    if (value === undefined || value === null || value === '') return null;

    return (
      <View key={field.key} style={styles.fieldItem}>
        <Text style={styles.fieldLabel}>{field.label}</Text>
        {field.type === 'images' ? (
          <Text style={styles.fieldValue}>
            {Array.isArray(value) ? t('report.imagesCount', { count: value.length }) : '-'}
          </Text>
        ) : field.type === 'number' ? (
          <Text style={styles.fieldValue}>
            {value}
            {field.unit ? ` ${field.unit}` : ''}
          </Text>
        ) : (
          <Text style={styles.fieldValue}>{String(value)}</Text>
        )}
      </View>
    );
  };

  /** 渲染评论 */
  const renderComment = (comment: ReportCommentVO, depth = 0) => (
    <View key={comment.id} style={[styles.commentItem, { marginLeft: depth * rpx(32) }]}>
      <View style={styles.commentHeader}>
        <View style={styles.commentAvatar}>
          <Text style={styles.commentAvatarText}>
            {(comment.userNickname || '?').charAt(0)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.commentUser}>{comment.userNickname || t('common.anonymous')}</Text>
          <Text style={styles.commentTime}>{comment.createTime}</Text>
        </View>
      </View>
      <Text style={styles.commentContent}>{comment.content}</Text>
      {comment.children?.map((child) => renderComment(child, depth + 1))}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={ReportTheme.primary} />
      </View>
    );
  }

  if (!report) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>{t('report.reportNotFound')}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {/* 头部信息 */}
        <View style={styles.header}>
          <View style={styles.headerAvatar}>
            <Text style={styles.headerAvatarText}>
              {(report.userNickname || '?').charAt(0)}
            </Text>
          </View>
          <View style={styles.headerMeta}>
            <Text style={styles.headerName}>{report.userNickname || t('report.unknown')}</Text>
            <Text style={styles.headerSub}>
              {report.deptName ? `${report.deptName} · ` : ''}
              {report.reportDate}
            </Text>
          </View>
          <Text style={[styles.statusTag, report.status === 0 ? styles.draftTag : styles.submittedTag]}>
            {report.status === 0 ? t('report.draft') : t('report.submittedStatus')}
          </Text>
        </View>

        {/* 汇报标题 */}
        <Text style={styles.title}>{report.title}</Text>

        {/* 汇报内容 */}
        <View style={styles.contentCard}>
          {template?.fields.map((field) => renderFieldContent(field))}
          {!template && (
            <Text style={styles.fieldValue}>{JSON.stringify(report.content)}</Text>
          )}
        </View>

        {/* 接收人 */}
        {report.receivers && report.receivers.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {t('report.receiversRead', { read: report.readCount || 0, total: report.receivers.length })}
            </Text>
            <View style={styles.receiverList}>
              {report.receivers.map((r) => (
                <View key={r.userId} style={styles.receiverItem}>
                  <View
                    style={[
                      styles.receiverAvatar,
                      r.readStatus === 1 && styles.receiverAvatarRead,
                    ]}
                  >
                    <Text style={styles.receiverAvatarText}>
                      {(r.userNickname || '?').charAt(0)}
                    </Text>
                  </View>
                  <Text style={styles.receiverName} numberOfLines={1}>
                    {r.userNickname || t('report.unknown')}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 评论区 */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('report.commentsCount', { count: comments.length })}</Text>
          {comments.length === 0 ? (
            <Text style={styles.noComment}>{t('report.noComment')}</Text>
          ) : (
            comments.map((c) => renderComment(c))
          )}
        </View>
      </ScrollView>

      {/* 评论输入框 */}
      <View style={[styles.commentInputBar, { paddingBottom: Math.max(insets.bottom, rpx(16)) }]}>
        <SafeTextInput
          style={styles.commentInput}
          placeholder={t('report.writeComment')}
          placeholderTextColor={Theme.textPlaceholder}
          value={commentText}
          onChangeText={setCommentText}
        />
        <Pressable
          style={[styles.sendBtn, !commentText.trim() && styles.sendBtnDisabled]}
          onPress={handleSendComment}
          disabled={!commentText.trim() || submittingComment}
        >
          {submittingComment ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.sendBtnText}>{t('report.send')}</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ReportTheme.bgPage },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: rpx(28), color: Theme.textSecondary },
  body: { flex: 1 },
  bodyContent: { paddingBottom: rpx(20), paddingHorizontal: rpx(20) },

  // 头部
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    padding: rpx(28),
  },
  headerAvatar: {
    width: rpx(80),
    height: rpx(80),
    borderRadius: rpx(40),
    backgroundColor: ReportTheme.avatarBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(20),
  },
  headerAvatarText: { fontSize: rpx(32), color: ReportTheme.avatarText, fontWeight: '600' },
  headerMeta: { flex: 1 },
  headerName: { fontSize: rpx(30), color: Theme.textPrimary, fontWeight: '600' },
  headerSub: { fontSize: rpx(24), color: Theme.textSecondary, marginTop: rpx(6) },
  statusTag: {
    fontSize: rpx(22),
    paddingHorizontal: rpx(12),
    paddingVertical: rpx(4),
    borderRadius: rpx(6),
    overflow: 'hidden',
  },
  draftTag: { backgroundColor: ReportTheme.draft.bg, color: ReportTheme.draft.text },
  submittedTag: { backgroundColor: ReportTheme.submitted.bg, color: ReportTheme.submitted.text },

  // 标题
  title: {
    fontSize: rpx(34),
    color: Theme.textPrimary,
    fontWeight: '600',
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: rpx(28),
    paddingBottom: rpx(20),
  },

  // 内容
  contentCard: {
    backgroundColor: Theme.bgWhite,
    paddingHorizontal: rpx(28),
    paddingBottom: rpx(28),
    borderRadius: rpx(12),
    shadowColor: ReportTheme.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  fieldItem: { marginBottom: rpx(24) },
  fieldLabel: {
    fontSize: rpx(26),
    color: Theme.textSecondary,
    marginBottom: rpx(8),
  },
  fieldValue: { fontSize: rpx(28), color: Theme.textPrimary, lineHeight: rpx(42) },

  // 段落
  section: {
    backgroundColor: Theme.bgWhite,
    marginTop: rpx(16),
    borderRadius: rpx(12),
    padding: rpx(28),
    shadowColor: ReportTheme.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: rpx(28),
    color: Theme.textPrimary,
    fontWeight: '600',
    marginBottom: rpx(20),
  },

  // 接收人
  receiverList: { flexDirection: 'row', flexWrap: 'wrap' },
  receiverItem: { alignItems: 'center', marginRight: rpx(24), marginBottom: rpx(16), width: rpx(96) },
  receiverAvatar: {
    width: rpx(64),
    height: rpx(64),
    borderRadius: rpx(32),
    backgroundColor: '#f0f0f0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: rpx(8),
  },
  receiverAvatarRead: { backgroundColor: ReportTheme.avatarBg },
  receiverAvatarText: { fontSize: rpx(24), color: Theme.textSecondary },
  receiverName: { fontSize: rpx(22), color: Theme.textSecondary, textAlign: 'center' },

  // 评论
  noComment: { fontSize: rpx(26), color: Theme.textSecondary, textAlign: 'center', paddingVertical: rpx(32) },
  commentItem: { marginBottom: rpx(24) },
  commentHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: rpx(8) },
  commentAvatar: {
    width: rpx(52),
    height: rpx(52),
    borderRadius: rpx(26),
    backgroundColor: ReportTheme.avatarBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rpx(12),
  },
  commentAvatarText: { fontSize: rpx(22), color: ReportTheme.avatarText },
  commentUser: { fontSize: rpx(26), color: Theme.textPrimary, fontWeight: '500' },
  commentTime: { fontSize: rpx(22), color: Theme.textSecondary },
  commentContent: { fontSize: rpx(28), color: Theme.textPrimary, lineHeight: rpx(40), marginLeft: rpx(64) },

  // 评论输入
  commentInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Theme.bgWhite,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Theme.border,
    paddingHorizontal: rpx(20),
    paddingVertical: rpx(16),
    paddingBottom: rpx(40),
  },
  commentInput: {
    flex: 1,
    backgroundColor: ReportTheme.bgPage,
    borderWidth: 1,
    borderColor: Theme.border,
    borderRadius: rpx(32),
    paddingHorizontal: rpx(24),
    paddingVertical: rpx(14),
    fontSize: rpx(28),
    color: Theme.textPrimary,
  },
  sendBtn: {
    backgroundColor: ReportTheme.primary,
    borderRadius: rpx(32),
    paddingHorizontal: rpx(28),
    paddingVertical: rpx(14),
    marginLeft: rpx(12),
  },
  sendBtnDisabled: { backgroundColor: '#bae0ff' },
  sendBtnText: { fontSize: rpx(28), color: '#fff', fontWeight: '600' },
});
