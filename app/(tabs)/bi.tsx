import React, { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useBiTab } from '@/src/hooks/bi';
import { BiTriggerBar, BiContentArea, BiReportSheet } from '@/src/components/bi';
import { biStyles } from '@/src/features/bi/biStyles';

export default function BiTabScreen() {
  const navigation = useNavigation<any>();
  const { t, i18n } = useTranslation();
  const { height: winHeight } = useWindowDimensions();
  const sheetHeight = Math.round(winHeight * 0.65);

  const bi = useBiTab(t);

  useEffect(() => {
    navigation.setOptions({ title: t('tabs.bi'), tabBarLabel: t('tabs.bi') });
  }, [navigation, t, i18n.language]);

  return (
    <View style={biStyles.container}>
      <BiTriggerBar
        triggerLabel={bi.triggerLabel}
        hasSelection={!!bi.selected}
        onPress={() => bi.setSheetVisible(true)}
      />
      <BiContentArea
        initialListLoading={bi.initialListLoading}
        webViewLoading={bi.webViewLoading}
        webViewSource={bi.webViewSource}
        webViewError={bi.webViewError}
        showListError={!!bi.showListError}
        entryListError={bi.entryListError}
        showPlaceholder={!!bi.showPlaceholder}
        overlayBlocksTouches={bi.overlayBlocksTouches}
        overlayOpacity={bi.overlayOpacity}
        webViewKey={bi.webViewKey}
        selected={bi.selected}
        onRetryEmbed={() => bi.selected && bi.loadEmbed(bi.selected)}
        onRetryList={bi.loadEntryList}
        onShouldStartLoadWithRequest={bi.onShouldStartLoadWithRequest}
        onMessage={bi.handleWebViewMessage}
        onLoadEnd={bi.onWebViewLoadEnd}
        t={t}
      />
      <BiReportSheet
        visible={bi.sheetVisible}
        onRequestClose={() => bi.setSheetVisible(false)}
        sheetHeight={sheetHeight}
        searchQuery={bi.searchQuery}
        onSearchChange={bi.setSearchQuery}
        entryListLoading={bi.entryListLoading}
        entryListError={bi.entryListError}
        entryListLength={bi.entryList.length}
        filteredList={bi.filteredList}
        selected={bi.selected}
        onSelectEntry={bi.onSelectEntry}
        onRetryList={bi.loadEntryList}
        t={t}
      />
    </View>
  );
}
