import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useAppRouter } from '@/src/platform/useAppRouter';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { TAB_ACTIVE_COLOR } from '@/src/features/meeting/onlineSummaryConstants';
import { onlineSummaryStyles as s } from '@/src/features/meeting/onlineSummaryStyles';

interface OnlineSummaryHeaderProps {
  generating: boolean;
  canGenerate: boolean;
  onGenerate: () => void;
}

export function OnlineSummaryHeader({
  generating,
  canGenerate,
  onGenerate,
}: OnlineSummaryHeaderProps) {
  const { t } = useTranslation();
  const router = useAppRouter();

  return (
    <View style={s.headerInner}>
      <TouchableOpacity
        onPress={() => router.back()}
        activeOpacity={0.5}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        style={s.backBtn}
      >
        <Text style={s.backArrow}>{'‹'}</Text>
      </TouchableOpacity>
      <View style={s.headerTitleWrap} pointerEvents="none">
        <Text style={s.headerTitle}>{t('im.meetingSummary')}</Text>
      </View>
      <TouchableOpacity
        onPress={onGenerate}
        disabled={generating || !canGenerate}
        activeOpacity={0.5}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        style={s.rightBtn}
      >
        {generating ? (
          <ActivityIndicator size="small" color={TAB_ACTIVE_COLOR} />
        ) : (
          <IconIon
            name="sparkles-outline"
            size={22}
            color={!canGenerate ? '#ccc' : TAB_ACTIVE_COLOR}
          />
        )}
      </TouchableOpacity>
    </View>
  );
}
