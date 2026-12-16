/**
 * Akalin UI - Premium & Responsive DataTable Bileşeni
 * Gelişmiş veri listeleme, sıralama, arama, sayfalama, sütun yönetimi (Drag & Drop)
 * ve dar ekranlarda kırılmayı / alt satıra kaymayı önleyen korumalı yatay kaydırma ile akıllı mobil kart görünümü sunar.
 */
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { ChevronUp, ChevronDown, ChevronRight, Loader2, Search, GripVertical, MoreVertical, ArrowUp, ArrowDown } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { usePagePreferenceCode, getPagePreferences, saveUserPreference } from '../../context/UserPreferenceContext';
import TutarView from '../customs/view/TutarView';
import ActionMenu, { ActionMenuItem } from '../menu/ActionMenu';

export interface Column<T = any> {
  id?: string;
  header?: React.ReactNode;
  accessor?: string;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
  width?: string | number;
  minWidth?: string | number;
  maxWidth?: string | number;
  style?: React.CSSProperties;
  cellStyle?: React.CSSProperties;
  resizable?: boolean;
  type?: 'currency';
  currencyField?: string;
  currencySymbol?: string;
  render?: (item: T, index: number, tableActions: any) => React.ReactNode;
}

export interface FetchDataArgs {
  page: number;
  pageSize: number;
  sortField: string | null;
  sortOrder: string;
  aramaData: any;
}

export interface DataTableGroup<T = any> {
  key: string;
  items: T[];
  meta?: any;
}

export interface DataTableProps<T> {
  columns?: Column<T>[];
  fetchData?: (args: FetchDataArgs) => Promise<{ data?: T[]; items?: T[]; veriler?: T[]; totalCount?: number; total?: number; toplam?: number } | T[]>;
  data?: T[];
  loading?: boolean;
  pageSize?: number;
  keyExtractor?: (item: T) => string | number;
  onRowClick?: (item: T, e: React.MouseEvent) => void;
  onRowDoubleClick?: (item: T, e: React.MouseEvent) => void;
  onDataChange?: (data: T[]) => void;
  refreshKey?: number;
  emptyMessage?: string;
  searchableFields?: any[];
  searchState?: any;
  rowClassName?: (item: T, index: number) => string;
  mobileCardRender?: (item: T, index: number, tableActions: any) => React.ReactNode;
  tableActions?: any;
  enableColumnManagement?: boolean;
  enableColumnResize?: boolean;
  preferenceKey?: string;
  persistPreferences?: boolean;
  totalCount?: number;
  stickyActionColumn?: boolean;
  hiddenRowIds?: (string | number)[];
  defaultSortField?: string;
  defaultSortOrder?: 'asc' | 'desc';
  enableRowReorder?: boolean;
  onRowReorder?: (newData: T[], fromIndex: number, toIndex: number) => void;
  showRowOrderButtons?: boolean;
  showRowIndex?: boolean;
  enableTreeView?: boolean;
  childrenField?: string;
  defaultExpandAll?: boolean;
  expandedRowIds?: (string | number)[];
  onExpandedRowsChange?: (expandedIds: (string | number)[]) => void;
  treeColumnId?: string;
  /** Satırları gruplamak için grup anahtarı (ve isteğe bağlı meta verisi) döndürür */
  groupBy?: (item: T) => { key: string; meta?: any } | string;
  /** Gruplar arası sıralama karşılaştırıcısı */
  groupSortCompare?: (a: DataTableGroup<T>, b: DataTableGroup<T>) => number;
  /** Grup başlık satırı içeriğini özel olarak render eder */
  renderGroupHeader?: (
    group: DataTableGroup<T>,
    controls: { isExpanded: boolean; toggle: () => void }
  ) => React.ReactNode;
  /** Gruplar varsayılan olarak açık mı gelsin? (Varsayılan: true) */
  defaultGroupsExpanded?: boolean;
  /** Tablo kapsayıcısı için minimum yükseklik (ör. 240 veya '240px') */
  minHeight?: number | string;
  /** Tablo kapsayıcısı için maksimum yükseklik (ör. 500 veya '500px'); aşıldığında tablo içinde scroll oluşur */
  maxHeight?: number | string;
  /** Tablo sütunlarını sayfa/kapsayıcı genişliğine sığdırmaya zorlar (table-layout: fixed) */
  fitColumns?: boolean;
}

const extractItemsAndTotal = <T,>(res: any): { items: T[]; totalCount?: number } => {
  if (!res) return { items: [] };
  if (Array.isArray(res)) return { items: res, totalCount: res.length };
  const items = res.data || res.items || res.veriler || res.Items || [];
  const totalCount = res.totalCount ?? res.total ?? res.toplam ?? res.TotalCount;
  return { items: Array.isArray(items) ? items : [], totalCount };
};

