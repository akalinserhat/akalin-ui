import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export interface PersistentTabItem {
  id: string | number;
}

export interface UsePersistentTabOptions {
  /** Mevcut sekmelerin listesi */
  tabs: PersistentTabItem[];
  /** Dışarıdan kontrollü aktif sekme ID'si */
  activeTabId?: string | number;
  /** Sekme değiştiğinde çağrılacak callback */
  onTabChange?: (tabId: string | number) => void;
  /** Varsayılan sekme ID'si (yoksa ilk sekme seçilir) */
  defaultTabId?: string | number;
  /** Sayfa/bileşen için benzersiz kimlik */
  pageId?: string;
  /** Özel sessionStorage anahtarı */
  storageKey?: string | null;
  /** URL query parametre adı (varsayılan: 'tab') */
  urlParamKey?: string;
  /** Sekme durumunun sessionStorage'da saklanıp saklanmayacağı (varsayılan: true) */
  persistTab?: boolean;
  /** Aktif sekmenin URL query parametresine yazılıp yazılmayacağı (varsayılan: true) */
  syncUrl?: boolean;
}

const findMatchingTabId = (
  candidate: string | number | null | undefined,
  tabs: PersistentTabItem[]
): string | number | undefined => {
  if (candidate === undefined || candidate === null || candidate === '') return undefined;
  const target = String(candidate);
  return tabs.find((t) => String(t.id) === target)?.id;
};

/**
 * Sekmeli sayfalarda (BaseCardPage, BaseDocumentPage vb.) aktif sekme durumunu
 * URL query parametresi (?tab=...) ve sessionStorage üzerinden kalıcı tutan hook.
 * Alt sayfalara gidilip geri dönüldüğünde veya sayfa yenilendiğinde kullanıcının
 * kaldığı sekmeye otomatik olarak dönmesini sağlar.
 */
