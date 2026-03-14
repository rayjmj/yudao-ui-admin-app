import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { IconIon } from '@/src/platform/IconIon';
import { TAB_ACTIVE_COLOR } from '@/src/features/meeting/onlineSummaryConstants';
import { onlineSummaryStyles as s } from '@/src/features/meeting/onlineSummaryStyles';

interface OnlineSummaryHeaderProps {
  generating: boolean;
  hasTranscriptions: boolean;
  onGenerate: () => void;
}

export function OnlineSummaryHeader({
  generating,
  hasTranscriptions,
  onGenerate,
}: OnlineSummaryHeaderProps) {
  const { t } = useTranslation();
  const router = useRouter();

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
      <Text style={s.headerTitle}>{t('im.meetingSummary')}</Text>
      <TouchableOpacity
        onPress={onGenerate}
        disabled={generating || !hasTranscriptions}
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
            color={!hasTranscriptions ? '#ccc' : TAB_ACTIVE_COLOR}
          />
        )}
      </TouchableOpacity>
    </View>
  );
}