const DataTable = <T extends Record<string, any>>({
  columns = [],
  fetchData,
  data: propData,
  loading: propLoading,
  pageSize = 50,
  keyExtractor = (item: T) => item.id || '',
  onRowClick,
  onRowDoubleClick,
  onDataChange,
  refreshKey = 0,
  emptyMessage = 'Kayıt bulunamadı.',
  searchableFields = [],
  searchState,
  rowClassName = () => '',
  mobileCardRender,
  tableActions = {},
  enableColumnManagement = false,
  enableColumnResize = true,
  preferenceKey,
  fitColumns = false,
  persistPreferences = true,
  totalCount: propTotalCount,
  stickyActionColumn = false,
  hiddenRowIds = [],
  defaultSortField,
  defaultSortOrder,
  enableRowReorder = false,
  onRowReorder,
  showRowOrderButtons = false,
  showRowIndex = false,
  enableTreeView = false,
  childrenField = 'children',
  defaultExpandAll = true,
  expandedRowIds: propExpandedRowIds,
  onExpandedRowsChange,
  treeColumnId,
  groupBy,
  groupSortCompare,
  renderGroupHeader,
  defaultGroupsExpanded = true,
  minHeight,
  maxHeight
}: DataTableProps<T>) => {
  const { t } = useTranslation();
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  const getInitialAramaData = useCallback(() => {
    if (searchState) return searchState;
    const globalSearchState = typeof window !== 'undefined' ? (window as any).__GLOBAL_SEARCH_STATE__ : null;
    if (!globalSearchState || (typeof window !== 'undefined' && globalSearchState.pathname !== window.location.pathname) || (!globalSearchState.searchTerm && (!globalSearchState.selectedFilterTypes || globalSearchState.selectedFilterTypes.length === 0) && !globalSearchState.startDate && !globalSearchState.endDate && !globalSearchState.value)) {
      return { type: 'Tumu', value: '', startDate: '', endDate: '' };
    }

    if (globalSearchState.value !== undefined && globalSearchState.type !== undefined) {
      return globalSearchState;
    }

    const filterIds = globalSearchState.selectedFilterTypes && globalSearchState.selectedFilterTypes.length > 0
      ? globalSearchState.selectedFilterTypes.filter((f: any) => f.id !== 'Tumu' && f.id !== 'All').map((f: any) => f.id)
      : [];

    const typeIds = filterIds.length > 0 ? filterIds : [(globalSearchState.activeSearchType?.id || 'Tumu')];
    const primaryType = filterIds.length > 0
      ? (filterIds.length === 1 ? filterIds[0] : filterIds.join(','))
      : (globalSearchState.activeSearchType?.id || 'Tumu');

    return {
      type: primaryType,
      types: typeIds,
      searchType: globalSearchState.activeSearchType?.id || 'Tumu',
      activeSearchType: globalSearchState.activeSearchType,
      filterTypes: filterIds,
      selectedFilterTypes: globalSearchState.selectedFilterTypes || [],
      selectedTypes: globalSearchState.selectedTypes || [],
      value: globalSearchState.searchTerm || '',
      displayValue: globalSearchState.displayValue || globalSearchState.searchTerm || '',
      startDate: globalSearchState.startDate || '',
      endDate: globalSearchState.endDate || ''
    };
  }, [searchState]);

  const [aramaData, setAramaData] = useState(getInitialAramaData);

  useEffect(() => {
    const handleGlobalSearch = (e: any) => {
      setAramaData(e.detail || { type: 'Tumu', value: '', startDate: '', endDate: '' });
    };
    const handleResize = () => setIsMobile(window.innerWidth <= 768);

    window.addEventListener('global-search', handleGlobalSearch);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('global-search', handleGlobalSearch);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    if (searchState) {
      setAramaData(searchState);
    }
  }, [searchState]);

  const searchableFieldsJson = JSON.stringify(searchableFields || []);
  useEffect(() => {
    if (searchableFields && searchableFields.length > 0) {
      window.dispatchEvent(new CustomEvent('register-search-fields', { detail: searchableFields }));
    }
    return () => {
      window.dispatchEvent(new CustomEvent('register-search-fields', { detail: [] }));
    };
  }, [searchableFieldsJson]);

  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [totalCountState, setTotalCountState] = useState<number | undefined>(propTotalCount);
  const [clientRenderCount, setClientRenderCount] = useState<number>(pageSize);

  const autoDateCol = columns.find(col => {
    const key = (col.accessor || col.id || '').toLowerCase();
    return col.sortable && ['tarih', 'vadetarihi', 'harekettarihi', 'olusturulmatarihi', 'kayittarihi'].includes(key);
  });
  const initialSortField = defaultSortField || (autoDateCol ? (autoDateCol.accessor || autoDateCol.id || null) : null);
  const initialSortOrder = defaultSortOrder || 'desc';

  const [sortField, setSortField] = useState<string | null>(initialSortField);
  const [sortOrder, setSortOrder] = useState<string>(initialSortOrder);

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const pageRef = useRef(1);
  const activeFetchIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Column Management States
  const allColumnIds = useMemo(() => 
    columns.map((col, idx) => col.id || col.accessor || idx.toString()),
    [columns]
  );

  const [visibleColumns, setVisibleColumns] = useState<string[]>(allColumnIds);
  const [columnOrder, setColumnOrder] = useState<string[]>(allColumnIds);
  const [draggedColId, setDraggedColId] = useState<string | null>(null);
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [resizingColId, setResizingColId] = useState<string | null>(null);
  const justResizedRef = useRef(false);
  const resizeCleanupRef = useRef<(() => void) | null>(null);
  const sayfaKodu = usePagePreferenceCode();
  const prefComponentKey = preferenceKey || 'DataTable';
  const userModifiedPrefRef = useRef(false);

  useEffect(() => {
    if (!persistPreferences || !sayfaKodu) return;
    let active = true;
    getPagePreferences(sayfaKodu).then(map => {
      if (!active || userModifiedPrefRef.current) return;
      const saved = map?.[`${prefComponentKey}::default`];
      if (!saved || typeof saved !== 'object') return;

      if (saved.columnWidths && typeof saved.columnWidths === 'object') {
        setColumnWidths(saved.columnWidths);
      }
      if (Array.isArray(saved.columnOrder) && saved.columnOrder.length > 0) {
        setColumnOrder(prev => {
          const validSaved = saved.columnOrder.filter((id: string) => prev.includes(id));
          const added = prev.filter(id => !validSaved.includes(id));
          return [...validSaved, ...added];
        });
      }
      if (Array.isArray(saved.visibleColumns) && saved.visibleColumns.length > 0) {
        setVisibleColumns(prev => {
          const validSaved = saved.visibleColumns.filter((id: string) => prev.includes(id));
          return validSaved.length > 0 ? validSaved : prev;
        });
      }
    });
    return () => { active = false; };
  }, [persistPreferences, sayfaKodu, prefComponentKey]);

  useEffect(() => {
    if (!persistPreferences || !sayfaKodu || !userModifiedPrefRef.current) return;
    saveUserPreference(sayfaKodu, prefComponentKey, 'default', {
      columnWidths,
      columnOrder,
      visibleColumns
    });
  }, [persistPreferences, sayfaKodu, prefComponentKey, columnWidths, columnOrder, visibleColumns]);

  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
    };
  }, []);

  const parseMinWidthPx = (minWidth?: string | number) => {
    if (typeof minWidth === 'number') return Math.max(48, minWidth);
    if (typeof minWidth === 'string' && minWidth.endsWith('px')) {
      return Math.max(48, parseFloat(minWidth) || 48);
    }
    return 48;
  };

  const handleColumnResizeStart = useCallback((
    e: React.MouseEvent,
    colId: string,
    minWidth?: string | number,
    neighbor?: { id: string; minWidth?: string | number }
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const thElement = (e.currentTarget as HTMLElement).closest('th');
    if (!thElement) return;

    const startX = e.clientX;
    const startWidth = thElement.getBoundingClientRect().width;
    const parsedMinWidth = parseMinWidthPx(minWidth);

    const nextThElement = neighbor ? (thElement.nextElementSibling as HTMLElement | null) : null;
    const hasNeighbor = Boolean(neighbor && nextThElement && nextThElement.tagName === 'TH');
    const nextStartWidth = hasNeighbor && nextThElement ? nextThElement.getBoundingClientRect().width : 0;
    const nextParsedMinWidth = hasNeighbor && neighbor ? parseMinWidthPx(neighbor.minWidth) : 48;
    const totalPairWidth = startWidth + nextStartWidth;

    setResizingColId(colId);
    justResizedRef.current = true;
    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (moveEvent: MouseEvent) => {
      const rawDelta = moveEvent.clientX - startX;

      if (hasNeighbor && neighbor) {
        const minDelta = parsedMinWidth - startWidth;
        const maxDelta = nextStartWidth - nextParsedMinWidth;
        const clampedDelta = Math.max(minDelta, Math.min(maxDelta, rawDelta));
        const nextWidth = Math.round(startWidth + clampedDelta);
        const nextNeighborWidth = Math.max(nextParsedMinWidth, Math.round(totalPairWidth - nextWidth));

        setColumnWidths(prev => {
          if (prev[colId] === nextWidth && prev[neighbor.id] === nextNeighborWidth) return prev;
          userModifiedPrefRef.current = true;
          return {
            ...prev,
            [colId]: nextWidth,
            [neighbor.id]: nextNeighborWidth
          };
        });
      } else {
        const nextWidth = Math.round(Math.max(parsedMinWidth, startWidth + rawDelta));
        setColumnWidths(prev => {
          if (prev[colId] === nextWidth) return prev;
          userModifiedPrefRef.current = true;
          return { ...prev, [colId]: nextWidth };
        });
      }
    };

    const cleanup = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      setResizingColId(null);
      resizeCleanupRef.current = null;
      setTimeout(() => {
        justResizedRef.current = false;
      }, 0);
    };

    const onMouseUp = () => {
      cleanup();
    };

    resizeCleanupRef.current?.();
    resizeCleanupRef.current = cleanup;
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, []);

  useEffect(() => {
    const currentIds = columns.map((col, idx) => col.id || col.accessor || idx.toString());
    if (currentIds.length === 0) return;

    setColumnOrder(prev => {
      if (!prev || prev.length === 0) return currentIds;
      const validPrev = prev.filter(id => currentIds.includes(id));
      const added = currentIds.filter(id => !prev.includes(id));
      const next = [...validPrev, ...added];
      return next.length > 0 ? next : currentIds;
    });

    setVisibleColumns(prev => {
      if (!prev || prev.length === 0) return currentIds;
      const validPrev = prev.filter(id => currentIds.includes(id));
      const added = currentIds.filter(id => !prev.includes(id));
      const next = [...validPrev, ...added];
      return next.length > 0 ? next : currentIds;
    });
  }, [columns]);

  const activeColumns = useMemo(() => {
    const currentIds = columns.map((col, idx) => col.id || col.accessor || idx.toString());
    if (currentIds.length === 0) return [];

    // An action column (three-dot menu) is operational and must NEVER be hidden by column management
    const isActionCol = (c: Column<T>, id: string) => {
      return id === 'actions' || id === 'action' || id === 'islemler' || id === 'islem' ||
             c.id === 'actions' || c.id === 'action' || c.accessor === 'actions' || c.accessor === 'action' ||
             c.id === 'islemler' || c.id === 'islem' || !c.header;
    };

    const unconfiguredIds = enableColumnManagement
      ? currentIds.filter(id => !columnOrder.includes(id))
      : [];

    const effectiveOrder = enableColumnManagement
      ? [
          ...columnOrder.filter(id => currentIds.includes(id)),
          ...unconfiguredIds
        ]
      : currentIds;

    const effectiveVisible = new Set([
      ...visibleColumns.filter(id => currentIds.includes(id)),
      ...unconfiguredIds,
      ...columns.filter((c, idx) => isActionCol(c, c.id || c.accessor || idx.toString())).map((c, idx) => c.id || c.accessor || idx.toString())
    ]);

    const ordered = effectiveOrder
      .filter(id => effectiveVisible.has(id))
      .map(id => {
        const col = columns.find((c, idx) => (c.id || c.accessor || idx.toString()) === id);
        return col ? { col, id } : null;
      })
      .filter((item): item is { col: Column<T>; id: string } => item !== null);

    // If for any reason ordered is empty or dropped all columns, safely fallback to all columns
    if (ordered.length === 0) {
      return columns.map((col, idx) => ({ col, id: col.id || col.accessor || idx.toString() }));
    }

    return ordered;
  }, [enableColumnManagement, columns, columnOrder, visibleColumns]);

  // Calculate total minimum width from columns so table can scroll horizontally on narrow screens without shrinking below minWidth
  const tableMinWidth = useMemo(() => {
    let total = 0;
    let hasExplicitWidth = false;
    for (const { col, id } of activeColumns) {
      const isAction = id === 'actions' || id === 'action' || id === 'islemler' || id === 'islem' || col.id === 'actions';
      const resizedWidth = enableColumnResize ? columnWidths[id] : undefined;
      if (resizedWidth !== undefined) {
        total += resizedWidth;
        hasExplicitWidth = true;
        continue;
      }

      const mw = col.style?.minWidth || col.minWidth;
      const w = col.style?.width || col.width;

      if (typeof mw === 'number') {
        total += mw;
        hasExplicitWidth = true;
      } else if (typeof mw === 'string' && mw.endsWith('px')) {
        total += parseFloat(mw) || 0;
        hasExplicitWidth = true;
      } else if (typeof w === 'number') {
        total += w;
        hasExplicitWidth = true;
      } else if (typeof w === 'string' && w.endsWith('px')) {
        total += parseFloat(w) || 0;
        hasExplicitWidth = true;
      } else if (isAction) {
        total += 60;
        hasExplicitWidth = true;
      } else {
        total += 100;
      }
    }
    return hasExplicitWidth && total > 0 ? `${total}px` : '100%';
  }, [activeColumns, enableColumnResize, columnWidths]);


  const toggleColumn = (id: string) => {
    userModifiedPrefRef.current = true;
    setVisibleColumns(prev => 
      prev.includes(id) 
        ? (prev.length > 1 ? prev.filter(c => c !== id) : prev) 
        : [...prev, id]
    );
  };

  const columnVisibilityActions = useMemo<ActionMenuItem[]>(() => {
    const headerEntries = columns
      .map((col, idx) => ({ col, idx }))
      .filter(({ col }) => Boolean(col.header));

    const visibleHeaderCount = headerEntries.filter(({ col, idx }) => {
      const colId = col.id || col.accessor || idx.toString();
      return visibleColumns.includes(colId);
    }).length;

    return headerEntries.map(({ col, idx }) => {
      const colId = col.id || col.accessor || idx.toString();
      const isVisible = visibleColumns.includes(colId);
      const isLastVisible = isVisible && visibleHeaderCount <= 1;

      return {
        custom: (
          <label
            className="spreadsheet-column-menu-item"
            style={{ width: '100%', margin: 0, opacity: isLastVisible ? 0.6 : 1 }}
            onClick={(e) => e.stopPropagation()}
          >
            <input
              type="checkbox"
              checked={isVisible}
              disabled={isLastVisible}
              onChange={() => toggleColumn(colId)}
            />
            <span>{col.header}</span>
          </label>
        )
      };
    });
  }, [columns, visibleColumns]);

  // Initial Fetch & Reset on Dependency Changes
  useEffect(() => {
    if (propData !== undefined) {
      setData(propData);
      setLoading(propLoading ?? false);
      setClientRenderCount(pageSize);
      setHasMore(propData.length > pageSize);
      setTotalCountState(propData.length);
      return;
    }

    if (!fetchData) return;

    const fetchId = ++activeFetchIdRef.current;
    setLoading(true);
    setPage(1);
    pageRef.current = 1;
    setHasMore(true);

    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }

    fetchData({ page: 1, pageSize, sortField, sortOrder, aramaData })
      .then(res => {
        if (!isMountedRef.current || fetchId !== activeFetchIdRef.current) return;
        const { items: newItems, totalCount: total } = extractItemsAndTotal<T>(res);
        setData(newItems);
        setTotalCountState(total);
        if (onDataChange) onDataChange(newItems);
        if (newItems.length === 0 || newItems.length < pageSize) {
          setHasMore(false);
        } else if (total !== undefined) {
          setHasMore(newItems.length < total);
        } else {
          setHasMore(true);
        }
      })
      .catch(err => {
        if (!isMountedRef.current || fetchId !== activeFetchIdRef.current) return;
        console.error('DataTable fetch error:', err);
      })
      .finally(() => {
        if (isMountedRef.current && fetchId === activeFetchIdRef.current) {
          setLoading(false);
        }
      });
  }, [fetchData, propData, propLoading, pageSize, sortField, sortOrder, aramaData, refreshKey]);

  // Infinite Scroll Trigger
  const loadMoreData = useCallback(() => {
    if (loading || loadingMore || !hasMore || loadingRef.current) return;

    if (propData !== undefined) {
      if (clientRenderCount < propData.length) {
        const nextCount = clientRenderCount + pageSize;
        setClientRenderCount(nextCount);
        setHasMore(nextCount < propData.length);
      } else {
        setHasMore(false);
      }
      return;
    }

    if (!fetchData) return;

    loadingRef.current = true;
    setLoadingMore(true);
    const nextPage = pageRef.current + 1;

    fetchData({ page: nextPage, pageSize, sortField, sortOrder, aramaData })
      .then(res => {
        const { items: newItems, totalCount: total } = extractItemsAndTotal<T>(res);
        if (total !== undefined) {
          setTotalCountState(total);
        }
        setData(prev => {
          const updated = [...prev, ...newItems];
          if (onDataChange) onDataChange(updated);
          const effectiveTotal = total ?? totalCountState;
          if (newItems.length === 0 || newItems.length < pageSize) {
            setHasMore(false);
          } else if (effectiveTotal !== undefined) {
            setHasMore(updated.length < effectiveTotal);
          } else {
            setHasMore(true);
          }
          return updated;
        });
        pageRef.current = nextPage;
        setPage(nextPage);
      })
      .catch(err => {
        console.error('DataTable load more error:', err);
      })
      .finally(() => {
        setLoadingMore(false);
        loadingRef.current = false;
      });
  }, [loading, loadingMore, hasMore, pageSize, sortField, sortOrder, aramaData, fetchData, onDataChange, propData, clientRenderCount, totalCountState]);

  const loadMoreDataRef = useRef(loadMoreData);
  useEffect(() => {
    loadMoreDataRef.current = loadMoreData;
  });

  // Scroll Container Detection & IntersectionObserver
  useEffect(() => {
    if (loading || !hasMore) return;

    const getScrollParent = (node: HTMLElement | null): HTMLElement | Window => {
      let current = node?.parentElement;
      while (current) {
        const style = window.getComputedStyle(current);
        if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
          return current;
        }
        current = current.parentElement;
      }
      return window;
    };

    const scrollParent = getScrollParent(observerRef.current);

    const checkAndLoadMore = () => {
      if (loading || loadingMore || !hasMore || loadingRef.current) return;
      if (scrollParent === window) {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const scrollHeight = document.documentElement.scrollHeight;
        const clientHeight = window.innerHeight;
        if (scrollHeight - scrollTop - clientHeight < 300) {
          loadMoreDataRef.current();
        }
      } else {
        const el = scrollParent as HTMLElement;
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 300) {
          loadMoreDataRef.current();
        }
      }
    };

    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          checkAndLoadMore();
          ticking = false;
        });
        ticking = true;
      }
    };

    const target = scrollParent === window ? window : scrollParent;
    target.addEventListener('scroll', handleScroll, { passive: true });

    let observer: IntersectionObserver | null = null;
    if (observerRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) {
            loadMoreDataRef.current();
          }
        },
        {
          root: scrollParent === window ? null : (scrollParent as Element),
          threshold: 0.05,
          rootMargin: '200px'
        }
      );
      observer.observe(observerRef.current);
    }

    return () => {
      target.removeEventListener('scroll', handleScroll);
      if (observer) observer.disconnect();
    };
  }, [loading, hasMore, isMobile, data.length]);

  const renderSentinel = () => {
    if (loading || displayData.length === 0) return null;
    return (
      <div
        ref={observerRef}
        style={{
          minHeight: '56px',
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          position: 'sticky',
          left: 0,
          width: '100%'
        }}
      >
        {loadingMore && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'var(--bg-secondary)', padding: '8px 16px', borderRadius: '20px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
            <Loader2 className="spinner" size={18} color="var(--accent-primary)" />
            <span style={{ fontSize: '13px', fontWeight: '500' }}>{t('auto_daha_fazla_yukleniyo_935c', 'Daha fazla yükleniyor...')}</span>
          </div>
        )}
        {!hasMore && !loadingMore && (
          <span style={{ fontSize: '13px', opacity: 0.6, fontWeight: '500' }}>
            {totalCountState !== undefined
              ? t('auto_toplam_kayit_gosterildi', 'Toplam {{count}} kayıt listelendi.', { count: Math.max(0, totalCountState - (hiddenRowIds?.length || 0)) })
              : t('auto_tum_kayitlar_yuklend_ad5e', 'Tüm kayıtlar yüklendi.')}
          </span>
        )}
      </div>
    );
  };

  const filteredData = useMemo(() => {
    if (!hiddenRowIds || hiddenRowIds.length === 0) return data;
    const hiddenSet = new Set(hiddenRowIds.map(String));
    return data.filter(item => !hiddenSet.has(String(keyExtractor(item))));
  }, [data, hiddenRowIds, keyExtractor]);

  const sortedData = useMemo(() => {
    if (!sortField) return filteredData;

    return [...filteredData].sort((a: any, b: any) => {
      const getVal = (item: any, field: string) => {
        if (!item || !field) return null;
        if (field.includes('.')) {
          return field.split('.').reduce((acc, part) => {
            if (!acc) return null;
            if (acc[part] !== undefined) return acc[part];
            const pascal = part.charAt(0).toUpperCase() + part.slice(1);
            if (acc[pascal] !== undefined) return acc[pascal];
            const lower = part.charAt(0).toLowerCase() + part.slice(1);
            return acc[lower];
          }, item);
        }
        if (item[field] !== undefined) return item[field];
        const pascal = field.charAt(0).toUpperCase() + field.slice(1);
        if (item[pascal] !== undefined) return item[pascal];
        const lower = field.charAt(0).toLowerCase() + field.slice(1);
        if (item[lower] !== undefined) return item[lower];
        return null;
      };

      const valA = getVal(a, sortField);
      const valB = getVal(b, sortField);

      if (valA === valB) return 0;
      if (valA === null || valA === undefined || valA === '') return 1;
      if (valB === null || valB === undefined || valB === '') return -1;

      let comparison = 0;
      if (typeof valA === 'boolean' || typeof valB === 'boolean') {
        const boolA = Boolean(valA);
        const boolB = Boolean(valB);
        comparison = boolA === boolB ? 0 : (boolA ? -1 : 1);
      } else {
        const numA = Number(valA);
        const numB = Number(valB);
        const isNumA = !isNaN(numA) && typeof valA !== 'boolean' && String(valA).trim() !== '';
        const isNumB = !isNaN(numB) && typeof valB !== 'boolean' && String(valB).trim() !== '';

        if (isNumA && isNumB) {
          comparison = numA - numB;
        } else if (valA instanceof Date && valB instanceof Date) {
          comparison = valA.getTime() - valB.getTime();
        } else {
          comparison = String(valA).localeCompare(String(valB), 'tr', { numeric: true, sensitivity: 'base' });
        }
      }

      return sortOrder === 'desc' ? -comparison : comparison;
    });
  }, [filteredData, sortField, sortOrder]);

  const displayData = propData !== undefined ? sortedData.slice(0, clientRenderCount) : sortedData;

  // ─── TREE VIEW (AĞAÇ GÖRÜNÜMÜ) MİMARİSİ ─────────────────────────────────
  const [internalExpandedRowIds, setInternalExpandedRowIds] = useState<Set<string | number>>(() => new Set());
  const [isTreeInitialized, setIsTreeInitialized] = useState(false);

  // Controlled vs uncontrolled expanded ids
  const expandedSet = useMemo(() => {
    if (propExpandedRowIds !== undefined) {
      return new Set(propExpandedRowIds);
    }
    return internalExpandedRowIds;
  }, [propExpandedRowIds, internalExpandedRowIds]);

  const toggleRowExpand = useCallback((rowId: string | number) => {
    const nextSet = new Set(expandedSet);
    if (nextSet.has(rowId)) {
      nextSet.delete(rowId);
    } else {
      nextSet.add(rowId);
    }
    if (propExpandedRowIds === undefined) {
      setInternalExpandedRowIds(nextSet);
    }
    if (onExpandedRowsChange) {
      onExpandedRowsChange(Array.from(nextSet));
    }
  }, [expandedSet, propExpandedRowIds, onExpandedRowsChange]);

  // defaultExpandAll: İlk veri geldiğinde tüm ebeveynleri açık yap
  useEffect(() => {
    if (!enableTreeView || !defaultExpandAll || isTreeInitialized) return;
    if (displayData.length === 0) return;

    const allParentIds: (string | number)[] = [];
    const collectParentIds = (items: T[]) => {
      for (const item of items) {
        const id = keyExtractor(item);
        const children = (item as any)[childrenField];
        if (Array.isArray(children) && children.length > 0) {
          if (id) allParentIds.push(id);
          collectParentIds(children);
        }
      }
    };
    collectParentIds(displayData);
    if (allParentIds.length > 0) {
      setInternalExpandedRowIds(new Set(allParentIds));
    }
    setIsTreeInitialized(true);
  }, [enableTreeView, defaultExpandAll, isTreeInitialized, displayData, childrenField, keyExtractor]);

  const effectiveTreeColId = useMemo(() => {
    if (!enableTreeView) return null;
    if (treeColumnId) return treeColumnId;
    const firstDataCol = activeColumns.find(({ col }) => {
      const isAction = col.id === 'actions' || col.id === 'action' || col.accessor === 'actions' || col.id === 'islemler' || col.id === 'islem' || col.accessor === 'islemler' || col.accessor === 'islem';
      return !isAction;
    });
    return firstDataCol ? firstDataCol.id : (activeColumns[0]?.id || null);
  }, [enableTreeView, treeColumnId, activeColumns]);

  interface FlatTreeItem<ItemType> {
    item: ItemType;
    flatIndex: number;
    depth: number;
    hasChildren: boolean;
    isExpanded: boolean;
    rowKey: string | number;
  }

  const flattenedRows: FlatTreeItem<T>[] = useMemo(() => {
    if (!enableTreeView) {
      const seen = new Set<string | number>();
      return displayData.map((item, index) => {
        const rawKey = keyExtractor(item);
        let rKey: string | number = rawKey !== undefined && rawKey !== null && rawKey !== '' ? rawKey : index;
        if (seen.has(rKey)) {
          rKey = `${rKey}_${index}`;
        }
        seen.add(rKey);
        return {
          item,
          flatIndex: index,
          depth: 0,
          hasChildren: false,
          isExpanded: false,
          rowKey: rKey
        };
      });
    }

    const result: FlatTreeItem<T>[] = [];
    let counter = 0;
    const seenKeys = new Set<string | number>();

    const traverse = (items: T[], depth: number) => {
      for (const item of items) {
        const rawKey = keyExtractor(item);
        const hasValidKey = rawKey !== undefined && rawKey !== null && rawKey !== '';
        const baseKey: string | number = hasValidKey ? rawKey : `tree-row-${counter}`;
        let rowKey = baseKey;
        if (seenKeys.has(rowKey)) {
          rowKey = `${baseKey}__dup_${depth}_${counter}`;
        }
        seenKeys.add(rowKey);

        const children = (item as any)[childrenField];
        const hasChildren = Array.isArray(children) && children.length > 0;
        const isExpanded = expandedSet.has(baseKey) || expandedSet.has(rowKey);

        result.push({
          item,
          flatIndex: counter++,
          depth,
          hasChildren,
          isExpanded,
          rowKey
        });

        if (hasChildren && isExpanded) {
          traverse(children, depth + 1);
        }
      }
    };

    traverse(displayData, 0);
    return result;
  }, [enableTreeView, displayData, childrenField, expandedSet, keyExtractor]);

  // ─── ROW GROUPING (SATIR GRUPLAMA) MİMARİSİ ─────────────────────────────
  const [toggledGroupKeys, setToggledGroupKeys] = useState<Set<string>>(() => new Set());

  const isGroupExpanded = useCallback((groupKey: string) => {
    const isToggled = toggledGroupKeys.has(groupKey);
    return defaultGroupsExpanded ? !isToggled : isToggled;
  }, [toggledGroupKeys, defaultGroupsExpanded]);

  const toggleGroupExpand = useCallback((groupKey: string) => {
    setToggledGroupKeys(prev => {
      const next = new Set(prev);
      if (next.has(groupKey)) {
        next.delete(groupKey);
      } else {
        next.add(groupKey);
      }
      return next;
    });
  }, []);

  interface GroupedSection<ItemType> {
    group: DataTableGroup<ItemType>;
    rows: FlatTreeItem<ItemType>[];
    isExpanded: boolean;
  }

  const groupedSections: GroupedSection<T>[] | null = useMemo(() => {
    if (!groupBy || enableTreeView) return null;

    const groupMap = new Map<string, DataTableGroup<T>>();
    for (const item of displayData) {
      const resolved = groupBy(item);
      const key = typeof resolved === 'string' ? resolved : resolved.key;
      const meta = typeof resolved === 'string' ? undefined : resolved.meta;
      let existing = groupMap.get(key);
      if (!existing) {
        existing = { key, items: [], meta };
        groupMap.set(key, existing);
      }
      existing.items.push(item);
    }

    const groups = Array.from(groupMap.values());
    if (groupSortCompare) {
      groups.sort(groupSortCompare);
    }

    let flatCounter = 0;
    const seen = new Set<string | number>();

    return groups.map(group => {
      const expanded = isGroupExpanded(group.key);
      const rows: FlatTreeItem<T>[] = group.items.map((item, localIdx) => {
        const idx = expanded ? flatCounter++ : -1;
        const rawKey = keyExtractor(item);
        let rKey: string | number = rawKey !== undefined && rawKey !== null && rawKey !== '' ? rawKey : `${group.key}_${localIdx}`;
        if (seen.has(rKey)) {
          rKey = `${rKey}_${group.key}_${localIdx}`;
        }
        seen.add(rKey);
        return {
          item,
          flatIndex: idx,
          depth: 0,
          hasChildren: false,
          isExpanded: false,
          rowKey: rKey
        };
      });
      return { group, rows, isExpanded: expanded };
    });
  }, [groupBy, enableTreeView, displayData, groupSortCompare, isGroupExpanded, keyExtractor]);

  const visualOrderedData = useMemo(() => {
    if (!groupedSections) return sortedData;
    const flat: T[] = [];
    for (const section of groupedSections) {
      if (section.isExpanded) {
        for (const row of section.rows) {
          flat.push(row.item);
        }
      }
    }
    return flat;
  }, [groupedSections, sortedData]);

  const onDataChangeRef = useRef(onDataChange);
  useEffect(() => {
    onDataChangeRef.current = onDataChange;
  }, [onDataChange]);

  const prevEmittedDataRef = useRef<T[] | undefined>(undefined);
  useEffect(() => {
    if (!onDataChangeRef.current) return;
    const prev = prevEmittedDataRef.current;
    const isSame =
      prev !== undefined &&
      prev.length === visualOrderedData.length &&
      prev.every((item, i) => item === visualOrderedData[i]);
    if (!isSame) {
      prevEmittedDataRef.current = visualOrderedData;
      onDataChangeRef.current(visualOrderedData);
    }
  }, [visualOrderedData]);

  const handleSort = (column: Column<T>, e: React.MouseEvent) => {
    if (justResizedRef.current) return;
    const targetField = column.accessor || column.id;
    if (!column.sortable || !targetField) return;

    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      setSortField(null);
      setSortOrder('asc');
      return;
    }

    if (sortField === targetField) {
      setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc');
    } else {
      setSortField(targetField);
      const isDateCol = ['tarih', 'vadetarihi', 'harekettarihi', 'olusturulmatarihi', 'kayittarihi'].includes(targetField.toLowerCase());
      setSortOrder(isDateCol ? 'desc' : 'asc');
    }
  };

  // ─── SATIR SIRALAMA (ROW REORDER) DESTEĞİ ────────────────────────────────
  const [draggedRowIndex, setDraggedRowIndex] = useState<number | null>(null);
  const [dragOverRowIndex, setDragOverRowIndex] = useState<number | null>(null);

  // Satır sürükleme sırasında otomatik kaydırma (auto-scroll) ref'leri
  const dragScrollRafRef = useRef<number | null>(null);
  const dragPointerYRef = useRef<number | null>(null);
  const isRowDraggingRef = useRef<boolean>(false);

  // Kaydırılabilir hedef kapsayıcıyı dinamik olarak tespit eder (kendi içi, ata eleman veya window)
  const getScrollTarget = useCallback((): HTMLElement | Window => {
    if (scrollContainerRef.current) {
      const el = scrollContainerRef.current;
      if (el.scrollHeight > el.clientHeight + 4) {
        const style = window.getComputedStyle(el);
        if (style.overflowY === 'auto' || style.overflowY === 'scroll') return el;
      }
    }
    let parent = scrollContainerRef.current?.parentElement || containerRef.current?.parentElement;
    while (parent && parent !== document.body && parent !== document.documentElement) {
      if (parent.scrollHeight > parent.clientHeight + 4) {
        const style = window.getComputedStyle(parent);
        if (style.overflowY === 'auto' || style.overflowY === 'scroll') return parent;
      }
      parent = parent.parentElement;
    }
    return window;
  }, []);

  const stopAutoScroll = useCallback(() => {
    if (dragScrollRafRef.current !== null) {
      cancelAnimationFrame(dragScrollRafRef.current);
      dragScrollRafRef.current = null;
    }
    dragPointerYRef.current = null;
    isRowDraggingRef.current = false;
  }, []);

  const startAutoScroll = useCallback(() => {
    if (dragScrollRafRef.current !== null) return;
    isRowDraggingRef.current = true;

    const threshold = 80; // px kenar hassasiyeti
    const maxSpeed = 22;  // kare başına maksimum piksel hız

    const loop = () => {
      if (!isRowDraggingRef.current) {
        dragScrollRafRef.current = null;
        return;
      }

      const clientY = dragPointerYRef.current;
      if (clientY !== null) {
        const target = getScrollTarget();
        let top = 0;
        let bottom = window.innerHeight;

        if (target !== window) {
          const rect = (target as HTMLElement).getBoundingClientRect();
          top = rect.top;
          bottom = rect.bottom;
        }

        let speed = 0;
        if (clientY < top + threshold) {
          // Üst sınıra yakın: yukarı kaydır
          const intensity = Math.min(1, Math.max(0, (top + threshold - clientY) / threshold));
          speed = -Math.round(intensity * maxSpeed);
        } else if (clientY > bottom - threshold) {
          // Alt sınıra yakın: aşağı kaydır
          const intensity = Math.min(1, Math.max(0, (clientY - (bottom - threshold)) / threshold));
          speed = Math.round(intensity * maxSpeed);
        }

        if (speed !== 0) {
          if (target === window) {
            window.scrollBy(0, speed);
          } else {
            (target as HTMLElement).scrollTop += speed;
          }
        }
      }

      dragScrollRafRef.current = requestAnimationFrame(loop);
    };

    dragScrollRafRef.current = requestAnimationFrame(loop);
  }, [getScrollTarget]);

  useEffect(() => {
    return () => {
      stopAutoScroll();
    };
  }, [stopAutoScroll]);

  const handleRowDragStart = (e: React.DragEvent, index: number) => {
    if (!enableRowReorder) return;
    setDraggedRowIndex(index);
    dragPointerYRef.current = e.clientY;
    startAutoScroll();
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleRowDragOver = (e: React.DragEvent, index: number) => {
    if (!enableRowReorder) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    dragPointerYRef.current = e.clientY;
    if (dragScrollRafRef.current === null) {
      startAutoScroll();
    }
    if (dragOverRowIndex !== index) {
      setDragOverRowIndex(index);
    }
  };

  const handleRowDrop = (e: React.DragEvent, targetIndex: number) => {
    if (!enableRowReorder) return;
    e.preventDefault();
    stopAutoScroll();
    setDragOverRowIndex(null);
    const fromIndexStr = e.dataTransfer.getData('text/plain');
    const sourceIndex = fromIndexStr !== '' ? Number(fromIndexStr) : draggedRowIndex;
    setDraggedRowIndex(null);

    if (sourceIndex === null || sourceIndex === undefined || isNaN(sourceIndex) || sourceIndex === targetIndex) {
      return;
    }

    const currentList = propData !== undefined ? [...propData] : [...displayData];
    if (sourceIndex < 0 || sourceIndex >= currentList.length || targetIndex < 0 || targetIndex >= currentList.length) {
      return;
    }

    const [moved] = currentList.splice(sourceIndex, 1);
    currentList.splice(targetIndex, 0, moved);

    if (onRowReorder) {
      onRowReorder(currentList, sourceIndex, targetIndex);
    }
    if (onDataChange) {
      onDataChange(currentList);
    }
  };

  const handleRowDragEnd = () => {
    stopAutoScroll();
    setDraggedRowIndex(null);
    setDragOverRowIndex(null);
  };

  const handleMoveRow = useCallback((index: number, direction: 'up' | 'down', e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const currentList = propData !== undefined ? [...propData] : [...displayData];
    if (targetIndex < 0 || targetIndex >= currentList.length) return;

    const [moved] = currentList.splice(index, 1);
    currentList.splice(targetIndex, 0, moved);

    if (onRowReorder) {
      onRowReorder(currentList, index, targetIndex);
    }
    if (onDataChange) {
      onDataChange(currentList);
    }
  }, [propData, displayData, onRowReorder, onDataChange]);

  const mergedTableActions = useMemo(() => ({
    ...tableActions,
    moveRow: handleMoveRow,
    reorderRow: handleMoveRow
  }), [tableActions, handleMoveRow]);

  const totalColSpan = activeColumns.length + (enableRowReorder ? 1 : 0);
  const reorderColWidth = (showRowOrderButtons && showRowIndex) ? '96px' : showRowOrderButtons ? '76px' : showRowIndex ? '60px' : '44px';
  const resolvedMinHeight =
    minHeight !== undefined
      ? typeof minHeight === 'number'
        ? `${minHeight}px`
        : minHeight
      : undefined;
  const resolvedMaxHeight =
    maxHeight !== undefined
      ? typeof maxHeight === 'number'
        ? `${maxHeight}px`
        : maxHeight
      : undefined;
  const containerHeightStyle: React.CSSProperties | undefined =
    resolvedMinHeight || resolvedMaxHeight
      ? {
          ...(resolvedMinHeight ? { minHeight: resolvedMinHeight } : {}),
          ...(resolvedMaxHeight ? { maxHeight: resolvedMaxHeight } : {})
        }
      : undefined;

  const totalVisibleGroupedRows = groupedSections
    ? groupedSections.reduce((sum, s) => sum + (s.isExpanded ? s.rows.length : 0), 0)
    : 0;

  const renderMobileRow = (rowInfo: FlatTreeItem<T>, index: number, totalRows: number) => {
    const { item, depth, hasChildren, isExpanded, rowKey } = rowInfo;
    const isFirst = index === 0;
    const isLast = index === totalRows - 1;
    return (
      <div
        key={rowKey}
        onClick={(e) => {
          if (onRowClick) onRowClick(item, e);
        }}
        onDoubleClick={(e) => onRowDoubleClick && onRowDoubleClick(item, e)}
        className={`table-row-hover ${rowClassName(item, index)}`}
        draggable={enableRowReorder}
        onDragStart={enableRowReorder ? (e) => handleRowDragStart(e, index) : undefined}
        onDragOver={enableRowReorder ? (e) => handleRowDragOver(e, index) : undefined}
        onDrop={enableRowReorder ? (e) => handleRowDrop(e, index) : undefined}
        onDragEnd={enableRowReorder ? handleRowDragEnd : undefined}
        style={{
          background: 'var(--bg-secondary)',
          borderRadius: '12px',
          border: '1px solid var(--glass-border)',
          borderLeft: depth > 0 ? '4px solid var(--accent-primary)' : '1px solid var(--glass-border)',
          marginLeft: depth > 0 ? `${Math.min(depth * 16, 48)}px` : undefined,
          overflow: 'hidden',
          opacity: draggedRowIndex === index ? 0.35 : 1,
          boxShadow: dragOverRowIndex === index ? '0 0 0 2px var(--accent-primary)' : undefined,
          position: 'relative'
        }}
      >
        {enableTreeView && hasChildren && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              padding: '6px 12px',
              background: 'rgba(0,0,0,0.02)',
              borderBottom: '1px solid var(--glass-border)'
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleRowExpand(rowKey);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 8px',
                borderRadius: '6px',
                border: '1px solid var(--glass-border)',
                background: 'var(--bg-primary)',
                fontSize: '11px',
                fontWeight: '600',
                cursor: 'pointer',
                color: 'var(--text-secondary)'
              }}
            >
              {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>{isExpanded ? t('auto_daralt', 'Daralt') : t('auto_genislet', 'Genişlet')}</span>
            </button>
          </div>
        )}
        {enableRowReorder && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 10px',
              background: 'rgba(0,0,0,0.03)',
              borderBottom: '1px solid var(--glass-border)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <GripVertical size={14} style={{ color: 'var(--text-tertiary)', cursor: 'grab' }} />
              {showRowIndex && (
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--accent-primary)' }}>
                  #{index + 1}
                </span>
              )}
            </div>
            {showRowOrderButtons && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <button
                  type="button"
                  disabled={isFirst}
                  onClick={(e) => handleMoveRow(index, 'up', e)}
                  style={{ border: 'none', background: 'transparent', padding: '2px', opacity: isFirst ? 0.3 : 0.8, cursor: isFirst ? 'not-allowed' : 'pointer' }}
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  disabled={isLast}
                  onClick={(e) => handleMoveRow(index, 'down', e)}
                  style={{ border: 'none', background: 'transparent', padding: '2px', opacity: isLast ? 0.3 : 0.8, cursor: isLast ? 'not-allowed' : 'pointer' }}
                >
                  <ArrowDown size={13} />
                </button>
              </div>
            )}
          </div>
        )}
        {mobileCardRender && mobileCardRender(item, index, mergedTableActions)}
      </div>
    );
  };

  const renderDesktopRow = (rowInfo: FlatTreeItem<T>, index: number, totalRows: number, isGroupedChild = false) => {
    const { item, depth, hasChildren, isExpanded, rowKey } = rowInfo;
    const isFirst = index === 0;
    const isLast = index === totalRows - 1;
    const isBeingDragged = draggedRowIndex === index;
    const isDragOver = dragOverRowIndex === index;

    return (
      <tr
        key={rowKey}
        style={{
          opacity: isBeingDragged ? 0.35 : 1,
          background: isDragOver
            ? 'var(--accent-light)'
            : (depth > 0 ? 'var(--surface-ground)' : undefined),
          boxShadow: isDragOver
            ? (draggedRowIndex !== null && draggedRowIndex < index ? 'inset 0 -2px 0 var(--accent-primary)' : 'inset 0 2px 0 var(--accent-primary)')
            : undefined,
          transition: 'background 0.15s, opacity 0.15s, boxShadow 0.15s'
        }}
        className={`table-row-hover${isGroupedChild ? ' data-table-grouped-child-row' : ''} ${rowClassName(item, index)}`}
        onClick={(e) => onRowClick && onRowClick(item, e)}
        onDoubleClick={(e) => onRowDoubleClick && onRowDoubleClick(item, e)}
        draggable={enableRowReorder}
        onDragStart={enableRowReorder ? (e) => handleRowDragStart(e, index) : undefined}
        onDragOver={enableRowReorder ? (e) => handleRowDragOver(e, index) : undefined}
        onDrop={enableRowReorder ? (e) => handleRowDrop(e, index) : undefined}
        onDragEnd={enableRowReorder ? handleRowDragEnd : undefined}
      >
        {enableRowReorder && (
          <td
            style={{
              width: reorderColWidth,
              minWidth: reorderColWidth,
              padding: '6px 4px',
              textAlign: 'center',
              verticalAlign: 'middle'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
              <div
                draggable={true}
                onDragStart={(e) => handleRowDragStart(e, index)}
                style={{
                  cursor: 'grab',
                  color: 'var(--text-tertiary)',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '2px',
                  borderRadius: '4px'
                }}
                title={t('satir_sirala_surukle_ipucu', 'Sürükleyip bırakarak satır sırasını değiştirin')}
              >
                <GripVertical size={16} />
              </div>
              {showRowIndex && (
                <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--accent-primary)', minWidth: '20px' }}>
                  #{index + 1}
                </span>
              )}
              {showRowOrderButtons && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                  <button
                    type="button"
                    disabled={isFirst}
                    onClick={(e) => handleMoveRow(index, 'up', e)}
                    title={t('yukari_tasi', 'Yukarı Taşı')}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      padding: '2px',
                      cursor: isFirst ? 'not-allowed' : 'pointer',
                      opacity: isFirst ? 0.25 : 0.8,
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      borderRadius: '3px'
                    }}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={isLast}
                    onClick={(e) => handleMoveRow(index, 'down', e)}
                    title={t('asagi_tasi', 'Aşağı Taşı')}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      padding: '2px',
                      cursor: isLast ? 'not-allowed' : 'pointer',
                      opacity: isLast ? 0.25 : 0.8,
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      alignItems: 'center',
                      borderRadius: '3px'
                    }}
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>
              )}
            </div>
          </td>
        )}
        {activeColumns.map(({ col, id }, idx) => {
          const colId = id || col.id || col.accessor || idx.toString();
          const isActionCol = col.id === 'actions' || col.id === 'action' || col.accessor === 'actions' || col.id === 'islemler' || col.id === 'islem' || col.accessor === 'islemler' || col.accessor === 'islem';
          const isTreeCol = enableTreeView && (colId === effectiveTreeColId);
          const shouldStick = stickyActionColumn && isActionCol;
          const resizedWidth = enableColumnResize && !fitColumns ? columnWidths[colId] : undefined;
          const cellValue = col.render
            ? col.render(item, index, mergedTableActions)
            : col.type === 'currency'
              ? <TutarView value={item[col.accessor || '']} paraBirimi={col.currencySymbol || item[col.currencyField || 'paraBirimi'] || 'TRY'} />
              : item[col.accessor || ''];
          const tooltipText = typeof cellValue === 'string' ? cellValue : undefined;

          return (
            <td
              key={colId}
              title={tooltipText}
              className={shouldStick ? 'data-table-sticky-cell' : undefined}
              style={{
                padding: isActionCol ? '8px 12px' : '12px 16px',
                textAlign: isActionCol ? 'right' : (col.align || 'left'),
                verticalAlign: 'middle',
                whiteSpace: 'nowrap',
                fontSize: '13.5px',
                position: shouldStick ? 'sticky' : undefined,
                right: shouldStick ? 0 : undefined,
                boxShadow: shouldStick ? '-4px 0 10px rgba(0,0,0,0.04)' : undefined,
                zIndex: shouldStick ? 2 : undefined,
                ...col.cellStyle,
                width: resizedWidth !== undefined ? `${resizedWidth}px` : (col.style?.width || col.width),
                minWidth: fitColumns ? (isActionCol ? '52px' : 0) : (resizedWidth !== undefined ? `${resizedWidth}px` : (col.style?.minWidth || col.minWidth || (col.width && typeof col.width === 'string' && !col.width.includes('%') ? col.width : undefined) || (isActionCol ? '60px' : undefined))),
                maxWidth: fitColumns ? (isActionCol ? (col.maxWidth || '72px') : undefined) : (resizedWidth !== undefined ? `${resizedWidth}px` : (col.style?.maxWidth || col.maxWidth)),
                ...(resizedWidth !== undefined || fitColumns ? { overflow: 'hidden', textOverflow: 'ellipsis' } : {})
              }}
            >
              {isTreeCol ? (
                <div style={{ display: 'inline-flex', alignItems: 'center', minWidth: 0, paddingLeft: `${depth * 24}px` }}>
                  {depth > 0 && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '16px',
                        marginRight: '6px',
                        color: 'var(--text-tertiary)',
                        fontFamily: 'monospace',
                        fontSize: '13px',
                        userSelect: 'none'
                      }}
                    >
                      ↳
                    </span>
                  )}
                  {hasChildren ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleRowExpand(rowKey);
                      }}
                      aria-label={isExpanded ? 'Daralt' : 'Genişlet'}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '22px',
                        height: '22px',
                        marginRight: '8px',
                        border: '1px solid var(--glass-border)',
                        borderRadius: '5px',
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        padding: 0,
                        boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                        transition: 'all 0.15s ease'
                      }}
                      className="tree-expand-btn"
                    >
                      {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                  ) : (
                    enableTreeView && (
                      <span style={{ display: 'inline-block', width: '22px', marginRight: '8px' }} />
                    )
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {cellValue}
                  </div>
                </div>
              ) : isActionCol ? (
                <div className="table-action-cell-container">
                  {cellValue}
                </div>
              ) : (
                cellValue
              )}
            </td>
          );
        })}
      </tr>
    );
  };

  return (
    <div
      ref={containerRef}
      className="data-table-container flex flex-col flex-1 min-h-0"
      style={containerHeightStyle}
    >
      {isMobile && mobileCardRender ? (
        <div 
          ref={scrollContainerRef}
          onDragOver={(e) => {
            if (enableRowReorder && isRowDraggingRef.current) {
              dragPointerYRef.current = e.clientY;
              if (dragScrollRafRef.current === null) {
                startAutoScroll();
              }
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', padding: '8px', gap: '8px', overflowY: 'auto', flex: 1, minHeight: 0 }}
        >
          {loading && page === 1 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '40px', color: 'var(--text-secondary)' }}>
              <div className="premium-spinner">
                <Loader2 size={40} color="var(--accent-primary)" />
              </div>
              <span style={{ fontWeight: '500', fontSize: '15px' }}>{t('auto_veriler_yukleniyor_2714')}</span>
            </div>
          ) : displayData.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, gap: '12px', padding: '40px', color: 'var(--text-secondary)' }}>
              <div style={{ background: 'var(--bg-secondary)', padding: '16px', borderRadius: '50%', marginBottom: '8px' }}>
                <Search size={32} color="var(--text-muted)" opacity={0.5} />
              </div>
              <span style={{ fontWeight: '500', fontSize: '15px' }}>{emptyMessage}</span>
            </div>
          ) : (
            <>
              {groupedSections ? (
                groupedSections.map((section) => {
                  const toggle = () => toggleGroupExpand(section.group.key);
                  return (
                    <div key={`mobile-group-${section.group.key}`} className="data-table-mobile-group">
                      <div
                        className={`data-table-mobile-group-header ${section.isExpanded ? 'is-expanded' : 'is-collapsed'}`}
                        onClick={toggle}
                      >
                        <button
                          type="button"
                          className="data-table-group-chevron"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle();
                          }}
                          aria-label={section.isExpanded ? t('auto_daralt', 'Daralt') : t('auto_genislet', 'Genişlet')}
                          aria-expanded={section.isExpanded}
                        >
                          {section.isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                        <div className="data-table-group-content">
                          {renderGroupHeader
                            ? renderGroupHeader(section.group, { isExpanded: section.isExpanded, toggle })
                            : <span>{section.group.key} ({section.group.items.length})</span>}
                        </div>
                      </div>
                      {section.isExpanded && (
                        <div className="data-table-mobile-group-items">
                          {section.rows.map((rowInfo) =>
                            renderMobileRow(rowInfo, rowInfo.flatIndex, totalVisibleGroupedRows)
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                flattenedRows.map((rowInfo, index) => renderMobileRow(rowInfo, index, flattenedRows.length))
              )}
              {renderSentinel()}
            </>
          )}
        </div>
      ) : (
        <div 
          ref={scrollContainerRef}
          onDragOver={(e) => {
            if (enableRowReorder && isRowDraggingRef.current) {
              dragPointerYRef.current = e.clientY;
              if (dragScrollRafRef.current === null) {
                startAutoScroll();
              }
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', overflowX: fitColumns ? 'hidden' : 'auto', overflowY: 'auto', width: '100%', flex: 1, minHeight: 0, borderRadius: 'inherit' }}
        >
          <table 
            className={`premium-table${groupedSections ? ' data-table-grouped' : ''}${fitColumns ? ' data-table-fit-columns' : ''}`} 
            style={{ 
              width: '100%', 
              borderCollapse: 'separate', 
              borderSpacing: 0, 
              textAlign: 'left', 
              minWidth: fitColumns ? 0 : tableMinWidth,
              ...(fitColumns ? { tableLayout: 'fixed' as const } : {}),
            }}
          >
            <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: 'var(--surface-secondary)', backdropFilter: 'blur(8px)' }}>
              <tr>
                {enableRowReorder && (
                  <th
                    style={{
                      width: reorderColWidth,
                      minWidth: reorderColWidth,
                      padding: '8px 4px',
                      textAlign: 'center',
                      borderBottom: '1px solid var(--border-color)',
                      background: 'var(--surface-secondary)',
                      userSelect: 'none'
                    }}
                  >
                    <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-tertiary)' }}>#</span>
                  </th>
                )}
                {activeColumns.map(({ col, id }, idx) => {
                  const isActionCol = col.id === 'actions' || col.id === 'action' || col.accessor === 'actions' || col.id === 'islemler' || col.id === 'islem' || col.accessor === 'islemler' || col.accessor === 'islem';
                  const shouldStick = stickyActionColumn && isActionCol;
                  const resizedWidth = enableColumnResize && !fitColumns ? columnWidths[id] : undefined;
                  const canResize = enableColumnResize && !fitColumns && !isActionCol && col.resizable !== false;
                  const nextColEntry = activeColumns[idx + 1];
                  const isNextActionCol = nextColEntry
                    ? (nextColEntry.col.id === 'actions' || nextColEntry.col.id === 'action' || nextColEntry.col.accessor === 'actions' || nextColEntry.col.id === 'islemler' || nextColEntry.col.id === 'islem' || nextColEntry.col.accessor === 'islemler' || nextColEntry.col.accessor === 'islem')
                    : false;
                  const neighborResizeInfo = nextColEntry && !isNextActionCol && nextColEntry.col.resizable !== false
                    ? { id: nextColEntry.id, minWidth: nextColEntry.col.style?.minWidth || nextColEntry.col.minWidth }
                    : undefined;
                  return (
                    <th
                      key={id}
                      onDragOver={enableColumnManagement ? (e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverColId !== id) setDragOverColId(id);
                      } : undefined}
                      onDrop={enableColumnManagement ? (e) => {
                        e.preventDefault();
                        setDragOverColId(null);
                        const droppedId = e.dataTransfer.getData('text/plain') || draggedColId;
                        if (!droppedId || droppedId === id) return;
                        userModifiedPrefRef.current = true;
                        setColumnOrder(prev => {
                          const newOrder = [...prev];
                          const dragIndex = newOrder.indexOf(droppedId);
                          const dropIndex = newOrder.indexOf(id);
                          if (dragIndex !== -1 && dropIndex !== -1) {
                            newOrder.splice(dragIndex, 1);
                            newOrder.splice(dropIndex, 0, droppedId);
                          }
                          return newOrder;
                        });
                        setDraggedColId(null);
                      } : undefined}
                      onClick={(e) => handleSort(col, e)}
                      title={
                        col.sortable
                          ? (sortField === (col.accessor || col.id)
                              ? t('auto_siralamayi_iptal_et_ipucu', 'Sıralamayı değiştirmek için tıklayın, iptal etmek için Ctrl ile tıklayın')
                              : t('auto_siralamak_icin_tiklayin', 'Sıralamak için tıklayın'))
                          : undefined
                      }
                      style={{
                        padding: isActionCol ? '8px 12px' : '12px 16px',
                        cursor: col.sortable ? 'pointer' : 'default',
                        userSelect: 'none',
                        whiteSpace: 'nowrap',
                        opacity: draggedColId === id ? 0.5 : 1,
                        background: dragOverColId === id ? 'var(--accent-light)' : 'var(--surface-secondary)',
                        boxShadow: dragOverColId === id ? 'inset 4px 0 0 var(--accent-primary)' : (shouldStick ? '-4px 0 10px rgba(0,0,0,0.04)' : 'none'),
                        position: shouldStick ? 'sticky' : 'relative',
                        right: shouldStick ? 0 : undefined,
                        zIndex: shouldStick ? 12 : undefined,
                        transition: 'background 0.2s, boxShadow 0.2s',
                        borderBottom: '1px solid var(--border-color)',
                        ...col.style,
                        width: resizedWidth !== undefined ? `${resizedWidth}px` : (col.style?.width || col.width),
                        minWidth: fitColumns ? (isActionCol ? '52px' : 0) : (resizedWidth !== undefined ? `${resizedWidth}px` : (col.style?.minWidth || col.minWidth || (col.width && typeof col.width === 'string' && !col.width.includes('%') ? col.width : undefined) || (isActionCol ? '60px' : undefined))),
                        maxWidth: fitColumns ? (isActionCol ? (col.maxWidth || '72px') : undefined) : (resizedWidth !== undefined ? `${resizedWidth}px` : (col.style?.maxWidth || col.maxWidth)),
                        ...(resizedWidth !== undefined || fitColumns ? { overflow: 'hidden', textOverflow: 'ellipsis' } : {})
                      }}
                      className={col.sortable ? 'sortable-header' : ''}
                    >
                      {isActionCol ? (
                        <div className="table-action-cell-container" onClick={(e) => e.stopPropagation()}>
                          {idx === activeColumns.length - 1 && columnVisibilityActions.length > 0 && (
                            <ActionMenu
                              actions={columnVisibilityActions}
                              dropdownHeader={t('auto_sutun_gorunumu_ff99', 'Sütun Görünümü')}
                              title={t('auto_sutun_gorunumu_ff99', 'Sütun Görünümü')}
                              triggerClassName="table-column-settings-action-btn"
                            />
                          )}
                        </div>
                      ) : (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', justifyContent: col.align === 'right' ? 'flex-end' : col.align === 'center' ? 'center' : 'flex-start', whiteSpace: 'nowrap' }}>
                            {enableColumnManagement && (
                              <div 
                                draggable={true}
                                onDragStart={(e) => {
                                  setDraggedColId(id);
                                  e.dataTransfer.effectAllowed = 'move';
                                  e.dataTransfer.setData('text/plain', id);
                                }}
                                onDragEnd={() => {
                                  setDraggedColId(null);
                                  setDragOverColId(null);
                                }}
                                style={{ cursor: 'grab', color: 'var(--text-tertiary)', flexShrink: 0, display: 'flex', padding: '2px' }} 
                                onClick={e => e.stopPropagation()}
                              >
                                <GripVertical size={14} />
                              </div>
                            )}
                            <span style={{ fontWeight: '600', color: sortField === (col.accessor || col.id) ? 'var(--accent-primary)' : 'var(--text-secondary)', fontSize: '12px', textTransform: 'capitalize', letterSpacing: '0.02em', whiteSpace: 'nowrap' }}>
                              {col.header}
                            </span>
                            {col.sortable && sortField === (col.accessor || col.id) && (
                              <span style={{ display: 'flex', flexDirection: 'column', color: 'var(--accent-primary)', transition: 'transform 0.2s' }}>
                                {sortOrder === 'asc' ? <ChevronUp size={15} strokeWidth={3} /> : <ChevronDown size={15} strokeWidth={3} />}
                              </span>
                            )}
                            {col.sortable && sortField !== (col.accessor || col.id) && (
                              <span style={{ color: 'var(--text-muted)' }}>
                                <ChevronDown size={15} opacity={0.4} />
                              </span>
                            )}
                          </div>

                          {idx === activeColumns.length - 1 && columnVisibilityActions.length > 0 && (
                            <div
                              style={{
                                position: 'absolute',
                                right: '12px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                zIndex: 2
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <ActionMenu
                                actions={columnVisibilityActions}
                                dropdownHeader={t('auto_sutun_gorunumu_ff99', 'Sütun Görünümü')}
                                title={t('auto_sutun_gorunumu_ff99', 'Sütun Görünümü')}
                                triggerClassName="table-column-settings-action-btn"
                              />
                            </div>
                          )}
                        </>
                      )}
                      {canResize && (
                        <div
                          role="separator"
                          aria-orientation="vertical"
                          onMouseDown={(e) => handleColumnResizeStart(e, id, col.style?.minWidth || col.minWidth, neighborResizeInfo)}
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            setColumnWidths(prev => {
                              if (prev[id] === undefined) return prev;
                              userModifiedPrefRef.current = true;
                              const next = { ...prev };
                              delete next[id];
                              return next;
                            });
                          }}
                          className={`data-table-resize-handle ${resizingColId === id ? 'resizing' : ''}`}
                        />
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {!(loading && page === 1) && displayData.length > 0 && (
                groupedSections ? (
                  groupedSections.map((section) => {
                    const toggle = () => toggleGroupExpand(section.group.key);
                    return (
                      <React.Fragment key={`group-${section.group.key}`}>
                        <tr
                          className={`data-table-group-row ${section.isExpanded ? 'is-expanded' : 'is-collapsed'}`}
                          onClick={toggle}
                        >
                          <td colSpan={totalColSpan} className="data-table-group-cell">
                            <div className="data-table-group-header-inner">
                              <button
                                type="button"
                                className="data-table-group-chevron"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggle();
                                }}
                                aria-label={section.isExpanded ? t('auto_daralt', 'Daralt') : t('auto_genislet', 'Genişlet')}
                                aria-expanded={section.isExpanded}
                              >
                                {section.isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                              </button>
                              <div className="data-table-group-content">
                                {renderGroupHeader
                                  ? renderGroupHeader(section.group, { isExpanded: section.isExpanded, toggle })
                                  : <span>{section.group.key} ({section.group.items.length})</span>}
                              </div>
                            </div>
                          </td>
                        </tr>
                        {section.isExpanded && section.rows.map((rowInfo) =>
                          renderDesktopRow(rowInfo, rowInfo.flatIndex, totalVisibleGroupedRows, true)
                        )}
                      </React.Fragment>
                    );
                  })
                ) : (
                  flattenedRows.map((rowInfo, index) => renderDesktopRow(rowInfo, index, flattenedRows.length))
                )
              )}
            </tbody>
          </table>
          {loading && page === 1 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px', gap: '16px', color: 'var(--text-secondary)' }}>
              <div className="premium-spinner">
                <Loader2 size={40} color="var(--accent-primary)" />
              </div>
              <span style={{ fontWeight: '500', fontSize: '15px' }}>{t('auto_veriler_yukleniyor_2714')}</span>
            </div>
          ) : displayData.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 24px', textAlign: 'center', color: 'var(--text-secondary)', gap: '10px' }}>
              <div style={{ background: 'var(--surface-secondary)', border: '1px solid var(--border-color)', padding: '14px', borderRadius: '50%', marginBottom: '4px' }}>
                <Search size={26} color="var(--text-secondary)" opacity={0.65} />
              </div>
              <span style={{ fontWeight: '500', fontSize: '14px' }}>{emptyMessage}</span>
            </div>
          ) : null}
          {renderSentinel()}
        </div>
      )}

      <style>{`
        .premium-table-wrapper {
          box-shadow: 0 4px 20px rgba(0,0,0,0.03);
          border-radius: 14px;
          border: 1px solid var(--glass-border);
          transition: box-shadow 0.3s ease;
          background: var(--bg-primary);
        }
        .premium-table-wrapper:hover {
          box-shadow: 0 8px 30px rgba(0,0,0,0.06);
        }
        .premium-table {
          letter-spacing: normal;
        }
        .premium-table th {
          border-top: none;
          font-weight: 600;
        }
        .premium-table td {
          color: var(--text-primary);
        }
        .premium-table tbody td .action-menu-btn {
          background: transparent;
          border: none;
          box-shadow: none;
        }
        .premium-table tbody td .action-menu-btn:hover,
        .premium-table tbody td .action-menu-btn.open {
          background: var(--hover-bg, rgba(99, 102, 241, 0.06));
        }
        .sortable-header {
          transition: background 0.2s ease;
        }
        .sortable-header:hover {
          background: var(--hover-bg) !important;
        }
        .spinner {
          animation: spin 1s linear infinite;
        }
        .premium-spinner {
          animation: spin 1.5s cubic-bezier(0.5, 0.1, 0.4, 0.9) infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .data-table-container {
          padding: 0;
          overflow: hidden;
          width: 100%;
          position: relative;
          background: var(--surface-card);
          border: 1px solid var(--border-color);
          border-radius: var(--md3-shape-large, 12px);
          box-shadow: var(--md3-elevation-1);
        }
        .premium-table.data-table-fit-columns {
          table-layout: fixed;
          width: 100%;
        }
        .premium-table.data-table-fit-columns thead th,
        .premium-table.data-table-fit-columns tbody td {
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .premium-table tbody td {
          border-bottom: 1px solid var(--border-color);
          color: var(--text-primary);
          transition: background-color 0.15s ease;
        }
        .premium-table tbody td.data-table-sticky-cell {
          background-color: var(--surface-card);
        }
        .premium-table tbody tr:nth-child(even) td {
          background-color: var(--surface-ground);
        }
        .premium-table.data-table-grouped tbody tr:nth-child(even) td {
          background-color: transparent;
        }
        .premium-table.data-table-grouped tbody tr.data-table-grouped-child-row td {
          background-color: var(--surface-card);
        }
        .premium-table.data-table-grouped tbody tr.data-table-grouped-child-row:hover td {
          background-color: var(--hover-bg) !important;
        }
        .premium-table tbody tr.data-table-group-row {
          cursor: pointer;
          user-select: none;
          -webkit-user-select: none;
        }
        .premium-table tbody tr.data-table-group-row td.data-table-group-cell {
          background-color: var(--surface-secondary) !important;
          border-top: 1px solid var(--border-color);
          border-bottom: 1px solid var(--border-color);
          box-shadow: inset 3px 0 0 var(--accent-primary);
          padding: 10px 14px;
          vertical-align: middle;
          transition: background-color 0.15s ease;
        }
        .premium-table tbody tr.data-table-group-row:hover td.data-table-group-cell {
          background-color: var(--hover-bg) !important;
        }
        .data-table-group-header-inner {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          min-width: 0;
        }
        .data-table-group-chevron {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          border-radius: 6px;
          border: 1px solid var(--border-color);
          background: var(--surface-card);
          color: var(--text-secondary);
          cursor: pointer;
          flex-shrink: 0;
          padding: 0;
          transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }
        .data-table-group-chevron:hover {
          background: var(--accent-light);
          border-color: var(--accent-primary);
          color: var(--accent-primary);
        }
        .data-table-group-content {
          flex: 1;
          min-width: 0;
          display: flex;
          align-items: center;
        }
        .data-table-mobile-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .data-table-mobile-group-header {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 12px;
          border: 1px solid var(--border-color);
          border-left: 3px solid var(--accent-primary);
          background: var(--surface-secondary);
          cursor: pointer;
          user-select: none;
        }
        .data-table-mobile-group-items {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding-left: 8px;
        }
        .table-action-cell-container {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          width: 100%;
        }
        .premium-table thead th .table-column-settings-action-btn {
          background: transparent;
          border: none;
          box-shadow: none;
          color: var(--text-secondary);
        }
        .premium-table thead th .table-column-settings-action-btn:hover,
        .premium-table thead th .table-column-settings-action-btn.open {
          background: var(--accent-light);
          color: var(--accent-primary);
        }
        .table-row-hover {
          transition: background-color 0.15s ease;
          cursor: pointer;
          user-select: none;
          -webkit-user-select: none;
        }
        .table-row-hover input,
        .table-row-hover textarea {
          user-select: text;
          -webkit-user-select: text;
        }
        .table-row-hover:hover {
          background-color: var(--hover-bg);
        }
        .table-row-hover:hover td {
          background-color: var(--hover-bg) !important;
        }
        .data-table-resize-handle {
          position: absolute;
          top: 0;
          right: 0;
          bottom: 0;
          width: 6px;
          cursor: col-resize;
          user-select: none;
          z-index: 3;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .data-table-resize-handle::after {
          content: '';
          width: 1px;
          height: 45%;
          border-radius: 1px;
          background: var(--border-color);
          transition: background-color 0.15s ease, height 0.15s ease, width 0.15s ease;
        }
        th:hover .data-table-resize-handle::after {
          background: var(--text-secondary);
        }
        .data-table-resize-handle:hover::after,
        .data-table-resize-handle.resizing::after {
          width: 2px;
          height: 70%;
          background: var(--accent-primary);
        }
        /* Custom Ultra-Sleek Scrollbar for DataTable */
        .data-table-container::-webkit-scrollbar {
          height: 6px;
          width: 6px;
        }
        .data-table-container::-webkit-scrollbar-track {
          background: transparent;
        }
        .data-table-container::-webkit-scrollbar-thumb {
          background: var(--border-color);
          border-radius: 10px;
        }
        .data-table-container::-webkit-scrollbar-thumb:hover {
          background: var(--text-secondary);
        }
      `}</style>
      
    </div>
  );
};

export default DataTable;
