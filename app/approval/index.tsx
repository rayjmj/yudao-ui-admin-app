import { useTranslation } from 'react-i18next';
import { Theme, ApprovalTheme } from '@/constants/theme';
import { IconFA } from '@/src/platform/IconFA';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useAppLocalSearchParams } from '@/src/platform/useLocalSearchParams';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable, Text, View } from 'react-native';
import { BOTTOM_TABS_KEYS, type BottomTab } from '@/src/features/approval/approvalConstants';
import { useApprovalPendingCount } from '@/src/hooks/approval/useApprovalPendingCount';
import { StartApplyTab } from '@/src/components/approval/StartApplyTab';
import { MyApprovalTab } from '@/src/components/approval/MyApprovalTab';
import { SubmittedTab } from '@/src/components/approval/SubmittedTab';
import { approvalScreenStyles } from '@/src/features/approval/approvalStyles';
import { useEffect, useState } from 'react';

export default function ApprovalScreen() {
  const { t } = useTranslation();
  const router = useAppRouter();
  const insets = useSafeAreaInsets();
  const params = useAppLocalSearchParams<{ tab?: string }>();
  const initialTab: BottomTab =
    params.tab === 'submitted'
      ? 'submitted'
      : params.tab === 'myApproval'
        ? 'myApproval'
        : 'start';
  const [activeTab, setActiveTab] = useState<BottomTab>(initialTab);
  const [pendingCount, setPendingCount] = useApprovalPendingCount();

  useEffect(() => {
    if (params.tab === 'submitted' || params.tab === 'myApproval') {
      setActiveTab(params.tab as BottomTab);
    }
  }, [params.tab]);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'start':
        return <StartApplyTab />;
      case 'myApproval':
        return <MyApprovalTab onPendingCountChange={setPendingCount} />;
      case 'submitted':
        return <SubmittedTab />;
    }
  };

  return (
    <View style={approvalScreenStyles.page}>
      <View style={[approvalScreenStyles.navWrapper, { paddingTop: insets.top }]}>
        <View style={approvalScreenStyles.navBar}>
          <Pressable onPress={() => router.back()} style={approvalScreenStyles.navLeft}>
            <Text style={approvalScreenStyles.navBackIcon}>{'‹'}</Text>
          </Pressable>
          <Text style={approvalScreenStyles.navTitle}>{t('approval.tabs.' + activeTab)}</Text>
          <View style={approvalScreenStyles.navRight} />
        </View>
      </View>

      <View style={approvalScreenStyles.content}>{renderTabContent()}</View>

      <View style={[approvalScreenStyles.bottomBar, { paddingBottom: Math.min(Math.max(insets.bottom, 8), 34) }]}>
        {BOTTOM_TABS_KEYS.map(({ key, labelKey, icon }) => {
          const isActive = activeTab === key;
          const showBadge = key === 'myApproval' && pendingCount > 0;
          return (
            <Pressable
              key={key}
              style={approvalScreenStyles.bottomTab}
              onPress={() => setActiveTab(key)}
            >
              <View style={approvalScreenStyles.bottomTabIconWrap}>
                <IconFA
                  name={icon}
                  size={22}
                  color={isActive ? ApprovalTheme.primary : Theme.textSecondary}
                  style={approvalScreenStyles.bottomTabIcon}
                />
                {showBadge && (
                  <View style={approvalScreenStyles.bottomTabBadge}>
                    <Text style={approvalScreenStyles.navBadgeText}>
                      {pendingCount > 99 ? '99+' : pendingCount}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  approvalScreenStyles.bottomTabLabel,
                  isActive && approvalScreenStyles.bottomTabLabelActive,
                ]}
              >
                {t(labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
