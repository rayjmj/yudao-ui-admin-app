/**
 * 消息列表筛选状态
 */
import { useMemo, useState } from 'react';
import { FILTER_OPTION_KEYS } from '@/src/features/message/messageConstants';

export function useMessageFilter(t: (key: string) => string) {
  const [filterKey, setFilterKey] = useState('all');
  const [dropdownVisible, setDropdownVisible] = useState(false);

  const filterOptions = useMemo(
    () => FILTER_OPTION_KEYS.map(({ i18nKey, ...rest }) => ({ ...rest, label: t(`message.${i18nKey}`) })),
    [t]
  );

  const currentLabel =
    filterOptions.find((o) => o.key === filterKey)?.label ?? t('message.filterAll');

  return {
    filterKey,
    setFilterKey,
    dropdownVisible,
    setDropdownVisible,
    filterOptions,
    currentLabel,
  };
}
