/**
 * Webakus UI Core - Dinamik Açık Adres Otomatik Tamamlama Bileşeni (AcikAdresAutocomplete)
 *
 * Başlıca Görevleri:
 * - Açık adres alanı üzerinde odaklanıldığında veya yazılmaya başlandığında
 *   seçili İl / İlçe bilgisine göre dinamik adres önerileri sunar.
 * - Öneri listesinden seçilen yapısal adres parçalarını (Mahalle, Sokak, Dış Kapı, İç Kapı)
 *   koyu renkli chip etiketler olarak gösterir; devamına serbest metin eklenebilir.
 * - Tek sonuç (ör. "Merkez") döndüğünde otomatik olarak açık adres alanına yerleştirir.
 * - Öneri menüsünde her öğenin üstünde seviyesini (Mahalle / Sokak / Dış Kapı / İç Kapı) belirtir.
 * - Klavye navigasyonu (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`) ve sıfır inline CSS ile çalışır.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { MapPin, Loader2, Navigation, X, Pencil, Eye, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import FieldError from '../common/FieldError';

export interface AdresValue {
  adresIsmi?: string;
  ilId?: number | null;
  ilAdi?: string | null;
  ilceId?: number | null;
  ilceAdi?: string | null;
  acikAdres?: string;
  adres?: string;
  adresKoyId?: number | null;
  adresMahalleId?: number | null;
  adresCaddeSokakId?: number | null;
  adresDisKapiId?: number | null;
  adresIcKapiId?: number | null;
}

export interface AcikAdresSuggestionItem {
  seviye: 'Il' | 'Ilce' | 'Mahalle' | 'CaddeSokak' | 'DisKapi' | 'IcKapi';
  id: number;
  ad: string;
  subtitle?: string;
  koyId?: number;
  koyAdi?: string;
  mahalleId?: number;
  mahalleAdi?: string;
  caddeSokakId?: number;
  caddeSokakAdi?: string;
  disKapiId?: number;
  disKapiAdi?: string;
}

export interface AcikAdresHierarchyPatch {
  adresIlId?: number | null;
  adresIlceId?: number | null;
  ilAdi?: string | null;
  ilceAdi?: string | null;
  adresKoyId?: number | null;
  adresMahalleId?: number | null;
  adresCaddeSokakId?: number | null;
  adresDisKapiId?: number | null;
  adresIcKapiId?: number | null;
  adres: string;
}

interface SelectedAddressChip {
  seviye: 'Mahalle' | 'CaddeSokak' | 'DisKapi' | 'IcKapi';
  id: number;
  label: string;
}

export interface AcikAdresAutocompleteProps {
  value: string;
  onChange: (text: string) => void;
  onSelectHierarchy?: (patch: AcikAdresHierarchyPatch) => void;
  ilId?: number | string | null;
  ilceId?: number | string | null;
  ilAdi?: string | null;
  ilceAdi?: string | null;
  adresKoyId?: number | string | null;
  adresMahalleId?: number | string | null;
  adresCaddeSokakId?: number | string | null;
  adresDisKapiId?: number | string | null;
  adresIcKapiId?: number | string | null;
  rows?: number;
  label?: string;
  error?: string;
  required?: boolean;
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  hasError?: boolean;
  className?: string;
  /**
   * 'edit': Chip'li düzenleme ve yazma modu (varsayılan)
   * 'view': Kullanıcı dostu tek metin gösterim modu (ör. "Çarşı Mahallesi Türk Ocağı Cd. No: 25 Kandıra / Kocaeli")
   */
  displayMode?: 'edit' | 'view';
}