export function usePersistentTab({
  tabs,
  activeTabId,
  onTabChange,
  defaultTabId,
  pageId,
  storageKey,
  urlParamKey = 'tab',
  persistTab = true,
  syncUrl = true
}: UsePersistentTabOptions) {
  const location = useLocation();
  const navigate = useNavigate();

  const isMultiTab = tabs.length > 1;
  const effectivePersist = persistTab && isMultiTab;
  const effectiveSyncUrl = syncUrl && isMultiTab;

  // Mount anındaki base pathname'i sabitle; alt rotalara geçerken key değişmesin
  const mountPathRef = useRef<string>(location.pathname.replace(/\/+$/, ''));
  const currentPathRef = useRef<string>(location.pathname.replace(/\/+$/, ''));
  useEffect(() => {
    currentPathRef.current = location.pathname.replace(/\/+$/, '');
  }, [location.pathname]);

  const resolvedStorageKey =
    storageKey !== undefined
      ? storageKey
      : pageId
        ? `akalin_tab_${pageId}_${mountPathRef.current || 'root'}`
        : `akalin_tab_${mountPathRef.current || 'root'}`;

  const readFromStorage = useCallback((): string | number | undefined => {
    if (!effectivePersist || !resolvedStorageKey) return undefined;
    try {
      const raw = sessionStorage.getItem(resolvedStorageKey);
      if (!raw) return undefined;
      return findMatchingTabId(raw, tabs);
    } catch {
      return undefined;
    }
  }, [effectivePersist, resolvedStorageKey, tabs]);

  const writeToStorage = useCallback(
    (tabId: string | number) => {
      if (!effectivePersist || !resolvedStorageKey) return;
      try {
        sessionStorage.setItem(resolvedStorageKey, String(tabId));
      } catch {
        // Storage erişim hatası yoksayılır
      }
    },
    [effectivePersist, resolvedStorageKey]
  );

  const clearStorage = useCallback(() => {
    if (!resolvedStorageKey) return;
    try {
      sessionStorage.removeItem(resolvedStorageKey);
    } catch {
      // Yoksayılır
    }
  }, [resolvedStorageKey]);

  const resolveInitialTab = useCallback((): string | number => {
    if (activeTabId !== undefined) {
      return activeTabId;
    }

    const fallbackId =
      findMatchingTabId(defaultTabId, tabs) ?? tabs[0]?.id ?? 'default';

    const state = location.state as Record<string, any> | null;
    if (state?.isNew || state?.clean || state?.resetTab || state?.resetStep) {
      clearStorage();
      return fallbackId;
    }

    // 1. React Router location.state
    if (state) {
      const stateCandidates = [state.activeTabId, state.tabId, state.tab];
      for (const candidate of stateCandidates) {
        const matched = findMatchingTabId(candidate, tabs);
        if (matched !== undefined) return matched;
      }
    }

    // 2. URL Query Parametresi (?tab=... veya ?activeTab=...)
    if (location.search) {
      try {
        const params = new URLSearchParams(location.search);
        const queryCandidates = [
          params.get(urlParamKey),
          params.get('tab'),
          params.get('activeTab')
        ];
        for (const candidate of queryCandidates) {
          const matched = findMatchingTabId(candidate, tabs);
          if (matched !== undefined) return matched;
        }
      } catch {
        // Yoksayılır
      }
    }

    // 3. sessionStorage
    const stored = readFromStorage();
    if (stored !== undefined) {
      return stored;
    }

    return fallbackId;
  }, [
    activeTabId,
    defaultTabId,
    tabs,
    location.state,
    location.search,
    urlParamKey,
    clearStorage,
    readFromStorage
  ]);

  const [internalActiveTabId, setInternalActiveTabId] = useState<string | number>(
    () => resolveInitialTab()
  );

  // Kontrollü prop değiştiğinde senkronize et
  useEffect(() => {
    if (activeTabId !== undefined) {
      setInternalActiveTabId(activeTabId);
      writeToStorage(activeTabId);
    }
  }, [activeTabId, writeToStorage]);

  // URL veya tabs değiştiğinde (ör. async tab yüklenmesi veya geri tuşu) senkronize et
  useEffect(() => {
    if (activeTabId !== undefined || !isMultiTab) return;
    if (location.search) {
      try {
        const params = new URLSearchParams(location.search);
        const urlTab = params.get(urlParamKey) || params.get('tab') || params.get('activeTab');
        const matched = findMatchingTabId(urlTab, tabs);
        if (matched !== undefined && String(matched) !== String(internalActiveTabId)) {
          setInternalActiveTabId(matched);
          writeToStorage(matched);
          return;
        }
      } catch {
        // Yoksayılır
      }
    }
    // Mevcut sekme artık tabs içinde yoksa ilk sekmeye veya storage'dakine düş
    const stillExists = findMatchingTabId(internalActiveTabId, tabs);
    if (stillExists === undefined && tabs.length > 0) {
      const next = resolveInitialTab();
      setInternalActiveTabId(next);
    }
  }, [location.search, tabs, activeTabId, isMultiTab, urlParamKey]);

  const syncUrlParam = useCallback(
    (tabId: string | number) => {
      if (!effectiveSyncUrl) return;
      try {
        const params = new URLSearchParams(location.search);
        if (params.get(urlParamKey) === String(tabId)) return;
        params.set(urlParamKey, String(tabId));
        navigate(
          { pathname: location.pathname, search: `?${params.toString()}` },
          { replace: true, state: location.state }
        );
      } catch {
        // Yoksayılır
      }
    },
    [effectiveSyncUrl, location.search, location.pathname, location.state, urlParamKey, navigate]
  );

  // İlk yüklemede storage'da kayıtlı sekme varsa URL'yi de güncelle
  useEffect(() => {
    if (!isMultiTab) return;
    writeToStorage(internalActiveTabId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sayfadan tamamen ayrılınca (alt rotaya değil) storage temizle
  const storageKeyRef = useRef(resolvedStorageKey);
  storageKeyRef.current = resolvedStorageKey;
  useEffect(() => {
    return () => {
      try {
        const basePath = mountPathRef.current;
        const destinationPath = window.location.pathname.replace(/\/+$/, '');
        const isSubRoute =
          basePath.length > 0 && destinationPath.startsWith(`${basePath}/`);
        const isSameBase = destinationPath === basePath;
        if (!isSubRoute && !isSameBase && storageKeyRef.current) {
          sessionStorage.removeItem(storageKeyRef.current);
        }
      } catch {
        // Yoksayılır
      }
    };
  }, []);

  const handleTabChange = useCallback(
    (id: string | number) => {
      if (activeTabId === undefined) {
        setInternalActiveTabId(id);
      }
      writeToStorage(id);
      syncUrlParam(id);
      if (onTabChange) {
        onTabChange(id);
      }
    },
    [activeTabId, writeToStorage, syncUrlParam, onTabChange]
  );

  const currentActiveTabId =
    activeTabId !== undefined ? activeTabId : internalActiveTabId;

  return {
    activeTabId: currentActiveTabId,
    handleTabChange,
    clearTabStorage: clearStorage
  };
}

export default usePersistentTab;
