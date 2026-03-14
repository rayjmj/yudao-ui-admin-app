/**
 * 选择汇报对象（与通讯录同款：顶部搜索 + 部门-员工平铺 + 多选）
 */
import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { ReportStackHeader } from '@/components/ReportStackHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReportTheme } from '@/constants/theme';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { buildDeptSections } from '@/src/features/userSelect';
import { useReportReceivers } from '@/src/contexts/ReportReceiverContext';
import { useSelectReceiversData } from '@/src/hooks/report/useSelectReceiversData';
import { SelectReceiversSearchBar } from '@/src/components/report/SelectReceiversSearchBar';
import { SelectReceiversSection } from '@/src/components/report/SelectReceiversSection';
import { SelectReceiversFooter } from '@/src/components/report/SelectReceiversFooter';
import { selectReceiversStyles } from '@/src/features/report/selectReceiversStyles';

export default function SelectReceiversScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useAppRouter();
  const { receiverList, setReceiverList } = useReportReceivers();
  const { depts, allUsers, postMap, loading } = useSelectReceiversData();

  React.useEffect(() => {
    navigation.setOptions({ header: () => <ReportStackHeader title={t('report.selectReceivers')} /> });
  }, [navigation, t, i18n.language]);

  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(
    () => new Set(receiverList.map((r) => r.id))
  );

  const sections = useMemo(
    () => buildDeptSections(depts, allUsers, searchKeyword, t),
    [depts, allUsers, searchKeyword, t]
  );

  const toggle = (user: { id: number }) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(user.id)) next.delete(user.id);
      else next.add(user.id);
      return next;
    });
  };

  const onConfirm = () => {
    const list = allUsers
      .filter((u) => selectedIds.has(u.id))
      .map((u) => ({ id: u.id, name: u.nickname || u.username || t('report.unknown') }));
    setReceiverList(list);
    router.back();
  };

  const s = selectReceiversStyles;

  if (loading) {
    return (
      <View style={s.page}>
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={ReportTheme.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={s.page}>
      <SelectReceiversSearchBar value={searchKeyword} onChangeText={setSearchKeyword} />
      <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent}>
        {sections.length === 0 ? (
          <View style={s.emptyWrap}>
            <Text style={s.emptyText}>
              {searchKeyword.trim() ? t('common.noMatch') : t('common.noMembers')}
            </Text>
          </View>
        ) : (
          sections.map((section) => (
            <SelectReceiversSection
              key={section.deptId}
              section={section}
              selectedIds={selectedIds}
              postMap={postMap}
              employeeLabel={t('common.employee')}
              onToggle={toggle}
            />
          ))
        )}
      </ScrollView>
      <SelectReceiversFooter
        selectedCount={selectedIds.size}
        onConfirm={onConfirm}
        bottomInset={insets.bottom}
      />
    </View>
  );
}
