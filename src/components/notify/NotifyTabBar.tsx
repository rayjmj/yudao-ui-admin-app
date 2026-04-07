import React from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { TABS } from '@/src/features/notify/notifyConstants';
import { notifyStyles } from '@/src/features/notify/notifyStyles';

type Counts = {
  all: number;
  approval: number;
  attendance: number;
  report: number;
  meeting: number;
  other: number;
};

type NotifyTabBarProps = {
  activeTab: number;
  counts: Counts;
  onTabChange: (index: number) => void;
};

export function NotifyTabBar({ activeTab, counts, onTabChange }: NotifyTabBarProps) {
  const { t } = useTranslation();
  return (
    <View style={notifyStyles.tabBar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={notifyStyles.tabScrollContent}
      >
        {TABS.map((tab, index) => {
          const count = tab.key === 'all' ? counts.all : counts[tab.key as keyof Counts];
          const isActive = activeTab === index;
          const hasUnread = count > 0;
          return (
            <React.Fragment key={tab.key}>
              <Pressable
                style={[notifyStyles.tab, isActive && notifyStyles.tabActive]}
                onPress={() => onTabChange(index)}
              >
                <Text style={[notifyStyles.tabText, isActive && notifyStyles.tabTextActive]}>
                  {t(tab.i18nKey as any)}
                </Text>
                {hasUnread ? (
                  <View style={[notifyStyles.tabCountBadge, notifyStyles.tabCountBadgeUnread]}>
                    <Text style={[notifyStyles.tabCountBadgeText, notifyStyles.tabCountBadgeTextUnread]}>
                      {count > 99 ? '99+' : count}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
              {index < TABS.length - 1 && <View style={notifyStyles.tabSeparator} />}
            </React.Fragment>
          );
        })}
      </ScrollView>
    </View>
  );
}
