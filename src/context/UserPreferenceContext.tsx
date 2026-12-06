import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

export interface UserPreferenceRecord {
  id?: number;
  sayfaKodu: string;
  bilesenKodu: string;
  ayarAnahtari: string;
  ayarJson: string;
}

export interface UserPreferenceUpsertPayload {
  sayfaKodu: string;
  bilesenKodu: string;
  ayarAnahtari: string;
  ayarJson: string;
}

export interface UserPreferenceAdapter {
  getBySayfa: (sayfaKodu: string) => Promise<UserPreferenceRecord[]>;
  upsert: (payload: UserPreferenceUpsertPayload) => Promise<void>;
  remove?: (sayfaKodu: string, bilesenKodu?: string, ayarAnahtari?: string) => Promise<void>;
}

const REGISTRY_KEY = '__AKALIN_UI_USER_PREFERENCE_STATE__';

interface GlobalPrefState {
  adapter: UserPreferenceAdapter | null;
  pageCache: Map<string, Record<string, any>>;
  inFlight: Map<string, Promise<Record<string, any>>>;
  debounceTimers: Map<string, ReturnType<typeof setTimeout>>;
}

const getGlobalState = (): GlobalPrefState => {
  const g = (typeof window !== 'undefined' ? window : globalThis) as any;
  if (!g[REGISTRY_KEY]) {
    g[REGISTRY_KEY] = {
      adapter: null,
      pageCache: new Map(),
      inFlight: new Map(),
      debounceTimers: new Map()
    };
  }
  return g[REGISTRY_KEY];
};

const makeEntryKey = (bilesenKodu: string, ayarAnahtari: string) => `${bilesenKodu}::${ayarAnahtari}`;

/**
 * Normalizes a URL path by stripping numeric IDs, GUIDs, and 'yeni'/'new' segments
 * so document preferences apply across all instances of a document type.
 */
export const normalizePreferencePath = (pathname?: string): string => {
  const raw = pathname || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const segments = raw
    .split('/')
    .filter(Boolean)
    .filter(seg => !/^\d+$/.test(seg) && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(seg) && seg !== 'yeni' && seg !== 'new');
  return '/' + segments.join('/');
};

export const registerUserPreferenceAdapter = (adapter: UserPreferenceAdapter | null) => {
  const state = getGlobalState();
  state.adapter = adapter;
  state.pageCache.clear();
  state.inFlight.clear();
};

export const clearUserPreferenceCache = (sayfaKodu?: string) => {
  const state = getGlobalState();
  if (sayfaKodu) {
    state.pageCache.delete(sayfaKodu);
    state.inFlight.delete(sayfaKodu);
  } else {
    state.pageCache.clear();
    state.inFlight.clear();
  }
};

export const getPagePreferences = async (sayfaKodu: string): Promise<Record<string, any>> => {
  if (!sayfaKodu) return {};
  const state = getGlobalState();
  if (!state.adapter) return {};

  if (state.pageCache.has(sayfaKodu)) {
    return state.pageCache.get(sayfaKodu)!;
  }

  if (state.inFlight.has(sayfaKodu)) {
    return state.inFlight.get(sayfaKodu)!;
  }

  const promise = state.adapter
    .getBySayfa(sayfaKodu)
    .then(items => {
      const map: Record<string, any> = {};
      if (Array.isArray(items)) {
        for (const item of items) {
          if (!item?.bilesenKodu) continue;
          const key = makeEntryKey(item.bilesenKodu, item.ayarAnahtari || 'default');
          try {
            map[key] = item.ayarJson ? JSON.parse(item.ayarJson) : {};
          } catch {
            map[key] = {};
          }
        }
      }
      state.pageCache.set(sayfaKodu, map);
      state.inFlight.delete(sayfaKodu);
      return map;
    })
    .catch(() => {
      state.inFlight.delete(sayfaKodu);
      return {};
    });

  state.inFlight.set(sayfaKodu, promise);
  return promise;
};

