/**
 * Akalin UI - Seçim Listeleri İçin Temel Soyut İskelet Bileşeni (BaseSelectionList)
 * 
 * BasePage temel sınıfından türetilmiştir. Sistem genelindeki tüm seçim listeleri
 * için içerik alanında DataTable bileşenini barındıran soyut (abstract/generic) temel şablondur.
 * 
 * Tasarım ve Davranış Standartları:
 * 1. Başlık (Header): Başlık alanında yalnızca ActionMenu yer alır (Geri, Kaydet vb. butonlar bulunmaz).
 * 2. Alt Bilgi (Footer): Sayfanın en altında "İptal" ve "Tamam" aksiyon butonları yer alır.
 * 3. Satır Seçimi: Satırlarda ad-hoc buton/checkbox bulunmaz; satırın tamamı seçilir.
 *    Çoklu seçim modunda klavyeden CTRL / CONTROL (macOS için CMD) tuşuna basılarak birden fazla kayıt seçilebilir.
 *    Çift tıklama hızlı onay ve seçim tamamlama işlevi görür.
 */

import React, { useState, useEffect, useCallback, useMemo, useRef, useId } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import BasePage, { BasePageProps } from './BasePage';
import { useHeaderApi } from '../../context/HeaderContext';
import DataTable, { Column, FetchDataArgs, DataTableProps } from '../../components/grid/DataTable';
import ActionMenu, { ActionMenuItem, ActionMenuProps } from '../../components/menu/ActionMenu';

export interface BaseSelectionListProps<T extends Record<string, any> = any> 
  extends Omit<BasePageProps, 'onSubmit' | 'isSaving' | 'onSave' | 'hideSaveButton'> {
  // Arama & GlobalSearch Entegrasyon Özellikleri
  initialSearchText?: string;
  initialSearchTerm?: string;
  searchText?: string;
  searchTerm?: string;
  syncWithGlobalSearch?: boolean;

  // Tablo & Veri Özellikleri
  columns?: Column<T>[] | any[];
  data?: T[];
  fetchData?: (args: FetchDataArgs) => Promise<{ data?: T[]; items?: T[]; veriler?: T[]; totalCount?: number; total?: number; toplam?: number } | T[]>;
  loading?: boolean;
  pageSize?: number;
  keyExtractor?: (item: T) => string | number;

  // Header & ActionMenu Özellikleri
  actionMenuItems?: ActionMenuItem[];
  actionMenuProps?: Partial<ActionMenuProps>;

  // Çoklu Seçim (Multi-Select) Özellikleri
  isMultiSelect?: boolean;
  multiSelect?: boolean;
  selectedItems?: T[];
  selectedIds?: (string | number)[];
  onSelectionChange?: (selectedItems: T[], selectedIds: (string | number)[]) => void;
  onMultiSelect?: (items: T[]) => void;
  selectionKey?: string | ((item: T) => string | number);

  // Seçim Davranışları & Footer Aksiyonları
  onSelect?: ((item: T, e?: React.MouseEvent) => void) | ((items: T[]) => void);
  onCancel?: () => void;
  cancelButtonText?: string;
  confirmButtonText?: string;
  hideFooter?: boolean;

  // Satır & Aksiyon Olayları
  onRowClick?: (item: T, e: React.MouseEvent) => void;
  onRowDoubleClick?: (item: T, e: React.MouseEvent) => void;
  onDataChange?: (data: T[]) => void;
  refreshKey?: number;
  emptyMessage?: string;
  searchableFields?: any[];
  rowClassName?: (item: T, index: number) => string;
  mobileCardRender?: (item: T, index: number, tableActions: any) => React.ReactNode;
  tableActions?: any;
  enableColumnManagement?: boolean;
  totalCount?: number;
  stickyActionColumn?: boolean;
  hiddenRowIds?: (string | number)[];
  defaultSortField?: string;
  defaultSortOrder?: 'asc' | 'desc';

  // Otomatik Seçim ve Klavye Gezinimi
  autoSelectFirstRow?: boolean;
  enableKeyboardNavigation?: boolean;
  initialSelectedId?: string | number | null;

  // Ekstra Render Alanları
  renderAboveTable?: React.ReactNode;
  renderBelowTable?: React.ReactNode;
  tableContainerClassName?: string;
  dataTableProps?: Partial<DataTableProps<T>>;
}

const extractSearchItems = <T,>(res: any): { items: T[]; totalCount?: number } => {
  if (Array.isArray(res)) {
    return { items: res, totalCount: res.length };
  }
  const items: T[] = res?.data || res?.items || res?.veriler || [];
  const totalCount = res?.totalCount ?? res?.total ?? res?.toplam;
  return { items, totalCount };
};

const getItemSearchableStrings = (item: any, searchType?: string): string[] => {
  if (!item || typeof item !== 'object') return [];
  const pushVal = (arr: string[], val: any) => {
    if (typeof val === 'string' || typeof val === 'number') {
      const s = String(val).trim();
      if (s) arr.push(s);
    }
  };

  const results: string[] = [];
  if (searchType === 'Kod' || searchType === 'UrunKodu') {
    pushVal(results, item.kod);
    pushVal(results, item.kodu);
    pushVal(results, item.urunKodu);
    if (results.length > 0) return results;
  } else if (searchType === 'Ad' || searchType === 'UrunAdi') {
    pushVal(results, item.ad);
    pushVal(results, item.adi);
    pushVal(results, item.adUnvan);
    pushVal(results, item.urunAdi);
    pushVal(results, item.tanim);
    pushVal(results, item.name);
    if (results.length > 0) return results;
  } else if (searchType === 'Barkod') {
    pushVal(results, item.barkod);
    if (results.length > 0) return results;
  } else if (searchType === 'UreticiKodu') {
    pushVal(results, item.ureticiKodu);
    if (results.length > 0) return results;
  } else if (searchType === 'Grup') {
    pushVal(results, item.grupAdi);
    if (results.length > 0) return results;
  }

  for (const [key, val] of Object.entries(item)) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.includes('url') || lowerKey.includes('resim')) continue;
    pushVal(results, val);
  }
  return results;
};

const matchesSearchTerm = (item: any, term: string, searchType?: string): boolean => {
  const trimmed = term.trim();
  if (!trimmed || trimmed === '*') return true;

  const candidates = getItemSearchableStrings(item, searchType).map((s) =>
    s.toLocaleLowerCase('tr-TR')
  );
  if (candidates.length === 0) return false;

  const lowerTerm = trimmed.toLocaleLowerCase('tr-TR');
  if (lowerTerm.includes('*')) {
    const escaped = lowerTerm
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');
    const regex = new RegExp(`^${escaped}$`);
    return candidates.some((c) => regex.test(c));
  }

  return candidates.some((c) => c.startsWith(lowerTerm));
};

