import React from 'react';
import { View, Text } from 'react-native';
import { rpx } from '@/constants/theme';
import { reportDetailStyles } from '@/src/features/report/detailStyles';
import type { ReportCommentVO } from '@/src/services/report/comment';

interface ReportDetailCommentsProps {
  comments: ReportCommentVO[];
  t: (key: string, opts?: Record<string, string | number>) => string;
}

function CommentItem({
  comment,
  depth,
  t,
}: {
  comment: ReportCommentVO;
  depth: number;
  t: (key: string, opts?: Record<string, string | number>) => string;
}) {
  return (
    <View key={comment.id} style={[reportDetailStyles.commentItem, { marginLeft: depth * rpx(32) }]}>
      <View style={reportDetailStyles.commentHeader}>
        <View style={reportDetailStyles.commentAvatar}>
          <Text style={reportDetailStyles.commentAvatarText}>
            {(comment.userNickname || '?').charAt(0)}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={reportDetailStyles.commentUser}>
            {comment.userNickname || t('common.anonymous')}
          </Text>
          <Text style={reportDetailStyles.commentTime}>{comment.createTime}</Text>
        </View>
      </View>
      <Text style={reportDetailStyles.commentContent}>{comment.content}</Text>
      {comment.children?.map((child) => (
        <CommentItem key={child.id} comment={child} depth={depth + 1} t={t} />
      ))}
    </View>
  );
}

export function ReportDetailComments({ comments, t }: ReportDetailCommentsProps) {
  return (
    <View style={reportDetailStyles.section}>
      <Text style={reportDetailStyles.sectionTitle}>
        {t('report.commentsCount', { count: comments.length })}
      </Text>
      {comments.length === 0 ? (
        <Text style={reportDetailStyles.noComment}>{t('report.noComment')}</Text>
      ) : (
        comments.map((c) => <CommentItem key={c.id} comment={c} depth={0} t={t} />)
      )}
    </View>
  );
}