export const saveUserPreference = (
  sayfaKodu: string,
  bilesenKodu: string,
  ayarAnahtari: string,
  data: any,
  debounceMs = 450
) => {
  if (!sayfaKodu || !bilesenKodu) return;
  const state = getGlobalState();
  const entryKey = makeEntryKey(bilesenKodu, ayarAnahtari || 'default');

  const existingPage = state.pageCache.get(sayfaKodu) || {};
  state.pageCache.set(sayfaKodu, {
    ...existingPage,
    [entryKey]: data
  });

  if (!state.adapter) return;

  const timerKey = `${sayfaKodu}::${entryKey}`;
  const prevTimer = state.debounceTimers.get(timerKey);
  if (prevTimer) clearTimeout(prevTimer);

  const timer = setTimeout(() => {
    state.debounceTimers.delete(timerKey);
    const currentAdapter = getGlobalState().adapter;
    if (!currentAdapter) return;
    try {
      const ayarJson = JSON.stringify(data ?? {});
      currentAdapter.upsert({
        sayfaKodu,
        bilesenKodu,
        ayarAnahtari: ayarAnahtari || 'default',
        ayarJson
      }).catch(() => {});
    } catch {
      // ignore serialization errors
    }
  }, debounceMs);

  state.debounceTimers.set(timerKey, timer);
};

export const removeUserPreference = async (
  sayfaKodu: string,
  bilesenKodu?: string,
  ayarAnahtari?: string
) => {
  if (!sayfaKodu) return;
  const state = getGlobalState();
  if (!bilesenKodu) {
    state.pageCache.delete(sayfaKodu);
  } else {
    const existing = state.pageCache.get(sayfaKodu);
    if (existing) {
      const next = { ...existing };
      if (ayarAnahtari) {
        delete next[makeEntryKey(bilesenKodu, ayarAnahtari)];
      } else {
        Object.keys(next).forEach(k => {
          if (k.startsWith(`${bilesenKodu}::`)) delete next[k];
        });
      }
      state.pageCache.set(sayfaKodu, next);
    }
  }
  if (state.adapter?.remove) {
    await state.adapter.remove(sayfaKodu, bilesenKodu, ayarAnahtari).catch(() => {});
  }
};

interface PagePreferenceContextValue {
  sayfaKodu: string;
}

const PagePreferenceContext = createContext<PagePreferenceContextValue | null>(null);

export const PagePreferenceProvider: React.FC<{
  sayfaKodu: string;
  children: React.ReactNode;
}> = ({ sayfaKodu, children }) => {
  return (
    <PagePreferenceContext.Provider value={{ sayfaKodu }}>
      {children}
    </PagePreferenceContext.Provider>
  );
};

export const usePagePreferenceCode = (explicitSayfaKodu?: string): string => {
  const ctx = useContext(PagePreferenceContext);
  if (explicitSayfaKodu) return explicitSayfaKodu;
  if (ctx?.sayfaKodu) return ctx.sayfaKodu;
  return normalizePreferencePath();
};

export interface UseUserPreferenceOptions {
  sayfaKodu?: string;
  debounceMs?: number;
  enabled?: boolean;
}

export function useUserPreference<T>(
  bilesenKodu: string,
  ayarAnahtari: string = 'default',
  defaultValue: T,
  options: UseUserPreferenceOptions = {}
): {
  value: T;
  setValue: (next: T | ((prev: T) => T)) => void;
  loaded: boolean;
  reset: () => void;
  sayfaKodu: string;
} {
  const { debounceMs = 450, enabled = true } = options;
  const sayfaKodu = usePagePreferenceCode(options.sayfaKodu);
  const [value, setValueState] = useState<T>(defaultValue);
  const [loaded, setLoaded] = useState(false);
  const defaultRef = useRef(defaultValue);
  defaultRef.current = defaultValue;

  useEffect(() => {
    if (!enabled || !sayfaKodu || !bilesenKodu) {
      setLoaded(true);
      return;
    }

    let active = true;
    getPagePreferences(sayfaKodu).then(map => {
      if (!active) return;
      const entryKey = makeEntryKey(bilesenKodu, ayarAnahtari);
      if (map && Object.prototype.hasOwnProperty.call(map, entryKey)) {
        setValueState(map[entryKey] as T);
      }
      setLoaded(true);
    });

    return () => {
      active = false;
    };
  }, [sayfaKodu, bilesenKodu, ayarAnahtari, enabled]);

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValueState(prev => {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        if (enabled && sayfaKodu && bilesenKodu) {
          saveUserPreference(sayfaKodu, bilesenKodu, ayarAnahtari, resolved, debounceMs);
        }
        return resolved;
      });
    },
    [sayfaKodu, bilesenKodu, ayarAnahtari, debounceMs, enabled]
  );

  const reset = useCallback(() => {
    setValueState(defaultRef.current);
    if (enabled && sayfaKodu && bilesenKodu) {
      removeUserPreference(sayfaKodu, bilesenKodu, ayarAnahtari);
    }
  }, [sayfaKodu, bilesenKodu, ayarAnahtari, enabled]);

  return { value, setValue, loaded, reset, sayfaKodu };
}