const AcikAdresAutocomplete: React.FC<AcikAdresAutocompleteProps> = ({
  value,
  onChange,
  onSelectHierarchy,
  ilId,
  ilceId,
  ilAdi,
  ilceAdi,
  adresKoyId,
  adresMahalleId,
  adresCaddeSokakId,
  adresDisKapiId,
  adresIcKapiId,
  rows = 2,
  label,
  error,
  required = false,
  placeholder,
  disabled = false,
  readOnly = false,
  hasError = false,
  className = '',
  displayMode
}) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AcikAdresSuggestionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedChips, setSelectedChips] = useState<SelectedAddressChip[]>([]);
  const [freeText, setFreeText] = useState('');
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const [internalMode, setInternalMode] = useState<'edit' | 'view'>(() =>
    readOnly || Boolean(adresIcKapiId) ? 'view' : 'edit'
  );
  const [editingChipLevel, setEditingChipLevel] = useState<AcikAdresSuggestionItem['seviye'] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputBoxRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fetchSeqRef = useRef(0);
  const autoSelectedKeysRef = useRef<Set<string>>(new Set());
  const autoSyncedKeysRef = useRef<Set<string>>(new Set());
  const suppressWindowFocusRef = useRef(false);
  const justSelectedDisKapiRef = useRef(false);
  const prevIlceIdRef = useRef<number | null>(null);
  const lastHydratedKeyRef = useRef<string>('');
  const latestValueRef = useRef(value);
  const latestIlAdiRef = useRef(ilAdi);
  const latestIlceAdiRef = useRef(ilceAdi);
  latestValueRef.current = value;
  latestIlAdiRef.current = ilAdi;
  latestIlceAdiRef.current = ilceAdi;

  const resolvedIlId = ilId ? Number(ilId) : null;
  const resolvedIlceId = ilceId ? Number(ilceId) : null;
  const resolvedMahalleId = adresMahalleId ? Number(adresMahalleId) : null;
  const resolvedCaddeId = adresCaddeSokakId ? Number(adresCaddeSokakId) : null;
  const resolvedDisKapiId = adresDisKapiId ? Number(adresDisKapiId) : null;
  const resolvedIcKapiId = adresIcKapiId ? Number(adresIcKapiId) : null;

  const formatMahalleName = useCallback((raw?: string | null): string => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return '';
    const lower = trimmed.toLocaleLowerCase('tr-TR');
    if (
      lower.includes('mahallesi') ||
      /\bmah\.?$/i.test(lower) ||
      /\bmh\.?$/i.test(lower)
    ) {
      return trimmed;
    }
    return `${trimmed} Mahallesi`;
  }, []);

  const buildCombinedAddress = useCallback((chips: SelectedAddressChip[], extra: string): string => {
    const parts = [...chips.map((c) => c.label), extra.trim()].filter(Boolean);
    return parts.join(' ').trim();
  }, []);

  // İlçe kullanıcı tarafından değiştirildiğinde otomatik seçim hafızasını ve chip'leri sıfırla
  useEffect(() => {
    if (prevIlceIdRef.current !== null && prevIlceIdRef.current !== resolvedIlceId) {
      autoSelectedKeysRef.current.clear();
      lastHydratedKeyRef.current = '';
      setSelectedChips([]);
      setFreeText('');
    }
    prevIlceIdRef.current = resolvedIlceId;
  }, [resolvedIlceId]);

  // Tüm adres ID'leri dışarıdan sıfırlandıysa chip'leri temizle
  useEffect(() => {
    if (!resolvedMahalleId && !resolvedCaddeId && !resolvedDisKapiId && !resolvedIcKapiId) {
      lastHydratedKeyRef.current = '';
      if (selectedChips.length > 0) {
        setSelectedChips([]);
        setFreeText('');
      }
    }
  }, [resolvedMahalleId, resolvedCaddeId, resolvedDisKapiId, resolvedIcKapiId, selectedChips.length]);

  // Düzenle modu veya AdresSecici dönüşünde mevcut ID'lerden chip'leri çözümle
  useEffect(() => {
    if (!resolvedMahalleId && !resolvedCaddeId && !resolvedDisKapiId && !resolvedIcKapiId) return;

    const koyIdNum = adresKoyId ? Number(adresKoyId) : null;
    const hierarchyKey = [
      resolvedIlceId || '',
      koyIdNum || '',
      resolvedMahalleId || '',
      resolvedCaddeId || '',
      resolvedDisKapiId || '',
      resolvedIcKapiId || ''
    ].join(':');

    if (hierarchyKey === lastHydratedKeyRef.current) return;

    let cancelled = false;

    const hydrateChips = async () => {
      const nextChips: SelectedAddressChip[] = [];

      try {
        if (resolvedMahalleId) {
          let mahalleLabel = '';
          if (koyIdNum) {
            const res = await axios.get(`/api/AdresYonetimi/Mahalleler/${koyIdNum}`);
            const list = Array.isArray(res.data) ? res.data : [];
            const found = list.find((m: any) => Number(m.id) === resolvedMahalleId);
            if (found) mahalleLabel = formatMahalleName(found.gorunurAd || found.ad);
          } else if (resolvedIlceId) {
            const res = await axios.get('/api/AdresYonetimi/HizliAra', {
              params: { ilceId: resolvedIlceId, limit: 500 }
            });
            const list = Array.isArray(res.data) ? res.data : [];
            const found = list.find((m: any) => m.seviye === 'Mahalle' && Number(m.id) === resolvedMahalleId);
            if (found) mahalleLabel = formatMahalleName(found.ad);
          }
          if (mahalleLabel) {
            nextChips.push({ seviye: 'Mahalle', id: resolvedMahalleId, label: mahalleLabel });
          }
        }

        if (resolvedCaddeId && resolvedMahalleId) {
          const res = await axios.get(`/api/AdresYonetimi/CaddeSokaklar/${resolvedMahalleId}`);
          const list = Array.isArray(res.data) ? res.data : [];
          const found = list.find((c: any) => Number(c.id) === resolvedCaddeId);
          if (found) {
            nextChips.push({ seviye: 'CaddeSokak', id: resolvedCaddeId, label: found.gorunurAd || found.ad });
          }
        }

        if (resolvedDisKapiId && resolvedCaddeId) {
          const res = await axios.get(`/api/AdresYonetimi/DisKapilar/${resolvedCaddeId}`);
          const list = Array.isArray(res.data) ? res.data : [];
          const found = list.find((d: any) => Number(d.id) === resolvedDisKapiId);
          if (found) {
            nextChips.push({ seviye: 'DisKapi', id: resolvedDisKapiId, label: `No: ${found.gorunurAd || found.ad}` });
          }
        }

        if (resolvedIcKapiId && resolvedDisKapiId) {
          const res = await axios.get(`/api/AdresYonetimi/IcKapilar/${resolvedDisKapiId}`);
          const list = Array.isArray(res.data) ? res.data : [];
          const found = list.find((i: any) => Number(i.id) === resolvedIcKapiId);
          const rawAd = found ? String(found.gorunurAd || found.ad || '') : '';
          if (rawAd && !rawAd.toLocaleLowerCase('tr-TR').includes('yok')) {
            nextChips.push({ seviye: 'IcKapi', id: resolvedIcKapiId, label: `Daire: ${rawAd}` });
          }
        }
      } catch {
        // Ağ hatasında mevcut metni koru
      }

      if (cancelled || nextChips.length === 0) return;

      lastHydratedKeyRef.current = hierarchyKey;
      setSelectedChips(nextChips);

      // Mevcut açık adres metninden chip etiketlerini çıkarıp kalan serbest metni koru
      let remaining = (latestValueRef.current || '').trim();
      for (const chip of nextChips) {
        const escaped = chip.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        remaining = remaining.replace(new RegExp(escaped, 'gi'), '').trim();
        if (chip.seviye === 'Mahalle') {
          const shortMah = chip.label.replace(/\s+mahallesi$/i, '').trim();
          if (shortMah && shortMah !== chip.label) {
            const shortEsc = shortMah.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            remaining = remaining.replace(new RegExp(`^${shortEsc}\\b`, 'i'), '').trim();
          }
        }
      }
      const curIlceAdi = latestIlceAdiRef.current;
      const curIlAdi = latestIlAdiRef.current;
      if (curIlceAdi && curIlAdi) {
        const ilceEsc = curIlceAdi.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const ilEsc = curIlAdi.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        remaining = remaining.replace(new RegExp(`[-/,\\s]*${ilceEsc}\\s*/\\s*${ilEsc}$`, 'i'), '').trim();
      }
      setFreeText(remaining);
    };

    hydrateChips();
    return () => {
      cancelled = true;
    };
  }, [
    resolvedIlceId,
    adresKoyId,
    resolvedMahalleId,
    resolvedCaddeId,
    resolvedDisKapiId,
    resolvedIcKapiId,
    formatMahalleName
  ]);

  const getActiveStepLabel = (): string => {
    const targetLevel = editingChipLevel;
    if (targetLevel === 'Il' || (!targetLevel && !resolvedIlId)) return t('adres_seviye_il', 'İl Seçimi');
    if (targetLevel === 'Ilce' || (!targetLevel && !resolvedIlceId)) return t('adres_seviye_ilce', 'İlçe Seçimi');
    if (targetLevel === 'Mahalle') return t('adres_seviye_mahalle', 'Mahalle Seçimi');
    if (targetLevel === 'IcKapi' || (!targetLevel && resolvedDisKapiId && !resolvedIcKapiId)) return t('adres_seviye_ic_kapi', 'İç Kapı Seçimi');
    if (targetLevel === 'DisKapi' || (!targetLevel && resolvedCaddeId && !resolvedDisKapiId)) return t('adres_seviye_dis_kapi', 'Dış Kapı Seçimi');
    if (targetLevel === 'CaddeSokak' || (!targetLevel && resolvedMahalleId && !resolvedCaddeId)) return t('adres_seviye_cadde', 'Cadde / Sokak Seçimi');
    return t('adres_seviye_hizli', 'Mahalle / Sokak Önerileri');
  };

  const applySelection = useCallback((
    item: AcikAdresSuggestionItem,
    options?: { keepOpen?: boolean; focusInput?: boolean }
  ) => {
    const keepOpen = options?.keepOpen ?? true;
    const focusInput = options?.focusInput ?? true;
    setEditingChipLevel(null);

    if (!onSelectHierarchy) {
      onChange(item.ad);
      setIsOpen(false);
      return;
    }

    if (item.seviye === 'Il') {
      lastHydratedKeyRef.current = '';
      setSelectedChips([]);
      setFreeText('');
      onSelectHierarchy({
        adresIlId: item.id,
        ilAdi: item.ad,
        adresIlceId: null,
        ilceAdi: null,
        adresKoyId: null,
        adresMahalleId: null,
        adresCaddeSokakId: null,
        adresDisKapiId: null,
        adresIcKapiId: null,
        adres: ''
      });
      setIsOpen(keepOpen);
      if (focusInput) textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'Ilce') {
      lastHydratedKeyRef.current = '';
      setSelectedChips([]);
      setFreeText('');
      onSelectHierarchy({
        adresIlId: resolvedIlId,
        ilAdi: ilAdi || null,
        adresIlceId: item.id,
        ilceAdi: item.ad,
        adresKoyId: null,
        adresMahalleId: null,
        adresCaddeSokakId: null,
        adresDisKapiId: null,
        adresIcKapiId: null,
        adres: ''
      });
      setIsOpen(keepOpen);
      if (focusInput) textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'Mahalle') {
      const nextKoyId = item.koyId ?? (adresKoyId ? Number(adresKoyId) : null);
      lastHydratedKeyRef.current = [resolvedIlceId || '', nextKoyId || '', item.id, '', '', ''].join(':');
      const label = formatMahalleName(item.ad);
      const nextChips: SelectedAddressChip[] = [{ seviye: 'Mahalle', id: item.id, label }];
      setSelectedChips(nextChips);
      setFreeText('');
      onSelectHierarchy({
        adresKoyId: nextKoyId,
        adresMahalleId: item.id,
        adresCaddeSokakId: null,
        adresDisKapiId: null,
        adresIcKapiId: null,
        adres: buildCombinedAddress(nextChips, '')
      });
      setIsOpen(keepOpen);
      if (focusInput) textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'CaddeSokak') {
      const nextKoyId = item.koyId ?? (adresKoyId ? Number(adresKoyId) : null);
      const nextMahalleId = item.mahalleId ?? resolvedMahalleId ?? null;
      lastHydratedKeyRef.current = [resolvedIlceId || '', nextKoyId || '', nextMahalleId || '', item.id, '', ''].join(':');
      const nextChips: SelectedAddressChip[] = [];
      const existingMahalle = selectedChips.find((c) => c.seviye === 'Mahalle');
      if (existingMahalle) {
        nextChips.push(existingMahalle);
      } else if (item.mahalleId && item.mahalleAdi) {
        nextChips.push({
          seviye: 'Mahalle',
          id: item.mahalleId,
          label: formatMahalleName(item.mahalleAdi)
        });
      }
      nextChips.push({ seviye: 'CaddeSokak', id: item.id, label: item.ad });
      setSelectedChips(nextChips);
      setFreeText('');
      onSelectHierarchy({
        adresKoyId: nextKoyId,
        adresMahalleId: nextMahalleId,
        adresCaddeSokakId: item.id,
        adresDisKapiId: null,
        adresIcKapiId: null,
        adres: buildCombinedAddress(nextChips, '')
      });
      setIsOpen(keepOpen);
      if (focusInput) textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'DisKapi') {
      const nextKoyId = adresKoyId ? Number(adresKoyId) : null;
      lastHydratedKeyRef.current = [resolvedIlceId || '', nextKoyId || '', resolvedMahalleId || '', resolvedCaddeId || '', item.id, ''].join(':');
      const baseChips = selectedChips.filter((c) => c.seviye === 'Mahalle' || c.seviye === 'CaddeSokak');
      const nextChips: SelectedAddressChip[] = [
        ...baseChips,
        { seviye: 'DisKapi', id: item.id, label: `No: ${item.ad}` }
      ];
      setSelectedChips(nextChips);
      setFreeText('');
      justSelectedDisKapiRef.current = true;
      onSelectHierarchy({
        adresKoyId: nextKoyId,
        adresMahalleId: resolvedMahalleId ?? null,
        adresCaddeSokakId: resolvedCaddeId ?? null,
        adresDisKapiId: item.id,
        adresIcKapiId: null,
        adres: buildCombinedAddress(nextChips, '')
      });
      setIsOpen(keepOpen);
      if (focusInput) textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'IcKapi') {
      const nextKoyId = adresKoyId ? Number(adresKoyId) : null;
      lastHydratedKeyRef.current = [resolvedIlceId || '', nextKoyId || '', resolvedMahalleId || '', resolvedCaddeId || '', resolvedDisKapiId || '', item.id].join(':');
      const isYok = item.ad.toLocaleLowerCase('tr-TR').includes('yok');
      const baseChips = selectedChips.filter(
        (c) => c.seviye === 'Mahalle' || c.seviye === 'CaddeSokak' || c.seviye === 'DisKapi'
      );
      const nextChips: SelectedAddressChip[] = isYok
        ? baseChips
        : [...baseChips, { seviye: 'IcKapi', id: item.id, label: `Daire: ${item.ad}` }];
      setSelectedChips(nextChips);
      setFreeText('');
      onSelectHierarchy({
        adresKoyId: nextKoyId,
        adresMahalleId: resolvedMahalleId ?? null,
        adresCaddeSokakId: resolvedCaddeId ?? null,
        adresDisKapiId: resolvedDisKapiId ?? null,
        adresIcKapiId: item.id,
        adres: buildCombinedAddress(nextChips, '')
      });
      setIsOpen(false);
      setInternalMode('view');
    }
  }, [
    onSelectHierarchy,
    onChange,
    formatMahalleName,
    buildCombinedAddress,
    selectedChips,
    adresKoyId,
    resolvedMahalleId,
    resolvedCaddeId,
    resolvedDisKapiId
  ]);

  const fetchSuggestions = useCallback(async (searchText: string, autoMode = false) => {
    if (disabled || readOnly) {
      setSuggestions([]);
      return;
    }

    const seq = ++fetchSeqRef.current;
    setLoading(true);

    try {
      const normalizedQuery = (searchText || '')
        .replace(new RegExp(`[-/,\\s]*${ilceAdi || ''}[\\s/]*${ilAdi || ''}$`, 'i'), '')
        .trim();

      // -2. İl seçili değilse veya İl chip'ine tıklandıysa -> İller (tam liste)
      if (editingChipLevel === 'Il' || (!editingChipLevel && !resolvedIlId)) {
        const res = await axios.get('/api/AdresYonetimi/Iller');
        if (seq !== fetchSeqRef.current) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const sorted = [...list].sort((a: any, b: any) =>
          String(a.gorunurAd || a.ad || '').localeCompare(String(b.gorunurAd || b.ad || ''), 'tr-TR')
        );
        const filtered = normalizedQuery
          ? sorted.filter((item: any) =>
              String(item.gorunurAd || item.ad || '').toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
            )
          : sorted;
        const mapped: AcikAdresSuggestionItem[] = filtered.map((item: any) => ({
          seviye: 'Il',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad
        }));
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // -1. İlçe seçili değilse veya İlçe chip'ine tıklandıysa -> İlçeler (tam liste)
      if (editingChipLevel === 'Ilce' || (!editingChipLevel && !resolvedIlceId)) {
        if (!resolvedIlId) {
          setSuggestions([]);
          return;
        }
        let res = await axios.get(`/api/AdresYonetimi/Ilceler/${resolvedIlId}`);
        if (seq !== fetchSeqRef.current) return;
        let list = Array.isArray(res.data) ? res.data : [];
        if (list.length === 0) {
          const syncKey = `ilce:${resolvedIlId}`;
          if (!autoSyncedKeysRef.current.has(syncKey)) {
            autoSyncedKeysRef.current.add(syncKey);
            await axios.post(`/api/AdresYonetimi/SyncIlceler/${resolvedIlId}`).catch(() => {});
            res = await axios.get(`/api/AdresYonetimi/Ilceler/${resolvedIlId}`);
            if (seq !== fetchSeqRef.current) return;
            list = Array.isArray(res.data) ? res.data : [];
          }
        }
        const sorted = [...list].sort((a: any, b: any) =>
          String(a.gorunurAd || a.ad || '').localeCompare(String(b.gorunurAd || b.ad || ''), 'tr-TR')
        );
        const filtered = normalizedQuery
          ? sorted.filter((item: any) =>
              String(item.gorunurAd || item.ad || '').toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
            )
          : sorted;
        const mapped: AcikAdresSuggestionItem[] = filtered.map((item: any) => ({
          seviye: 'Ilce',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad
        }));
        if (!editingChipLevel && !normalizedQuery && list.length === 1 && mapped.length === 1) {
          const autoKey = `ilce:${resolvedIlId}`;
          if (!autoSelectedKeysRef.current.has(autoKey)) {
            autoSelectedKeysRef.current.add(autoKey);
            applySelection(mapped[0], { keepOpen: !autoMode, focusInput: !autoMode });
            return;
          }
        }
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // 0. İç kapı zaten seçiliyse ve bir chip düzenlenmiyorsa -> öneri açma
      if (resolvedIcKapiId && !editingChipLevel) {
        setSuggestions([]);
        setIsOpen(false);
        return;
      }

      // 1. İç Kapılar (sıradaki adım veya İç Kapı chip'ine tıklandıysa)
      if (editingChipLevel === 'IcKapi' || (!editingChipLevel && resolvedDisKapiId && !resolvedIcKapiId)) {
        if (!resolvedDisKapiId) {
          setSuggestions([]);
          return;
        }
        let res = await axios.get(`/api/AdresYonetimi/IcKapilar/${resolvedDisKapiId}`);
        if (seq !== fetchSeqRef.current) return;
        let list = Array.isArray(res.data) ? res.data : [];
        if (list.length === 0) {
          const syncKey = `icKapi:${resolvedDisKapiId}`;
          if (!autoSyncedKeysRef.current.has(syncKey)) {
            autoSyncedKeysRef.current.add(syncKey);
            await axios.post(`/api/AdresYonetimi/SyncIcKapilar/${resolvedDisKapiId}`).catch(() => {});
            res = await axios.get(`/api/AdresYonetimi/IcKapilar/${resolvedDisKapiId}`);
            if (seq !== fetchSeqRef.current) return;
            list = Array.isArray(res.data) ? res.data : [];
          }
        }
        if (!editingChipLevel && list.length === 0) {
          setSuggestions([]);
          setIsOpen(false);
          if (justSelectedDisKapiRef.current) {
            justSelectedDisKapiRef.current = false;
            setInternalMode('view');
          }
          return;
        }
        justSelectedDisKapiRef.current = false;
        const sorted = [...list].sort((a: any, b: any) =>
          String(a.gorunurAd || a.ad || '').localeCompare(String(b.gorunurAd || b.ad || ''), 'tr-TR', { numeric: true })
        );
        const filtered = normalizedQuery
          ? sorted.filter((item: any) =>
              String(item.gorunurAd || item.ad || '').toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
            )
          : sorted;
        const mapped: AcikAdresSuggestionItem[] = filtered.map((item: any) => ({
          seviye: 'IcKapi',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad,
          disKapiId: resolvedDisKapiId
        }));
        if (!editingChipLevel && !normalizedQuery && list.length === 1 && mapped.length === 1) {
          const autoKey = `icKapi:${resolvedDisKapiId}`;
          if (!autoSelectedKeysRef.current.has(autoKey)) {
            autoSelectedKeysRef.current.add(autoKey);
            applySelection(mapped[0], { keepOpen: false, focusInput: !autoMode });
            return;
          }
        }
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // 2. Dış Kapılar (sıradaki adım veya Dış Kapı chip'ine tıklandıysa)
      if (editingChipLevel === 'DisKapi' || (!editingChipLevel && resolvedCaddeId && !resolvedDisKapiId)) {
        if (!resolvedCaddeId) {
          setSuggestions([]);
          return;
        }
        let res = await axios.get(`/api/AdresYonetimi/DisKapilar/${resolvedCaddeId}`);
        if (seq !== fetchSeqRef.current) return;
        let list = Array.isArray(res.data) ? res.data : [];
        if (list.length === 0) {
          const syncKey = `disKapi:${resolvedCaddeId}`;
          if (!autoSyncedKeysRef.current.has(syncKey)) {
            autoSyncedKeysRef.current.add(syncKey);
            await axios.post(`/api/AdresYonetimi/SyncDisKapilar/${resolvedCaddeId}`).catch(() => {});
            res = await axios.get(`/api/AdresYonetimi/DisKapilar/${resolvedCaddeId}`);
            if (seq !== fetchSeqRef.current) return;
            list = Array.isArray(res.data) ? res.data : [];
          }
        }
        if (!editingChipLevel && list.length === 0) {
          setSuggestions([]);
          setIsOpen(false);
          return;
        }
        const sorted = [...list].sort((a: any, b: any) =>
          String(a.gorunurAd || a.ad || '').localeCompare(String(b.gorunurAd || b.ad || ''), 'tr-TR', { numeric: true })
        );
        const filtered = normalizedQuery
          ? sorted.filter((item: any) =>
              String(item.gorunurAd || item.ad || '').toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
            )
          : sorted;
        const mapped: AcikAdresSuggestionItem[] = filtered.map((item: any) => ({
          seviye: 'DisKapi',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad,
          caddeSokakId: resolvedCaddeId
        }));
        if (!editingChipLevel && !normalizedQuery && list.length === 1 && mapped.length === 1) {
          const autoKey = `disKapi:${resolvedCaddeId}`;
          if (!autoSelectedKeysRef.current.has(autoKey)) {
            autoSelectedKeysRef.current.add(autoKey);
            applySelection(mapped[0], { keepOpen: !autoMode, focusInput: !autoMode });
            return;
          }
        }
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // 3. Cadde/Sokaklar (sıradaki adım veya Sokak chip'ine tıklandıysa)
      if (editingChipLevel === 'CaddeSokak' || (!editingChipLevel && resolvedMahalleId && !resolvedCaddeId)) {
        if (!resolvedMahalleId) {
          setSuggestions([]);
          return;
        }
        let res = await axios.get(`/api/AdresYonetimi/CaddeSokaklar/${resolvedMahalleId}`);
        if (seq !== fetchSeqRef.current) return;
        let list = Array.isArray(res.data) ? res.data : [];
        if (list.length === 0) {
          const syncKey = `cadde:${resolvedMahalleId}`;
          if (!autoSyncedKeysRef.current.has(syncKey)) {
            autoSyncedKeysRef.current.add(syncKey);
            await axios.post(`/api/AdresYonetimi/SyncCaddeSokaklar/${resolvedMahalleId}`).catch(() => {});
            res = await axios.get(`/api/AdresYonetimi/CaddeSokaklar/${resolvedMahalleId}`);
            if (seq !== fetchSeqRef.current) return;
            list = Array.isArray(res.data) ? res.data : [];
          }
        }
        const filtered = normalizedQuery
          ? list.filter((item: any) =>
              (item.gorunurAd || item.ad || '').toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
            )
          : list;
        const mapped: AcikAdresSuggestionItem[] = filtered.map((item: any) => ({
          seviye: 'CaddeSokak',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad,
          subtitle: t('cadde_sokak_etiket', 'Cadde / Sokak'),
          koyId: adresKoyId ? Number(adresKoyId) : undefined,
          mahalleId: resolvedMahalleId,
          caddeSokakId: Number(item.id),
          caddeSokakAdi: item.gorunurAd || item.ad
        }));
        if (!editingChipLevel && !normalizedQuery && list.length === 1 && mapped.length === 1) {
          const autoKey = `cadde:${resolvedMahalleId}`;
          if (!autoSelectedKeysRef.current.has(autoKey)) {
            autoSelectedKeysRef.current.add(autoKey);
            applySelection(mapped[0], { keepOpen: !autoMode, focusInput: !autoMode });
            return;
          }
        }
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // 3b. Mahalle chip'ine tıklandıysa -> yalnızca Mahalleler
      if (editingChipLevel === 'Mahalle' && resolvedIlceId) {
        const res = await axios.get('/api/AdresYonetimi/HizliAra', {
          params: {
            ilceId: resolvedIlceId,
            q: normalizedQuery,
            limit: 500
          }
        });
        if (seq !== fetchSeqRef.current) return;
        const list = (Array.isArray(res.data) ? res.data : []).filter((i: any) => i.seviye !== 'CaddeSokak');
        const mapped: AcikAdresSuggestionItem[] = list.map((item: any) => ({
          seviye: 'Mahalle',
          id: Number(item.id),
          ad: formatMahalleName(item.ad),
          subtitle: `${item.koyAdi || ''}`,
          koyId: item.koyId ? Number(item.koyId) : undefined,
          koyAdi: item.koyAdi,
          mahalleId: item.mahalleId ? Number(item.mahalleId) : Number(item.id),
          mahalleAdi: item.mahalleAdi || item.ad
        }));
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // 4. İlçe genelinde Hibrit Hızlı Arama (Mahalle + Cadde/Sokak)
      const res = await axios.get('/api/AdresYonetimi/HizliAra', {
        params: {
          ilceId: resolvedIlceId,
          q: normalizedQuery,
          limit: 250
        }
      });
      if (seq !== fetchSeqRef.current) return;
      const list = Array.isArray(res.data) ? res.data : [];
      const mapped: AcikAdresSuggestionItem[] = list.map((item: any) => ({
        seviye: item.seviye === 'CaddeSokak' ? 'CaddeSokak' : 'Mahalle',
        id: Number(item.id),
        ad: item.seviye === 'CaddeSokak' ? item.ad : formatMahalleName(item.ad),
        subtitle: item.seviye === 'CaddeSokak'
          ? `${formatMahalleName(item.mahalleAdi)}${item.koyAdi && item.koyAdi !== item.mahalleAdi ? ` • ${item.koyAdi}` : ''}`
          : `${item.koyAdi || ''}`,
        koyId: item.koyId ? Number(item.koyId) : undefined,
        koyAdi: item.koyAdi,
        mahalleId: item.mahalleId ? Number(item.mahalleId) : undefined,
        mahalleAdi: item.mahalleAdi,
        caddeSokakId: item.caddeSokakId ? Number(item.caddeSokakId) : undefined,
        caddeSokakAdi: item.caddeSokakAdi
      }));

      // Tek sonuç varsa (ör. ilçede yalnızca "Merkez" varsa) kendiliğinden seç
      if (!normalizedQuery && mapped.length === 1) {
        const autoKey = `hizli:${resolvedIlceId}`;
        if (!autoSelectedKeysRef.current.has(autoKey)) {
          autoSelectedKeysRef.current.add(autoKey);
          applySelection(mapped[0], { keepOpen: !autoMode, focusInput: !autoMode });
          return;
        }
      }

      setSuggestions(mapped);
      setActiveIndex(mapped.length > 0 ? 0 : -1);
    } catch {
      if (seq === fetchSeqRef.current) {
        setSuggestions([]);
      }
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [
    resolvedIlceId,
    resolvedMahalleId,
    resolvedCaddeId,
    resolvedDisKapiId,
    resolvedIcKapiId,
    adresKoyId,
    ilAdi,
    ilceAdi,
    disabled,
    readOnly,
    t,
    formatMahalleName,
    applySelection,
    editingChipLevel
  ]);

  const handleRefreshSuggestions = async () => {
    if (refreshing || loading) return;
    setRefreshing(true);
    try {
      const targetLevel = editingChipLevel;
      if (targetLevel === 'Il' || (!targetLevel && !resolvedIlId)) {
        await axios.post('/api/AdresYonetimi/SyncIller').catch(() => {});
      } else if (targetLevel === 'Ilce' || (!targetLevel && !resolvedIlceId)) {
        if (resolvedIlId) await axios.post(`/api/AdresYonetimi/SyncIlceler/${resolvedIlId}`).catch(() => {});
      } else if (targetLevel === 'IcKapi' || (!targetLevel && resolvedDisKapiId && !resolvedIcKapiId)) {
        if (resolvedDisKapiId) await axios.post(`/api/AdresYonetimi/SyncIcKapilar/${resolvedDisKapiId}`).catch(() => {});
      } else if (targetLevel === 'DisKapi' || (!targetLevel && resolvedCaddeId && !resolvedDisKapiId)) {
        if (resolvedCaddeId) await axios.post(`/api/AdresYonetimi/SyncDisKapilar/${resolvedCaddeId}`).catch(() => {});
      } else if (targetLevel === 'CaddeSokak' || (!targetLevel && resolvedMahalleId && !resolvedCaddeId)) {
        if (resolvedMahalleId) await axios.post(`/api/AdresYonetimi/SyncCaddeSokaklar/${resolvedMahalleId}`).catch(() => {});
      } else if (targetLevel === 'Mahalle' || (!targetLevel && resolvedIlceId)) {
        if (adresKoyId) {
          await axios.post(`/api/AdresYonetimi/SyncMahalleler/${Number(adresKoyId)}`).catch(() => {});
        } else if (resolvedIlceId) {
          await axios.post(`/api/AdresYonetimi/SyncKoyler/${resolvedIlceId}`).catch(() => {});
          const koyRes = await axios.get(`/api/AdresYonetimi/Koyler/${resolvedIlceId}`).catch(() => ({ data: [] }));
          const koyList = Array.isArray(koyRes.data) ? koyRes.data : [];
          for (const koy of koyList.slice(0, 10)) {
            if (koy?.id) {
              await axios.post(`/api/AdresYonetimi/SyncMahalleler/${Number(koy.id)}`).catch(() => {});
            }
          }
        }
      }
      const queryToUse = editingChipLevel ? '' : (!resolvedIlceId || selectedChips.length > 0 ? freeText : value);
      await fetchSuggestions(queryToUse, false);
    } finally {
      setRefreshing(false);
    }
  };

  // Açık adres boşken ilçe seçiliyse tek sonuç (ör. "Merkez") kontrolünü otomatik yap
  useEffect(() => {
    if (!resolvedIlceId || disabled || readOnly) return;
    if (value?.trim() || resolvedMahalleId || resolvedCaddeId) return;
    const autoKey = `hizli:${resolvedIlceId}`;
    if (autoSelectedKeysRef.current.has(autoKey)) return;
    fetchSuggestions('', true);
  }, [resolvedIlceId, value, resolvedMahalleId, resolvedCaddeId, disabled, readOnly, fetchSuggestions]);

  useEffect(() => {
    if (!isOpen) return;
    const queryToUse = editingChipLevel ? '' : (!resolvedIlceId || selectedChips.length > 0 ? freeText : value);
    const timer = setTimeout(() => {
      fetchSuggestions(queryToUse, false);
    }, 180);
    return () => clearTimeout(timer);
  }, [isOpen, editingChipLevel, resolvedIlceId, value, freeText, selectedChips.length, fetchSuggestions]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inWrapper = wrapperRef.current && wrapperRef.current.contains(target);
      const inDropdown = dropdownRef.current && dropdownRef.current.contains(target);
      if (!inWrapper && !inDropdown) {
        setIsOpen(false);
        setEditingChipLevel(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);

    const handleWindowBlur = () => {
      if (document.activeElement === textareaRef.current) {
        suppressWindowFocusRef.current = true;
      }
      setIsOpen(false);
      setEditingChipLevel(null);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && document.activeElement === textareaRef.current) {
        suppressWindowFocusRef.current = true;
        setIsOpen(false);
        setEditingChipLevel(null);
      }
    };

    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setDropdownPos(null);
      return;
    }

    const updatePosition = (e?: Event) => {
      if (e && e.target instanceof Node && dropdownRef.current?.contains(e.target)) {
        return;
      }
      const el = inputBoxRef.current || textareaRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const availableBelow = window.innerHeight - rect.bottom - 16;
      setDropdownPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        maxHeight: Math.max(160, Math.min(300, availableBelow))
      });
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, selectedChips.length]);

  const handleRemoveLocationChip = (level: 'Il' | 'Ilce') => {
    lastHydratedKeyRef.current = '';
    setSelectedChips([]);
    setFreeText('');

    if (onSelectHierarchy) {
      if (level === 'Il') {
        onSelectHierarchy({
          adresIlId: null,
          ilAdi: null,
          adresIlceId: null,
          ilceAdi: null,
          adresKoyId: null,
          adresMahalleId: null,
          adresCaddeSokakId: null,
          adresDisKapiId: null,
          adresIcKapiId: null,
          adres: ''
        });
      } else {
        onSelectHierarchy({
          adresIlId: resolvedIlId,
          ilAdi: ilAdi || null,
          adresIlceId: null,
          ilceAdi: null,
          adresKoyId: null,
          adresMahalleId: null,
          adresCaddeSokakId: null,
          adresDisKapiId: null,
          adresIcKapiId: null,
          adres: ''
        });
      }
    }
    setIsOpen(true);
    textareaRef.current?.focus();
  };

  const handleRemoveChip = (seviye: SelectedAddressChip['seviye']) => {
    const order: SelectedAddressChip['seviye'][] = ['Mahalle', 'CaddeSokak', 'DisKapi', 'IcKapi'];
    const targetIdx = order.indexOf(seviye);
    const remainingChips = selectedChips.filter((c) => order.indexOf(c.seviye) < targetIdx);
    setSelectedChips(remainingChips);
    const combined = buildCombinedAddress(remainingChips, freeText);

    if (onSelectHierarchy) {
      onSelectHierarchy({
        adresKoyId: targetIdx === 0 ? null : (adresKoyId ? Number(adresKoyId) : null),
        adresMahalleId: targetIdx <= 0 ? null : resolvedMahalleId,
        adresCaddeSokakId: targetIdx <= 1 ? null : resolvedCaddeId,
        adresDisKapiId: targetIdx <= 2 ? null : resolvedDisKapiId,
        adresIcKapiId: null,
        adres: combined
      });
    } else {
      onChange(combined);
    }

    if (resolvedIlceId) {
      setIsOpen(true);
    }
    textareaRef.current?.focus();
  };

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return;
    const itemEl = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    itemEl?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isOpen, activeIndex]);

  const getGridColumnCount = (): number => {
    const listEl = listRef.current;
    if (!listEl) return 1;
    const children = Array.from(listEl.children) as HTMLElement[];
    if (children.length <= 1) return 1;
    const firstTop = children[0].offsetTop;
    let cols = 0;
    for (const child of children) {
      if (child.offsetTop === firstTop) cols++;
      else break;
    }
    return Math.max(1, cols);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isOpen || suggestions.length === 0) return;

    const len = suggestions.length;
    const cols = getGridColumnCount();
    const isGrid = cols > 1;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => {
        if (prev < 0) return 0;
        if (isGrid) return prev + cols < len ? prev + cols : prev;
        return prev < len - 1 ? prev + 1 : 0;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => {
        if (prev < 0) return 0;
        if (isGrid) return prev - cols >= 0 ? prev - cols : prev;
        return prev > 0 ? prev - 1 : len - 1;
      });
    } else if (e.key === 'ArrowRight' && isGrid) {
      e.preventDefault();
      setActiveIndex((prev) => (prev < len - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowLeft' && isGrid) {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : len - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < len) {
      e.preventDefault();
      applySelection(suggestions[activeIndex], { keepOpen: true, focusInput: true });
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setEditingChipLevel(null);
    }
  };

  const getItemLevelLabel = (seviye: AcikAdresSuggestionItem['seviye']): string => {
    switch (seviye) {
      case 'Il':
        return t('il', 'İl');
      case 'Ilce':
        return t('ilce', 'İlçe');
      case 'Mahalle':
        return t('mahalle', 'Mahalle');
      case 'CaddeSokak':
        return t('sokak', 'Sokak');
      case 'DisKapi':
        return t('dis_kapi', 'Dış Kapı');
      case 'IcKapi':
        return t('ic_kapi', 'İç Kapı');
    }
  };

  const effectiveMode: 'edit' | 'view' = readOnly ? 'view' : (displayMode ?? internalMode);
  const canToggleMode = !displayMode && !disabled && !readOnly;

  const handleSwitchToEdit = () => {
    if (!canToggleMode) return;
    setInternalMode('edit');
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleSwitchToView = () => {
    if (!canToggleMode) return;
    setIsOpen(false);
    setInternalMode('view');
  };

  const toTurkishTitleCase = (raw?: string | null): string => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return '';
    return trimmed
      .toLocaleLowerCase('tr-TR')
      .split(/\s+/)
      .map((w) => (w ? w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1) : ''))
      .join(' ');
  };

  const formatUserFriendlyAddress = (): string => {
    const base = (value || '').trim();
    const ilceFormatted = toTurkishTitleCase(ilceAdi);
    const ilFormatted = toTurkishTitleCase(ilAdi);
    const locSuffix = [ilceFormatted, ilFormatted].filter(Boolean).join(' / ');

    if (!base) {
      return locSuffix;
    }

    if (locSuffix) {
      const lowerBase = base.toLocaleLowerCase('tr-TR');
      const lowerSuffix = locSuffix.toLocaleLowerCase('tr-TR');
      if (lowerBase.includes(lowerSuffix)) {
        return base;
      }
      return `${base} ${locSuffix}`;
    }

    return base;
  };

  const resolvedHasError = Boolean(hasError || error);

  if (effectiveMode === 'view') {
    const friendlyText = formatUserFriendlyAddress();
    return (
      <div className={`acik-adres-field-wrap ${className}`}>
        {label && (
          <label className="form-label">
            {label} {required && <span className="required-mark">*</span>}
          </label>
        )}
        <div
          className={`acik-adres-view-box ${!friendlyText ? 'is-empty' : ''} ${canToggleMode ? 'is-interactive' : ''} ${resolvedHasError ? 'is-invalid' : ''}`}
          onClick={canToggleMode ? handleSwitchToEdit : undefined}
          title={canToggleMode ? t('adresi_duzenle', 'Adresi düzenle') : undefined}
        >
          <MapPin size={16} className="acik-adres-view-icon" />
          <span className="acik-adres-view-text">
            {friendlyText || t('adres_belirtilmemis', 'Adres belirtilmemiş')}
          </span>
          {canToggleMode && (
            <button
              type="button"
              className="acik-adres-mode-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleSwitchToEdit();
              }}
              title={t('adresi_duzenle', 'Adresi düzenle')}
              aria-label={t('adresi_duzenle', 'Adresi düzenle')}
            >
              <Pencil size={13} />
            </button>
          )}
        </div>
        {error && <FieldError error={error} />}
      </div>
    );
  }

  const textareaDisplayValue = selectedChips.length > 0 ? freeText : (!resolvedIlceId && !value ? freeText : value);
  const hasLocationChips = Boolean((ilId && ilAdi) || (ilceId && ilceAdi));
  const hasAnyChip = hasLocationChips || selectedChips.length > 0;
  const hasAnyContent = Boolean((value || '').trim() || hasAnyChip);

  return (
    <div ref={wrapperRef} className={`acik-adres-autocomplete ${className}`}>
      {label && (
        <label className="form-label">
          {label} {required && <span className="required-mark">*</span>}
        </label>
      )}
      <div
        ref={inputBoxRef}
        className={`acik-adres-input-box ${resolvedHasError ? 'is-invalid' : ''} ${disabled ? 'is-disabled' : ''}`}
      >
        {hasAnyChip ? (
          <div className="acik-adres-input-top">
            <div className="acik-adres-chips">
              {ilId && ilAdi && (
                <span
                  className={`acik-adres-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'Il' ? 'is-editing' : ''}`}
                  onMouseDown={(e) => {
                    if (disabled || readOnly) return;
                    e.preventDefault();
                    setEditingChipLevel('Il');
                    setIsOpen(true);
                  }}
                  title={!disabled && !readOnly ? t('il_degistir', 'İli değiştirmek için tıklayın') : undefined}
                >
                  <span>{ilAdi}</span>
                  {!disabled && !readOnly && (
                    <button
                      type="button"
                      className="acik-adres-chip-remove"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditingChipLevel(null);
                        handleRemoveLocationChip('Il');
                      }}
                      aria-label={t('kaldir', 'Kaldır')}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              )}
              {ilceId && ilceAdi && (
                <span
                  className={`acik-adres-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'Ilce' ? 'is-editing' : ''}`}
                  onMouseDown={(e) => {
                    if (disabled || readOnly) return;
                    e.preventDefault();
                    setEditingChipLevel('Ilce');
                    setIsOpen(true);
                  }}
                  title={!disabled && !readOnly ? t('ilce_degistir', 'İlçeyi değiştirmek için tıklayın') : undefined}
                >
                  <span>{ilceAdi}</span>
                  {!disabled && !readOnly && (
                    <button
                      type="button"
                      className="acik-adres-chip-remove"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditingChipLevel(null);
                        handleRemoveLocationChip('Ilce');
                      }}
                      aria-label={t('kaldir', 'Kaldır')}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              )}
              {selectedChips.map((chip) => (
                <span
                  key={`${chip.seviye}-${chip.id}`}
                  className={`acik-adres-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === chip.seviye ? 'is-editing' : ''}`}
                  onMouseDown={(e) => {
                    if (disabled || readOnly) return;
                    e.preventDefault();
                    setEditingChipLevel(chip.seviye);
                    setIsOpen(true);
                  }}
                  title={!disabled && !readOnly ? t('secenegi_degistir', 'Seçeneği değiştirmek için tıklayın') : undefined}
                >
                  <span>{chip.label}</span>
                  {!disabled && !readOnly && (
                    <button
                      type="button"
                      className="acik-adres-chip-remove"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditingChipLevel(null);
                        handleRemoveChip(chip.seviye);
                      }}
                      aria-label={t('kaldir', 'Kaldır')}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>
            {canToggleMode && hasAnyContent && (
              <button
                type="button"
                className="acik-adres-mode-btn"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSwitchToView();
                }}
                title={t('kullanici_dostu_gorunum', 'Kullanıcı dostu görünüm')}
                aria-label={t('kullanici_dostu_gorunum', 'Kullanıcı dostu görünüm')}
              >
                <Eye size={14} />
              </button>
            )}
          </div>
        ) : (
          canToggleMode && hasAnyContent && (
            <button
              type="button"
              className="acik-adres-mode-btn is-floating"
              onMouseDown={(e) => {
                e.preventDefault();
                handleSwitchToView();
              }}
              title={t('kullanici_dostu_gorunum', 'Kullanıcı dostu görünüm')}
              aria-label={t('kullanici_dostu_gorunum', 'Kullanıcı dostu görünüm')}
            >
              <Eye size={14} />
            </button>
          )
        )}

        <textarea
          ref={textareaRef}
          className="acik-adres-textarea"
          rows={rows}
          value={textareaDisplayValue}
          onChange={(e) => {
            const nextText = e.target.value;
            if (!resolvedIlceId) {
              setFreeText(nextText);
            } else if (selectedChips.length > 0) {
              setFreeText(nextText);
              onChange(buildCombinedAddress(selectedChips, nextText));
            } else {
              if (
                !nextText.trim() &&
                onSelectHierarchy &&
                (resolvedMahalleId || resolvedCaddeId || resolvedDisKapiId || resolvedIcKapiId)
              ) {
                onSelectHierarchy({
                  adresKoyId: null,
                  adresMahalleId: null,
                  adresCaddeSokakId: null,
                  adresDisKapiId: null,
                  adresIcKapiId: null,
                  adres: ''
                });
              } else {
                onChange(nextText);
              }
            }
            if (!resolvedIcKapiId && !isOpen) setIsOpen(true);
          }}
          onMouseDown={() => {
            suppressWindowFocusRef.current = false;
          }}
          onFocus={() => {
            if (suppressWindowFocusRef.current) {
              suppressWindowFocusRef.current = false;
              return;
            }
            if (!resolvedIcKapiId && !disabled && !readOnly) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            !resolvedIlId
              ? t('acik_adres_il_placeholder', 'İl seçin veya yazın...')
              : !resolvedIlceId
                ? t('acik_adres_ilce_placeholder', 'İlçe seçin veya yazın...')
                : selectedChips.length > 0
                  ? t('acik_adres_devam_placeholder', 'Sokak, kapı no veya ek tarif yazın...')
                  : placeholder
          }
          disabled={disabled}
          readOnly={readOnly}
        />
      </div>
      {error && <FieldError error={error} />}

      {isOpen && (!resolvedIcKapiId || editingChipLevel !== null) && !disabled && !readOnly && (loading || refreshing || suggestions.length > 0) && dropdownPos &&
        createPortal(
          <div
            ref={dropdownRef}
            className="acik-adres-dropdown"
            style={{
              position: 'fixed',
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              maxHeight: dropdownPos.maxHeight,
              marginTop: 0,
              zIndex: 9999
            }}
          >
            <div className="acik-adres-dropdown-header">
              <span className="acik-adres-dropdown-title">
                <Navigation size={12} />
                {getActiveStepLabel()}
              </span>
              <div className="acik-adres-dropdown-actions">
                {(loading || refreshing) && <Loader2 size={13} className="spinning" />}
                <button
                  type="button"
                  className="acik-adres-refresh-btn"
                  disabled={loading || refreshing}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleRefreshSuggestions();
                  }}
                  title={t('listeyi_yenile', 'Listeyi yenile')}
                >
                  <RefreshCw size={12} className={refreshing ? 'spinning' : ''} />
                  <span>{t('yenile', 'Yenile')}</span>
                </button>
              </div>
            </div>

            <div
              ref={listRef}
              className={`acik-adres-dropdown-list ${
                suggestions.every((s) => s.seviye === 'Il' || s.seviye === 'Ilce')
                  ? 'is-grid'
                  : suggestions.every((s) => s.seviye === 'DisKapi' || s.seviye === 'IcKapi')
                    ? 'is-grid-compact'
                    : ''
              }`}
            >
              {suggestions.map((item, idx) => (
                <button
                  key={`${item.seviye}-${item.id}`}
                  type="button"
                  className={`acik-adres-dropdown-item ${idx === activeIndex ? 'is-active' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySelection(item, { keepOpen: true, focusInput: true });
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                >
                  <MapPin size={14} className="acik-adres-dropdown-item-icon" />
                  <div className="acik-adres-dropdown-item-body">
                    {(item.seviye === 'Mahalle' || item.seviye === 'CaddeSokak') && (
                      <span className="acik-adres-dropdown-item-level">
                        {getItemLevelLabel(item.seviye)}
                      </span>
                    )}
                    <span className="acik-adres-dropdown-item-title">{item.ad}</span>
                    {item.subtitle && (
                      <span className="acik-adres-dropdown-item-sub">{item.subtitle}</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default AcikAdresAutocomplete;
