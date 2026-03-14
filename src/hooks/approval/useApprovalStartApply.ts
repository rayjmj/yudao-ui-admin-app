import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getCategorySimpleList,
  type CategorySimple,
} from '@/src/services/bpm/category';
import {
  getProcessDefinitionList,
  getSimpleProcessDefinitionList,
  type ProcessDefinitionItem,
} from '@/src/services/bpm/definition';

export type GroupedDefinition = {
  category: CategorySimple;
  items: ProcessDefinitionItem[];
};

export function useApprovalStartApply() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('zh')
    ? 'zh'
    : i18n.language?.startsWith('ja')
      ? 'ja'
      : i18n.language?.startsWith('en')
        ? 'en'
        : undefined;

  const [categories, setCategories] = useState<CategorySimple[]>([]);
  const [definitions, setDefinitions] = useState<ProcessDefinitionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const [cats, defs] = await Promise.all([
        getCategorySimpleList(lang ? { lang } : undefined),
        getProcessDefinitionList({ suspensionState: 1, ...(lang ? { lang } : {}) }),
      ]);
      setCategories(cats ?? []);
      let list: ProcessDefinitionItem[] = defs ?? [];
      if (list.length === 0) {
        const simple = await getSimpleProcessDefinitionList();
        list = (simple ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          key: s.key,
          category: '',
        }));
      }
      setDefinitions(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('approval.create.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t, lang]);

  useEffect(() => {
    load();
  }, [load]);

  const grouped = useMemo((): GroupedDefinition[] => {
    const map: Record<string, ProcessDefinitionItem[]> = {};
    for (const def of definitions) {
      const cat = def.category || '__uncategorized__';
      if (!map[cat]) map[cat] = [];
      map[cat].push(def);
    }
    const result: GroupedDefinition[] = [];
    for (const cat of categories) {
      if (map[cat.code]) {
        result.push({ category: cat, items: map[cat.code] });
      }
    }
    const shownCodes = new Set(result.map((r) => r.category.code));
    for (const code of Object.keys(map)) {
      if (code === '__uncategorized__') continue;
      if (shownCodes.has(code)) continue;
      const items = map[code];
      const firstName =
        (items[0] as ProcessDefinitionItem & { categoryName?: string })?.categoryName || code;
      result.push({
        category: { id: 0, name: firstName, code, sort: 9999 },
        items,
      });
    }
    if (map['__uncategorized__']) {
      result.push({
        category: {
          id: 0,
          name: t('approval.filter.other'),
          code: '__uncategorized__',
          sort: 9999,
        },
        items: map['__uncategorized__'],
      });
    }
    return result;
  }, [categories, definitions, t]);

  return { categories, definitions, grouped, loading, error, load };
}