const isExactMatchTerm = (item: any, term: string, searchType?: string): boolean => {
  const lowerTerm = term.trim().toLocaleLowerCase('tr-TR');
  if (!lowerTerm || lowerTerm.includes('*')) return false;
  return getItemSearchableStrings(item, searchType).some(
    (s) => s.toLocaleLowerCase('tr-TR') === lowerTerm
  );
};

const getBackendQueryForTerm = (term: string): string => {
  const trimmed = term.trim();
  if (!trimmed || trimmed === '*') return '';
  if (!trimmed.includes('*')) return trimmed;
  const parts = trimmed.split('*').filter((p) => p.length > 0);
  if (parts.length === 0) return '';
  return parts.reduce((longest, curr) => (curr.length > longest.length ? curr : longest), '');
};

const matchesFieldValue = (val: string, term: string): boolean => {
  const trimmed = term.trim();
  if (!trimmed || trimmed === '*') return false;
  const lowerVal = val.toLocaleLowerCase('tr-TR');
  const lowerTerm = trimmed.toLocaleLowerCase('tr-TR');
  if (lowerTerm.includes('*')) {
    const escaped = lowerTerm
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`).test(lowerVal);
  }
  return lowerVal.startsWith(lowerTerm);
};

interface CompletionMatchResult {
  token: string;
  detectedFieldId?: string;
}

const extractWordMatch = (text: string, cleanPartial: string): string | null => {
  const lowerPartial = cleanPartial.replace(/\*/g, '').toLocaleLowerCase('tr-TR');
  if (!lowerPartial) return null;
  const words = text.split(/[\s\-_/(),.;:]+/).filter(Boolean);
  const matchedWord = words.find((w) => w.toLocaleLowerCase('tr-TR').startsWith(lowerPartial));
  if (matchedWord) return matchedWord;
  const containsWord = words.find((w) => w.toLocaleLowerCase('tr-TR').includes(lowerPartial));
  return containsWord || null;
};

const resolveCompletionMatch = (
  item: any,
  searchType: string | undefined,
  fallbackKey: string | number,
  partialTerm?: string,
  searchableFields?: any[]
): CompletionMatchResult => {
  if (!item || typeof item !== 'object') {
    return { token: String(fallbackKey) };
  }

  const fieldGroups: Array<{ ids: string[]; vals: any[]; isDescriptive?: boolean }> = [
    { ids: ['Kod', 'UrunKodu'], vals: [item.kod, item.kodu, item.urunKodu, item.belgeNo] },
    { ids: ['UreticiKodu'], vals: [item.ureticiKodu] },
    { ids: ['Barkod'], vals: [item.barkod] },
    { ids: ['Grup'], vals: [item.grupAdi, item.markaAdi, item.marka], isDescriptive: true },
    {
      ids: ['Ad', 'UrunAdi'],
      vals: [item.ad, item.adi, item.adUnvan, item.urunAdi, item.tanim, item.name],
      isDescriptive: true
    }
  ];

  const availableFieldIds = new Set(
    (searchableFields || []).map((f: any) => String(f?.id || '')).filter(Boolean)
  );
  const resolveAvailableId = (ids: string[]) => {
    if (availableFieldIds.size === 0) return ids[0];
    return ids.find((id) => availableFieldIds.has(id));
  };

  const isSpecificSearchType = Boolean(
    searchType && searchType !== 'Tumu' && searchType !== 'All'
  );

  const orderedGroups = isSpecificSearchType
    ? [
        ...fieldGroups.filter((g) => g.ids.includes(searchType!)),
        ...fieldGroups.filter((g) => !g.ids.includes(searchType!))
      ]
    : fieldGroups;

  const cleanPartial = (partialTerm || '').trim();
  if (cleanPartial && cleanPartial !== '*') {
    // 1. Öncelik: Alan değerinin başından veya wildcard kalıbıyla birebir eşleşmesi
    for (const group of orderedGroups) {
      for (const rawVal of group.vals) {
        if (rawVal === undefined || rawVal === null) continue;
        const val = String(rawVal).trim();
        if (!val) continue;
        if (matchesFieldValue(val, cleanPartial)) {
          const token = group.isDescriptive
            ? extractWordMatch(val, cleanPartial) || val
            : val;
          return {
            token,
            detectedFieldId: isSpecificSearchType ? undefined : resolveAvailableId(group.ids)
          };
        }
      }
    }

    // 2. Öncelik: Alan değerinin içinde kelime veya alt metin olarak geçmesi (örn: ad içinde "BOSCH")
    const lowerPartial = cleanPartial.replace(/\*/g, '').toLocaleLowerCase('tr-TR');
    if (lowerPartial) {
      for (const group of orderedGroups) {
        for (const rawVal of group.vals) {
          if (rawVal === undefined || rawVal === null) continue;
          const val = String(rawVal).trim();
          if (!val) continue;
          if (val.toLocaleLowerCase('tr-TR').includes(lowerPartial)) {
            const token = group.isDescriptive
              ? extractWordMatch(val, cleanPartial) || val
              : val;
            return {
              token,
              detectedFieldId: isSpecificSearchType ? undefined : resolveAvailableId(group.ids)
            };
          }
        }
      }
    }
  }

  // Eşleşme yoksa veya terim "*" ise varsayılan ilk kodu/adı döndür
  for (const group of orderedGroups) {
    for (const rawVal of group.vals) {
      if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
        return { token: String(rawVal).trim() };
      }
    }
  }
  return { token: String(fallbackKey) };
};

const tokenExistsInOtherItems = (
  token: string,
  clickedKey: string | number,
  items: any[],
  resolveKey: (item: any) => string | number,
  searchType?: string
): boolean => {
  const lowerToken = token.trim().toLocaleLowerCase('tr-TR');
  if (!lowerToken) return false;

  return items.some((other) => {
    if (resolveKey(other) === clickedKey) return false;
    const candidates = getItemSearchableStrings(other, searchType);
    return candidates.some((c) => {
      const lowerC = c.toLocaleLowerCase('tr-TR');
      if (lowerC === lowerToken) return true;
      const words = lowerC.split(/[\s\-_/(),.;:]+/).filter(Boolean);
      return words.includes(lowerToken);
    });
  });
};

const buildCompletedGlobalSearchTerm = (
  currentValue: string,
  token: string,
  existsInOthers: boolean
): string => {
  const trimmed = currentValue.trim();
  if (!trimmed) return token;

  const rawParts = trimmed.includes(',') ? trimmed.split(',') : [trimmed];
  const prefixParts = rawParts
    .slice(0, -1)
    .map((p) => p.trim())
    .filter(Boolean);
  const lastPart = (rawParts[rawParts.length - 1] || '').trim();

  const lowerToken = token.toLocaleLowerCase('tr-TR');
  const alreadyInPrefix = prefixParts.some((p) => p.toLocaleLowerCase('tr-TR') === lowerToken);
  const nextPrefix = alreadyInPrefix ? prefixParts : [...prefixParts, token];

  if (existsInOthers || !lastPart || lastPart.toLocaleLowerCase('tr-TR') === lowerToken) {
    // Diğer kayıtlarda da varsa (ör. BOS -> BOSCH) kısmi parçayı tamamla
    return nextPrefix.join(', ');
  }

  // Yalnızca tıklanan kayıtta varsa (ör. SMS26 -> SMS26DW00T, SMS26) kısmı aramanın soluna virgülle ekle
  return [...nextPrefix, lastPart].join(', ');
};

const buildGlobalSearchAfterDeselection = (
  currentValue: string,
  tokensToRemove: string[]
): string => {
  const trimmed = currentValue.trim();
  if (!trimmed || tokensToRemove.length === 0) return trimmed;

  const removeSet = new Set(
    tokensToRemove
      .map((t) => t.trim().toLocaleLowerCase('tr-TR'))
      .filter(Boolean)
  );
  if (removeSet.size === 0) return trimmed;

  const parts = (trimmed.includes(',') ? trimmed.split(',') : [trimmed])
    .map((p) => p.trim())
    .filter(Boolean);

  const remainingParts = parts.filter(
    (part) => !removeSet.has(part.toLocaleLowerCase('tr-TR'))
  );

  return remainingParts.join(', ');
};

const BaseSelectionList = <T extends Record<string, any> = any>({
  // BasePage props
  inModal = true,
  className,
  children,
  headerExtra,
  showBackButton = true,

  // Header ActionMenu props
  actionMenuItems,
  actionMenuProps,

  // Çoklu Seçim Props
  isMultiSelect = false,
  multiSelect = false,
  selectedItems,
  selectedIds,
  onSelectionChange,
  onMultiSelect,
  selectionKey,

  // Footer & Aksiyon Props
  onSelect,
  onCancel,
  cancelButtonText,
  confirmButtonText,
  hideFooter = false,

  // Arama & GlobalSearch Entegrasyon Props
  initialSearchText,
  initialSearchTerm,
  searchText,
  searchTerm,
  syncWithGlobalSearch = true,

  // DataTable props
  columns = [],
  data,
  fetchData,
  loading,
  pageSize = 50,
  keyExtractor,
  onRowClick,
  onRowDoubleClick,
  onDataChange,
  refreshKey = 0,
  emptyMessage,
  searchableFields,
  rowClassName,
  mobileCardRender,
  tableActions,
  enableColumnManagement = false,
  totalCount,
  stickyActionColumn = false,
  hiddenRowIds,
  defaultSortField,
  defaultSortOrder,

  // Otomatik Seçim ve Klavye Gezinimi
  autoSelectFirstRow = true,
  enableKeyboardNavigation = true,
  initialSelectedId,

  // Ekstra render alanları
  renderAboveTable,
  renderBelowTable,
  tableContainerClassName,
  dataTableProps,

  ...restProps
}: BaseSelectionListProps<T>) => {
  const { t } = useTranslation();
  const location = useLocation();
  const selectionSearchForceId = useId();
  const { setGlobalSearchForceVisible } = useHeaderApi() || {};
  const isSelectionOpen = restProps.isOpen !== false;
  const effectiveIsMultiSelect = Boolean(isMultiSelect || multiSelect);
  const lastClickedIndexRef = useRef<number>(-1);
  const tableWrapperRef = useRef<HTMLDivElement>(null);

  // BaseSelectionList açıkken (ör. BaseCardPage / BaseWizardPage üzerinde modal veya alt sayfa olarak) GlobalSearch alanını zorunlu görünür kıl
  useEffect(() => {
    if (!setGlobalSearchForceVisible) return;
    const shouldForceVisible = Boolean(syncWithGlobalSearch && isSelectionOpen);
    setGlobalSearchForceVisible(selectionSearchForceId, shouldForceVisible);
    return () => {
      setGlobalSearchForceVisible(selectionSearchForceId, false);
    };
  }, [selectionSearchForceId, syncWithGlobalSearch, isSelectionOpen, setGlobalSearchForceVisible]);

  // Başlangıç arama metnini (prop veya router state üzerinden) çözümleme
  const effectiveInitialSearch = useMemo(() => {
    if (initialSearchText !== undefined && initialSearchText !== null && String(initialSearchText).trim() !== '') return String(initialSearchText);
    if (initialSearchTerm !== undefined && initialSearchTerm !== null && String(initialSearchTerm).trim() !== '') return String(initialSearchTerm);
    if (searchText !== undefined && searchText !== null && String(searchText).trim() !== '') return String(searchText);
    if (searchTerm !== undefined && searchTerm !== null && String(searchTerm).trim() !== '') return String(searchTerm);
    const locState = (location?.state || {}) as Record<string, any>;
    if (locState.initialSearchText) return String(locState.initialSearchText);
    if (locState.searchText) return String(locState.searchText);
    if (locState.initialSearchTerm) return String(locState.initialSearchTerm);
    if (locState.searchTerm) return String(locState.searchTerm);
    if (locState.arama) return String(locState.arama);
    if (locState.aramaKelimesi) return String(locState.aramaKelimesi);
    return '';
  }, [initialSearchText, initialSearchTerm, searchText, searchTerm, location]);

  const effectiveInitialSearchRef = useRef(effectiveInitialSearch);
  const isInitialSearchPendingRef = useRef<boolean>(Boolean(effectiveInitialSearch));
  const pinnedKeysRef = useRef<Set<string | number>>(new Set());
  const pendingPinnedAutoSelectRef = useRef<boolean>(false);
  const addedSearchTokensByKeyRef = useRef<Map<string | number, string>>(new Map());
  const userSelectedKeysRef = useRef<Set<string | number>>(new Set());
  const manuallyDeselectedKeysRef = useRef<Set<string | number>>(new Set());
  const suppressAutoSelectRef = useRef<boolean>(false);
  const fetchRequestIdRef = useRef<number>(0);

  useEffect(() => {
    effectiveInitialSearchRef.current = effectiveInitialSearch;
    if (effectiveInitialSearch) {
      isInitialSearchPendingRef.current = true;
    }
  }, [effectiveInitialSearch]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleGlobalSearchSync = (e: any) => {
      const val = e?.detail?.value ?? '';
      if (!String(val).trim()) {
        addedSearchTokensByKeyRef.current.clear();
        manuallyDeselectedKeysRef.current.clear();
        pinnedKeysRef.current = new Set();
      }
      if (isInitialSearchPendingRef.current) {
        if (val === effectiveInitialSearchRef.current) {
          isInitialSearchPendingRef.current = false;
        }
      }
    };
    window.addEventListener('global-search', handleGlobalSearchSync);
    return () => window.removeEventListener('global-search', handleGlobalSearchSync);
  }, []);

  // GlobalSearch ile senkronizasyon (Açılışta metni aktarma)
  useEffect(() => {
    if (!syncWithGlobalSearch) return;
    if (!effectiveInitialSearch || typeof window === 'undefined') return;

    window.dispatchEvent(new CustomEvent('set-global-search-term', { detail: effectiveInitialSearch }));
    const syncTimer = setTimeout(() => {
      if (isInitialSearchPendingRef.current && effectiveInitialSearchRef.current) {
        window.dispatchEvent(new CustomEvent('set-global-search-term', { detail: effectiveInitialSearchRef.current }));
        isInitialSearchPendingRef.current = false;
      }
    }, 30);

    return () => clearTimeout(syncTimer);
  }, [syncWithGlobalSearch, effectiveInitialSearch]);

  // GlobalSearch çıkış temizliği
  useEffect(() => {
    if (!syncWithGlobalSearch) return;
    return () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('clear-global-search-term'));
      }
    };
  }, [syncWithGlobalSearch]);

  // Anahtar Çözümleme
  const resolveItemKey = useCallback((item: T): string | number => {
    if (keyExtractor) return keyExtractor(item);
    if (selectionKey) {
      if (typeof selectionKey === 'function') return selectionKey(item);
      return item[selectionKey];
    }
    return item?.id ?? item?.Id ?? item?.kod ?? item?.key ?? JSON.stringify(item);
  }, [keyExtractor, selectionKey]);

  const effectiveFetchData = useMemo(() => {
    if (!fetchData) return undefined;
    return async (args: FetchDataArgs) => {
      const effectiveArgs: FetchDataArgs =
        isInitialSearchPendingRef.current &&
        effectiveInitialSearchRef.current &&
        (!args.aramaData || !args.aramaData.value)
          ? {
              ...args,
              aramaData: {
                ...(args.aramaData || { type: 'Tumu', startDate: '', endDate: '' }),
                value: effectiveInitialSearchRef.current,
                displayValue: effectiveInitialSearchRef.current
              }
            }
          : args;

      const reqId = ++fetchRequestIdRef.current;
      const rawSearch = String(effectiveArgs.aramaData?.value ?? '').trim();
      const hasMultiOrWildcard = rawSearch.includes(',') || rawSearch.includes('*');

      if (!hasMultiOrWildcard) {
        pinnedKeysRef.current = new Set();
        pendingPinnedAutoSelectRef.current = false;
        return fetchData(effectiveArgs);
      }

      const terms = rawSearch
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      if (terms.length === 0) {
        pinnedKeysRef.current = new Set();
        pendingPinnedAutoSelectRef.current = false;
        return fetchData({
          ...effectiveArgs,
          aramaData: {
            ...(effectiveArgs.aramaData || { type: 'Tumu', startDate: '', endDate: '' }),
            value: '',
            displayValue: ''
          }
        });
      }

      const searchType = effectiveArgs.aramaData?.type;
      const buildArgsForTerm = (term: string, pageNum: number, customPageSize?: number): FetchDataArgs => {
        const backendQuery = getBackendQueryForTerm(term);
        return {
          ...effectiveArgs,
          page: pageNum,
          pageSize: customPageSize ?? effectiveArgs.pageSize,
          aramaData: {
            ...(effectiveArgs.aramaData || { type: 'Tumu', startDate: '', endDate: '' }),
            value: backendQuery,
            displayValue: backendQuery
          }
        };
      };

      if (terms.length === 1) {
        const singleTerm = terms[0];
        pinnedKeysRef.current = new Set();
        pendingPinnedAutoSelectRef.current = false;
        const isWildcard = singleTerm !== '*' && singleTerm.includes('*');
        const reqPageSize = isWildcard ? Math.max(effectiveArgs.pageSize || 50, 200) : effectiveArgs.pageSize;
        const res = await fetchData(buildArgsForTerm(singleTerm, effectiveArgs.page || 1, reqPageSize));
        const { items, totalCount: rawTotal } = extractSearchItems<T>(res);
        const filtered = singleTerm === '*'
          ? items
          : items.filter((item) => matchesSearchTerm(item, singleTerm, searchType));
        return {
          data: filtered,
          totalCount: singleTerm === '*' ? (rawTotal ?? filtered.length) : filtered.length
        };
      }

      // Çoklu terim (virgül ile ayrılmış): Önceki terimler listenin başında sabitlenir ve seçilir; son terim alt listeyi filtreler
      const pinnedTerms = terms.slice(0, -1);
      const filterTerm = terms[terms.length - 1];
      const currentPage = effectiveArgs.page || 1;
      const isFilterWildcard = filterTerm !== '*' && filterTerm.includes('*');
      const filterPageSize = isFilterWildcard
        ? Math.max(effectiveArgs.pageSize || 50, 200)
        : effectiveArgs.pageSize;

      if (currentPage > 1) {
        const filterRes = await fetchData(buildArgsForTerm(filterTerm, currentPage, filterPageSize));
        const { items: filterItemsRaw, totalCount: filterTotal } = extractSearchItems<T>(filterRes);
        const filteredOther = filterItemsRaw.filter((item) => {
          const key = resolveItemKey(item);
          if (pinnedKeysRef.current.has(key)) return false;
          return matchesSearchTerm(item, filterTerm, searchType);
        });
        return {
          data: filteredOther,
          totalCount: filterTotal ?? filteredOther.length
        };
      }

      const [pinnedResponses, filterRes] = await Promise.all([
        Promise.all(
          pinnedTerms.map((term) => {
            const isTermWildcard = term !== '*' && term.includes('*');
            return fetchData(buildArgsForTerm(term, 1, isTermWildcard ? 200 : 50));
          })
        ),
        fetchData(buildArgsForTerm(filterTerm, 1, filterPageSize))
      ]);

      const pinnedList: T[] = [];
      const newPinnedKeys = new Set<string | number>();
      const newPinnedTokens = new Map<string | number, string>();

      pinnedResponses.forEach((res, idx) => {
        const term = pinnedTerms[idx];
        const { items } = extractSearchItems<T>(res);
        const matched = items.filter((item) => matchesSearchTerm(item, term, searchType));
        const candidates = matched.length > 0 ? matched : items;
        candidates.sort((a, b) => {
          const aExact = isExactMatchTerm(a, term, searchType) ? 0 : 1;
          const bExact = isExactMatchTerm(b, term, searchType) ? 0 : 1;
          return aExact - bExact;
        });
        candidates.forEach((item) => {
          const key = resolveItemKey(item);
          if (!newPinnedKeys.has(key)) {
            newPinnedKeys.add(key);
            newPinnedTokens.set(key, term);
            pinnedList.push(item);
          }
        });
      });

      if (reqId === fetchRequestIdRef.current) {
        pinnedKeysRef.current = newPinnedKeys;
        pendingPinnedAutoSelectRef.current = newPinnedKeys.size > 0;
        newPinnedTokens.forEach((term, key) => {
          if (!addedSearchTokensByKeyRef.current.has(key)) {
            addedSearchTokensByKeyRef.current.set(key, term);
          }
        });
      }

      const { items: filterItemsRaw, totalCount: filterTotal } = extractSearchItems<T>(filterRes);
      const filteredOther = filterItemsRaw.filter((item) => {
        const key = resolveItemKey(item);
        if (newPinnedKeys.has(key)) return false;
        return matchesSearchTerm(item, filterTerm, searchType);
      });

      const combined = [...pinnedList, ...filteredOther];
      return {
        data: combined,
        totalCount: filterTerm === '*' ? ((filterTotal ?? filteredOther.length) + pinnedList.length) : combined.length
      };
    };
  }, [fetchData, resolveItemKey]);

  // Sayfa açıldığında DataTable konteynerine odaklan
  useEffect(() => {
    const timer = setTimeout(() => {
      if (tableWrapperRef.current) {
        tableWrapperRef.current.focus();
      }
    }, 80);
    return () => clearTimeout(timer);
  }, []);

  // Tabloda O an Yüklü Veri Takibi
  const [currentData, setCurrentData] = useState<T[]>(data || []);
  useEffect(() => {
    if (data) setCurrentData(data);
  }, [data]);

  // Seçim Değişikliğini Dışarı Bildirme
  const notifySelectionChange = useCallback((newMap: Map<string | number, T>) => {
    if (onSelectionChange) {
      onSelectionChange(Array.from(newMap.values()), Array.from(newMap.keys()));
    }
  }, [onSelectionChange]);

  const handleDataChange = useCallback((newData: T[]) => {
    setCurrentData(newData);
    if (pendingPinnedAutoSelectRef.current && pinnedKeysRef.current.size > 0) {
      pendingPinnedAutoSelectRef.current = false;
      setInternalSelectedMap((prev) => {
        const next = new Map<string | number, T>();
        if (effectiveIsMultiSelect) {
          // Mevcut listede hala bulunan önceki seçimleri koru (kullanıcının açıkça kaldırdığı kayıtları yeniden seçme)
          newData.forEach((item) => {
            const key = resolveItemKey(item);
            const isPinnedAndAllowed =
              pinnedKeysRef.current.has(key) && !manuallyDeselectedKeysRef.current.has(key);
            if (prev.has(key) || isPinnedAndAllowed) {
              next.set(key, item);
              if (isPinnedAndAllowed) {
                userSelectedKeysRef.current.add(key);
              }
            }
          });
        } else {
          for (const item of newData) {
            const key = resolveItemKey(item);
            if (pinnedKeysRef.current.has(key) && !manuallyDeselectedKeysRef.current.has(key)) {
              next.set(key, item);
              userSelectedKeysRef.current.add(key);
              break;
            }
          }
        }
        if (next.size > 0) {
          notifySelectionChange(next);
          lastClickedIndexRef.current = 0;
          return next;
        }
        return prev;
      });
    }
    if (onDataChange) {
      onDataChange(newData);
    }
  }, [onDataChange, resolveItemKey, effectiveIsMultiSelect, notifySelectionChange]);

  // Seçili Kayıtlar Map'i
  const [internalSelectedMap, setInternalSelectedMap] = useState<Map<string | number, T>>(() => {
    const map = new Map<string | number, T>();
    if (selectedItems && Array.isArray(selectedItems)) {
      selectedItems.forEach(item => {
        map.set(resolveItemKey(item), item);
      });
    }
    return map;
  });

  // Dışarıdan selectedItems güncellemesi geldiğinde senkronize et
  useEffect(() => {
    if (selectedItems && Array.isArray(selectedItems)) {
      const map = new Map<string | number, T>();
      selectedItems.forEach(item => {
        map.set(resolveItemKey(item), item);
      });
      setInternalSelectedMap(map);
    }
  }, [selectedItems, resolveItemKey]);

  // Dışarıdan selectedIds güncellemesi geldiğinde senkronize et
  useEffect(() => {
    if (selectedIds && Array.isArray(selectedIds) && !selectedItems) {
      setInternalSelectedMap(prev => {
        const next = new Map<string | number, T>();
        selectedIds.forEach(id => {
          const existingItem = prev.get(id) || currentData.find(d => resolveItemKey(d) === id) || ({ id } as any);
          next.set(id, existingItem);
        });
        return next;
      });
    }
  }, [selectedIds, selectedItems, currentData, resolveItemKey]);

  // Açılışta veya veri yüklendiğinde ilk satırı (veya hedeflenen satırı) otomatik seç
  useEffect(() => {
    if (!autoSelectFirstRow || suppressAutoSelectRef.current) return;
    if (!currentData || currentData.length === 0) return;

    // Eğer halihazırda geçerli bir seçim varsa ve currentData içinde mevcutsa bozma
    const hasValidSelection = Array.from(internalSelectedMap.keys()).some(k => 
      currentData.some(d => String(resolveItemKey(d)) === String(k))
    );

    if (!hasValidSelection) {
      // Hedef ID var mı kontrol et (initialSelectedId, selectedIds, router state)
      const targetId = initialSelectedId ?? (selectedIds && selectedIds[0]) ?? (location?.state as any)?.selectedId ?? (location?.state as any)?.initialSelectedId;
      const targetItem = targetId !== undefined && targetId !== null
        ? currentData.find(d => String(resolveItemKey(d)) === String(targetId))
        : currentData[0];

      const itemToSelect = targetItem || currentData[0];
      if (itemToSelect) {
        const next = new Map<string | number, T>();
        next.set(resolveItemKey(itemToSelect), itemToSelect);
        setInternalSelectedMap(next);
        notifySelectionChange(next);
        lastClickedIndexRef.current = targetItem ? currentData.indexOf(targetItem) : 0;
      }
    }
  }, [currentData, autoSelectFirstRow, initialSelectedId, selectedIds, location?.state, resolveItemKey, notifySelectionChange]);

  // Seçimden çıkarılan kayıtların GlobalSearch'e eklenmiş terimlerini arama metninden temizler
  const removeDeselectedTokensFromGlobalSearch = useCallback(
    (
      deselectedEntries: Array<{ key: string | number; item?: T }>,
      remainingSelectedMap: Map<string | number, T>,
      rawGlobalSearch: string,
      searchType?: string
    ) => {
      if (deselectedEntries.length === 0) return;

      const tokensToRemove: string[] = [];

      // Hala seçili kalan kayıtların kullandığı token'ları koru (ör. ortak marka/kelime seçimi)
      const activeLowerTokens = new Set<string>();
      remainingSelectedMap.forEach((_remItem, remKey) => {
        const remToken = addedSearchTokensByKeyRef.current.get(remKey);
        if (remToken) {
          activeLowerTokens.add(remToken.trim().toLocaleLowerCase('tr-TR'));
        }
      });

      const currentParts = (rawGlobalSearch.includes(',') ? rawGlobalSearch.split(',') : [rawGlobalSearch])
        .map((p) => p.trim())
        .filter(Boolean);

      deselectedEntries.forEach(({ key, item: deselectedItem }) => {
        const recordedToken = addedSearchTokensByKeyRef.current.get(key);
        addedSearchTokensByKeyRef.current.delete(key);
        userSelectedKeysRef.current.delete(key);
        pinnedKeysRef.current.delete(key);
        manuallyDeselectedKeysRef.current.add(key);

        if (recordedToken) {
          const lowerRecorded = recordedToken.trim().toLocaleLowerCase('tr-TR');
          if (lowerRecorded && !activeLowerTokens.has(lowerRecorded)) {
            tokensToRemove.push(recordedToken);
          }
        } else if (deselectedItem && currentParts.length > 0) {
          // Kayıt GlobalSearch'e manuel yazılmış tam eşleşen bir terimle seçilmişse onu da temizle
          currentParts.forEach((part) => {
            if (isExactMatchTerm(deselectedItem, part, searchType)) {
              const lowerPart = part.toLocaleLowerCase('tr-TR');
              const usedByRemainingItem = Array.from(remainingSelectedMap.values()).some((remItem) =>
                isExactMatchTerm(remItem, part, searchType)
              );
              if (!activeLowerTokens.has(lowerPart) && !usedByRemainingItem) {
                tokensToRemove.push(part);
              }
            }
          });
        }
      });

      if (
        syncWithGlobalSearch &&
        tokensToRemove.length > 0 &&
        rawGlobalSearch.trim().length > 0 &&
        typeof window !== 'undefined'
      ) {
        const nextTerm = buildGlobalSearchAfterDeselection(rawGlobalSearch, tokensToRemove);
        if (nextTerm !== rawGlobalSearch.trim()) {
          fetchRequestIdRef.current += 1;
          pendingPinnedAutoSelectRef.current = false;
          window.dispatchEvent(new CustomEvent('set-global-search-term', { detail: nextTerm }));
        }
      }
    },
    [syncWithGlobalSearch]
  );

  // Satır Tıklama (Tekil Tıklama & CTRL/CMD ile Çoklu Seçim + Kısmi Arama Tamamlama / Seçim Kaldırmada Geri Alma)
  const handleRowClick = useCallback((item: T, e: React.MouseEvent) => {
    const isCtrlOrCmd = e.ctrlKey || e.metaKey;
    const clickedKey = resolveItemKey(item);
    const currentIndex = currentData.findIndex(d => resolveItemKey(d) === clickedKey);
    const globalState = (typeof window !== 'undefined' ? (window as any).__GLOBAL_SEARCH_STATE__ : null) || {};
    const rawGlobalSearch = String(globalState.value ?? '');
    const currentGlobalSearch = rawGlobalSearch.trim();
    const searchType = String(globalState.searchType || globalState.type || 'Tumu');

    const isAlreadySelected = internalSelectedMap.has(clickedKey);
    const isExplicitOrPinned =
      userSelectedKeysRef.current.has(clickedKey) ||
      addedSearchTokensByKeyRef.current.has(clickedKey) ||
      pinnedKeysRef.current.has(clickedKey);

    const isDeselectingWithCtrl = Boolean(
      isCtrlOrCmd &&
      isAlreadySelected &&
      (isExplicitOrPinned || (effectiveIsMultiSelect && internalSelectedMap.size > 1))
    );

    if (isDeselectingWithCtrl) {
      const next = new Map(internalSelectedMap);
      const removedItem = next.get(clickedKey) || item;
      next.delete(clickedKey);
      suppressAutoSelectRef.current = next.size === 0;

      removeDeselectedTokensFromGlobalSearch(
        [{ key: clickedKey, item: removedItem }],
        next,
        rawGlobalSearch,
        searchType
      );

      setInternalSelectedMap(next);
      notifySelectionChange(next);

      if (currentIndex !== -1) {
        lastClickedIndexRef.current = currentIndex;
      }
      if (onRowClick) {
        onRowClick(item, e);
      }
      return;
    }

    suppressAutoSelectRef.current = false;
    manuallyDeselectedKeysRef.current.delete(clickedKey);
    userSelectedKeysRef.current.add(clickedKey);

    const shouldCompleteGlobalSearch = Boolean(
      isCtrlOrCmd && syncWithGlobalSearch && currentGlobalSearch.length > 0 && typeof window !== 'undefined'
    );

    let didUpdateGlobalSearch = false;
    if (shouldCompleteGlobalSearch) {
      const lastPartialTerm = rawGlobalSearch.includes(',')
        ? (rawGlobalSearch.split(',').pop() || '').trim()
        : currentGlobalSearch;
      const { token, detectedFieldId } = resolveCompletionMatch(
        item,
        searchType,
        clickedKey,
        lastPartialTerm,
        searchableFields
      );
      if (token) {
        addedSearchTokensByKeyRef.current.set(clickedKey, token);
        const effectiveFieldId = detectedFieldId || searchType;
        const existsInOthers = tokenExistsInOtherItems(
          token,
          clickedKey,
          currentData,
          resolveItemKey,
          effectiveFieldId
        );
        const hasCommaPrefix = rawGlobalSearch.includes(',');
        const selectedKeysAfterClick = new Set<string | number>(
          effectiveIsMultiSelect ? Array.from(internalSelectedMap.keys()) : []
        );
        selectedKeysAfterClick.add(clickedKey);
        const allVisibleItemsSelected =
          hasCommaPrefix &&
          currentData.length > 0 &&
          currentData.every((d) => selectedKeysAfterClick.has(resolveItemKey(d)));

        const nextTerm = buildCompletedGlobalSearchTerm(
          rawGlobalSearch,
          token,
          existsInOthers || allVisibleItemsSelected
        );

        const isSameTerm = nextTerm.trim() === currentGlobalSearch;
        const isSameType = !detectedFieldId || detectedFieldId === searchType;
        if (!isSameTerm || !isSameType) {
          didUpdateGlobalSearch = true;
          window.dispatchEvent(
            new CustomEvent('set-global-search-term', {
              detail: detectedFieldId ? { value: nextTerm, typeId: detectedFieldId } : nextTerm
            })
          );
        }
      }
    }

    if (effectiveIsMultiSelect) {
      const next = new Map(isCtrlOrCmd ? internalSelectedMap : undefined);

      if (didUpdateGlobalSearch || isCtrlOrCmd) {
        next.set(clickedKey, item);
      } else if (e.shiftKey && lastClickedIndexRef.current !== -1 && currentIndex !== -1) {
        // Shift basılıyken: Son tıklanan satır ile mevcut satır arasındaki tüm satırları seç
        const start = Math.min(lastClickedIndexRef.current, currentIndex);
        const end = Math.max(lastClickedIndexRef.current, currentIndex);
        const rangeItems = currentData.slice(start, end + 1);
        rangeItems.forEach(ri => {
          const rKey = resolveItemKey(ri);
          next.set(rKey, ri);
          manuallyDeselectedKeysRef.current.delete(rKey);
          userSelectedKeysRef.current.add(rKey);
        });
      } else {
        // CTRL basılı değilse: Yalnızca tıklanan satırı seç (öncekileri temizle)
        next.clear();
        next.set(clickedKey, item);
      }

      if (!isCtrlOrCmd) {
        const deselectedEntries: Array<{ key: string | number; item?: T }> = [];
        internalSelectedMap.forEach((prevItem, prevKey) => {
          if (!next.has(prevKey)) {
            deselectedEntries.push({ key: prevKey, item: prevItem });
          }
        });
        if (deselectedEntries.length > 0) {
          removeDeselectedTokensFromGlobalSearch(
            deselectedEntries,
            next,
            rawGlobalSearch,
            searchType
          );
        }
      }

      setInternalSelectedMap(next);
      notifySelectionChange(next);
    } else {
      // Tekli Seçim Modu: Sadece tıklanan satırı seç (varsa önceki seçimin arama eklemesini kaldır)
      const next = new Map<string | number, T>();
      next.set(clickedKey, item);

      const deselectedEntries: Array<{ key: string | number; item?: T }> = [];
      internalSelectedMap.forEach((prevItem, prevKey) => {
        if (prevKey !== clickedKey) {
          deselectedEntries.push({ key: prevKey, item: prevItem });
        }
      });
      if (deselectedEntries.length > 0 && !didUpdateGlobalSearch) {
        removeDeselectedTokensFromGlobalSearch(
          deselectedEntries,
          next,
          rawGlobalSearch,
          searchType
        );
      } else if (deselectedEntries.length > 0 && didUpdateGlobalSearch) {
        // Tekli seçimde yeni kayda Ctrl/Cmd ile tıklandıysa önceki kaydın eklediği eski token'ı da temizle
        const latestGlobalSearch = String(
          ((typeof window !== 'undefined' ? (window as any).__GLOBAL_SEARCH_STATE__ : null) || {}).value ?? ''
        );
        removeDeselectedTokensFromGlobalSearch(
          deselectedEntries,
          next,
          latestGlobalSearch,
          searchType
        );
      }

      setInternalSelectedMap(next);
      notifySelectionChange(next);
    }

    if (currentIndex !== -1) {
      lastClickedIndexRef.current = currentIndex;
    }

    if (onRowClick) {
      onRowClick(item, e);
    }
  }, [effectiveIsMultiSelect, syncWithGlobalSearch, searchableFields, currentData, internalSelectedMap, resolveItemKey, notifySelectionChange, onRowClick, removeDeselectedTokensFromGlobalSearch]);

  // Çift Tıklama (Hızlı Seçim ve Onaylama)
  const handleRowDoubleClick = useCallback((item: T, e: React.MouseEvent) => {
    if (onRowDoubleClick) {
      onRowDoubleClick(item, e);
      return;
    }

    if (effectiveIsMultiSelect) {
      const next = new Map<string | number, T>(internalSelectedMap);
      next.set(resolveItemKey(item), item);
      const itemsArray = Array.from(next.values()) as T[];
      if (onMultiSelect) {
        onMultiSelect(itemsArray);
      } else if (onSelect) {
        (onSelect as any)(itemsArray);
      }
    } else {
      if (onSelect) {
        (onSelect as any)(item, e);
      }
    }

    if (restProps.onClose) {
      restProps.onClose();
    }
  }, [onRowDoubleClick, effectiveIsMultiSelect, internalSelectedMap, resolveItemKey, onMultiSelect, onSelect, restProps.onClose]);

  // Seçili Satır CSS Sınıfı (Satırın tamamını vurgular)
  const combinedRowClassName = useCallback((item: T, index: number) => {
    const custom = rowClassName ? rowClassName(item, index) : '';
    const isSelected = internalSelectedMap.has(resolveItemKey(item));
    return `${custom} ${isSelected ? 'row-selected' : ''}`.trim();
  }, [rowClassName, internalSelectedMap, resolveItemKey]);

  // "Tamam" Butonuna Basıldığında Seçimi Onaylama
  const handleConfirmSelection = useCallback((e?: React.MouseEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    const selectedItemsArray = Array.from(internalSelectedMap.values()) as T[];
    if (effectiveIsMultiSelect) {
      if (onMultiSelect) {
        onMultiSelect(selectedItemsArray);
      } else if (onSelect) {
        (onSelect as any)(selectedItemsArray);
      }
    } else {
      const singleItem = selectedItemsArray[0];
      if (singleItem && onSelect) {
        (onSelect as any)(singleItem);
      }
    }
    if (restProps.onClose) {
      restProps.onClose();
    }
  }, [internalSelectedMap, effectiveIsMultiSelect, onMultiSelect, onSelect, restProps.onClose]);

  // "İptal" Butonuna Basıldığında İptal Etme
  const handleCancel = useCallback((e?: React.MouseEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (onCancel) {
      onCancel();
    }
    if (restProps.onClose) {
      restProps.onClose();
    }
  }, [onCancel, restProps.onClose]);

  // Klavye Gezinimi (ArrowUp / ArrowDown ile satır değiştirme, Enter ile onaylama, Esc ile çıkış)
  useEffect(() => {
    if (!enableKeyboardNavigation) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!currentData || currentData.length === 0) return;

      const currentSelectedKey = Array.from(internalSelectedMap.keys())[0];
      const currentIndex = currentSelectedKey !== undefined
        ? currentData.findIndex(d => String(resolveItemKey(d)) === String(currentSelectedKey))
        : -1;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIndex = currentIndex < currentData.length - 1 ? currentIndex + 1 : 0;
        const nextItem = currentData[nextIndex];
        if (nextItem) {
          const next = new Map<string | number, T>();
          next.set(resolveItemKey(nextItem), nextItem);
          setInternalSelectedMap(next);
          notifySelectionChange(next);
          lastClickedIndexRef.current = nextIndex;
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prevIndex = currentIndex > 0 ? currentIndex - 1 : currentData.length - 1;
        const prevItem = currentData[prevIndex];
        if (prevItem) {
          const next = new Map<string | number, T>();
          next.set(resolveItemKey(prevItem), prevItem);
          setInternalSelectedMap(next);
          notifySelectionChange(next);
          lastClickedIndexRef.current = prevIndex;
        }
      } else if (e.key === 'Enter') {
        const target = e.target as HTMLElement;
        const isButton = target && (target.tagName === 'BUTTON' || target.closest('button'));
        if (!isButton && internalSelectedMap.size > 0) {
          e.preventDefault();
          handleConfirmSelection();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboardNavigation, currentData, internalSelectedMap, resolveItemKey, notifySelectionChange, handleConfirmSelection, handleCancel]);

  // Seçili satırı ekranda (scroll içinde) görünür tut (Auto-Scroll)
  useEffect(() => {
    const timer = setTimeout(() => {
      const selectedEl = document.querySelector('.base-selection-list-page .row-selected');
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [internalSelectedMap]);

  // Header Alanı: Başlık bölümünde yalnızca ActionMenu yer alır
  const finalHeaderExtra = useMemo(() => {
    if (actionMenuItems && actionMenuItems.length > 0) {
      return (
        <ActionMenu 
          actions={actionMenuItems} 
          {...actionMenuProps} 
        />
      );
    }
    return headerExtra;
  }, [actionMenuItems, actionMenuProps, headerExtra]);

  const selectedCount = internalSelectedMap.size;

  if (!isSelectionOpen) return null;

  return (
    <BasePage
      inModal={inModal}
      asForm={false}
      hideSaveButton={true}
      showBackButton={showBackButton}
      onClose={restProps.onClose || onCancel}
      headerExtra={finalHeaderExtra}
      className={`base-selection-list-page ${className || ''}`}
      {...restProps}
    >
      {renderAboveTable}
      {children}
      <div 
        ref={tableWrapperRef}
        tabIndex={0}
        className={`table-container flex-1 min-h-0 ${tableContainerClassName || ''}`}
        style={{ outline: 'none' }}
      >
        <DataTable<T>
          columns={columns}
          data={data}
          fetchData={effectiveFetchData}
          loading={loading}
          pageSize={pageSize}
          keyExtractor={resolveItemKey}
          onRowClick={handleRowClick}
          onRowDoubleClick={handleRowDoubleClick}
          onDataChange={handleDataChange}
          refreshKey={refreshKey}
          emptyMessage={emptyMessage}
          searchableFields={searchableFields}
          rowClassName={combinedRowClassName}
          mobileCardRender={mobileCardRender}
          tableActions={tableActions}
          enableColumnManagement={enableColumnManagement}
          totalCount={totalCount}
          stickyActionColumn={stickyActionColumn}
          hiddenRowIds={hiddenRowIds}
          defaultSortField={defaultSortField}
          defaultSortOrder={defaultSortOrder}
          {...dataTableProps}
        />
      </div>

      {renderBelowTable}

      {/* Sayfa Alt Bilgi ve Buton Alanı (Footer: İptal ve Tamam) */}
      {!hideFooter && (
        <div className="base-selection-list-footer flex items-center justify-between p-12 mt-auto border-t border-subtle bg-surface">
          <div className="flex items-center gap-12 text-13 text-secondary">
            {effectiveIsMultiSelect && selectedCount > 0 ? (
              <span className="base-selection-count-badge">
                <Check size={13} />
                {t('auto_secili_kayit_sayisi', '{{count}} kayıt seçildi', { count: selectedCount })}
              </span>
            ) : (
              effectiveIsMultiSelect && (
                <span className="text-secondary text-12">
                  {t('auto_coklu_secim_ipucu', 'Çoklu seçim için CTRL / CONTROL tuşunu kullanabilirsiniz.')}
                </span>
              )
            )}
          </div>
          <div className="flex items-center gap-8 ml-auto">
            <button
              type="button"
              onClick={handleCancel}
              className="btn btn-secondary px-16 py-8 flex items-center gap-6 text-14"
            >
              <X size={16} />
              <span>{cancelButtonText || t('auto_iptal', 'İptal')}</span>
            </button>
            <button
              type="button"
              onClick={handleConfirmSelection}
              disabled={selectedCount === 0}
              className="btn btn-primary px-20 py-8 flex items-center gap-6 text-14"
            >
              <Check size={16} />
              <span>{confirmButtonText || t('common.ok', 'Tamam')}</span>
            </button>
          </div>
        </div>
      )}
    </BasePage>
  );
};

export default BaseSelectionList;
