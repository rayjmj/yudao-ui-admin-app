import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getReport, type ReportVO } from '@/src/services/report/report';
import { getTemplate, type ReportTemplateVO } from '@/src/services/report/template';
import { getCommentList, createComment, type ReportCommentVO } from '@/src/services/report/comment';

interface UseReportDetailOptions {
  onLoadError?: (message: string) => void;
  onCommentError?: (message: string) => void;
}

export function useReportDetail(
  reportId: string | undefined,
  options?: UseReportDetailOptions
) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('zh')
    ? 'zh'
    : i18n.language?.startsWith('ja')
      ? 'ja'
      : i18n.language?.startsWith('en')
        ? 'en'
        : undefined;

  const [report, setReport] = useState<ReportVO | null>(null);
  const [template, setTemplate] = useState<ReportTemplateVO | null>(null);
  const [comments, setComments] = useState<ReportCommentVO[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const onLoadErrorRef = useRef(options?.onLoadError);
  const onCommentErrorRef = useRef(options?.onCommentError);
  onLoadErrorRef.current = options?.onLoadError;
  onCommentErrorRef.current = options?.onCommentError;

  const loadDetail = useCallback(async () => {
    if (!reportId) return;
    try {
      const data = await getReport(Number(reportId));
      setReport(data);
      if (data?.templateId) {
        const tmpl = await getTemplate(data.templateId, lang ? { lang } : undefined);
        setTemplate(tmpl);
      }
      const commentList = await getCommentList(Number(reportId));
      setComments(commentList || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : t('report.getDetailFailed');
      onLoadErrorRef.current?.(msg);
    } finally {
      setLoading(false);
    }
  }, [reportId, lang, t]);

  useEffect(() => {
    if (!reportId) return;
    loadDetail();
  }, [reportId, loadDetail]);

  const handleSendComment = useCallback(async () => {
    const text = commentText.trim();
    if (!text || !reportId) return;
    setSubmittingComment(true);
    try {
      await createComment({ reportId: Number(reportId), content: text });
      setCommentText('');
      const commentList = await getCommentList(Number(reportId));
      setComments(commentList || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : t('common.retryLater');
      onCommentErrorRef.current?.(msg);
    } finally {
      setSubmittingComment(false);
    }
  }, [commentText, reportId, t]);

  return {
    report,
    template,
    comments,
    loading,
    commentText,
    setCommentText,
    submittingComment,
    loadDetail,
    handleSendComment,
    t,
  };
}
