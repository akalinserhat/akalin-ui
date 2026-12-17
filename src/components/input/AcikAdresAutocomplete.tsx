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
import { MapPin, Loader2, Navigation, X, Pencil, RefreshCw, Check, CheckCheck, ChevronRight } from 'lucide-react';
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

export type AcikAdresModu = 'tam' | 'bolge';

export interface AcikAdresBolgeSecimItem {
  id: number;
  ad: string;
  koyId?: number | null;
}

export interface AcikAdresBolgeValue {
  iller: AcikAdresBolgeSecimItem[];
  ilceler: AcikAdresBolgeSecimItem[];
  mahalleler: AcikAdresBolgeSecimItem[];
  caddeSokaklar: AcikAdresBolgeSecimItem[];
  tumIller?: boolean;
  tumIlceler?: boolean;
  tumMahalleler?: boolean;
  tumCaddeSokaklar?: boolean;
  ozet?: string;
}

export const EMPTY_ACIK_ADRES_BOLGE: AcikAdresBolgeValue = {
  iller: [],
  ilceler: [],
  mahalleler: [],
  caddeSokaklar: [],
  tumIller: false,
  tumIlceler: false,
  tumMahalleler: false,
  tumCaddeSokaklar: false,
  ozet: ''
};

export const buildBolgeOzet = (b?: AcikAdresBolgeValue | null): string => {
  if (!b) return '';
  if (b.tumIller) return 'Tüm İller';
  if (!b.iller || b.iller.length === 0) return '';
  if (b.iller.length > 1) {
    return b.iller.map((i) => i.ad).join(', ');
  }
  const parts: string[] = [b.iller[0].ad];
  if (b.tumIlceler) {
    parts.push('Tüm İlçeler');
    return parts.join(' > ');
  }
  if (b.ilceler.length === 0) {
    return parts.join(' > ');
  }
  if (b.ilceler.length > 1) {
    parts.push(b.ilceler.map((i) => i.ad).join(', '));
    return parts.join(' > ');
  }
  parts.push(b.ilceler[0].ad);
  if (b.tumMahalleler) {
    parts.push('Tüm Mahalleler');
    return parts.join(' > ');
  }
  if (b.mahalleler.length === 0) {
    return parts.join(' > ');
  }
  if (b.mahalleler.length > 1) {
    parts.push(b.mahalleler.map((m) => m.ad).join(', '));
    return parts.join(' > ');
  }
  parts.push(b.mahalleler[0].ad);
  if (b.tumCaddeSokaklar) {
    parts.push('Tüm Cadde / Sokaklar');
    return parts.join(' > ');
  }
  if (b.caddeSokaklar.length === 0) {
    return parts.join(' > ');
  }
  parts.push(b.caddeSokaklar.map((c) => c.ad).join(', '));
  return parts.join(' > ');
};

export interface AcikAdresAutocompleteProps {
  /**
   * 'tam': Tekil kesin açık adres girişi (varsayılan)
   * 'bolge': İl / İlçe / Mahalle / Cadde-Sokak bazlı çoklu bölge seçimi
   */
  adresModu?: AcikAdresModu;
  value?: string;
  onChange?: (text: string) => void;
  bolgeValue?: AcikAdresBolgeValue | null;
  onBolgeChange?: (bolge: AcikAdresBolgeValue) => void;
  onSelectHierarchy?: (patch: AcikAdresHierarchyPatch) => void;
  onComplete?: () => void;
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
  adresModu = 'tam',
  value = '',
  onChange,
  bolgeValue,
  onBolgeChange,
  onSelectHierarchy,
  onComplete,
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
  const isBolgeMode = adresModu === 'bolge';
  const [internalBolge, setInternalBolge] = useState<AcikAdresBolgeValue>(() => bolgeValue || EMPTY_ACIK_ADRES_BOLGE);
  const activeBolge: AcikAdresBolgeValue = isBolgeMode ? (bolgeValue ?? internalBolge) : EMPTY_ACIK_ADRES_BOLGE;
  const [bolgeSearchText, setBolgeSearchText] = useState('');

  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AcikAdresSuggestionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedChips, setSelectedChips] = useState<SelectedAddressChip[]>([]);
  const [freeText, setFreeText] = useState('');
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const [internalMode, setInternalMode] = useState<'edit' | 'view'>(() => {
    if (readOnly) return 'view';
    if (adresModu === 'bolge') {
      return Boolean(bolgeValue && (bolgeValue.tumIller || (bolgeValue.iller && bolgeValue.iller.length > 0)))
        ? 'view'
        : 'edit';
    }
    return Boolean(adresIcKapiId) ? 'view' : 'edit';
  });
  const prevAdresIcKapiIdRef = useRef<number | string | null | undefined>(adresIcKapiId);

  useEffect(() => {
    const prevId = prevAdresIcKapiIdRef.current;
    prevAdresIcKapiIdRef.current = adresIcKapiId;
    if (
      !displayMode &&
      !readOnly &&
      adresModu !== 'bolge' &&
      !prevId &&
      Boolean(adresIcKapiId) &&
      document.activeElement !== textareaRef.current
    ) {
      setInternalMode('view');
    } else if (
      !displayMode &&
      !readOnly &&
      adresModu !== 'bolge' &&
      Boolean(prevId) &&
      !adresIcKapiId &&
      !value
    ) {
      setInternalMode('edit');
    }
  }, [adresIcKapiId, value, displayMode, readOnly, adresModu]);
  const [editingChipLevel, setEditingChipLevel] = useState<AcikAdresSuggestionItem['seviye'] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [currentBolgeFullItems, setCurrentBolgeFullItems] = useState<AcikAdresSuggestionItem[]>([]);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputBoxRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fetchSeqRef = useRef(0);
  const fullBolgeListCacheRef = useRef<Map<string, AcikAdresSuggestionItem[]>>(new Map());
  const autoSelectedKeysRef = useRef<Set<string>>(new Set());
  const autoSyncedKeysRef = useRef<Set<string>>(new Set());
  const suppressWindowFocusRef = useRef(false);
  const pointerDownInsideRef = useRef(false);
  const latestCanAutoCompleteRef = useRef(false);
  const latestActiveBolgeRef = useRef<AcikAdresBolgeValue>(activeBolge);
  latestActiveBolgeRef.current = activeBolge;
  const justSelectedDisKapiRef = useRef(false);
  const prevIlceIdRef = useRef<number | null>(null);
  const lastHydratedKeyRef = useRef<string>('');
  const latestValueRef = useRef(value);
  const latestIlAdiRef = useRef(ilAdi);
  const latestIlceAdiRef = useRef(ilceAdi);
  latestValueRef.current = value;
  latestIlAdiRef.current = ilAdi;
  latestIlceAdiRef.current = ilceAdi;

  const resolvedIlId = isBolgeMode
    ? (activeBolge.iller.length === 1 ? activeBolge.iller[0].id : null)
    : (ilId ? Number(ilId) : null);
  const resolvedIlceId = isBolgeMode
    ? (activeBolge.ilceler.length === 1 ? activeBolge.ilceler[0].id : null)
    : (ilceId ? Number(ilceId) : null);
  const resolvedMahalleId = isBolgeMode
    ? (activeBolge.mahalleler.length === 1 ? activeBolge.mahalleler[0].id : null)
    : (adresMahalleId ? Number(adresMahalleId) : null);
  const resolvedCaddeId = isBolgeMode ? null : (adresCaddeSokakId ? Number(adresCaddeSokakId) : null);
  const resolvedDisKapiId = isBolgeMode ? null : (adresDisKapiId ? Number(adresDisKapiId) : null);
  const resolvedIcKapiId = isBolgeMode ? null : (adresIcKapiId ? Number(adresIcKapiId) : null);
  const effectiveIlAdi = isBolgeMode ? (activeBolge.iller[0]?.ad ?? null) : ilAdi;
  const effectiveIlceAdi = isBolgeMode ? (activeBolge.ilceler[0]?.ad ?? null) : ilceAdi;
  const effectiveKoyId = isBolgeMode
    ? (activeBolge.mahalleler.length === 1 ? (activeBolge.mahalleler[0].koyId ?? null) : null)
    : (adresKoyId ? Number(adresKoyId) : null);

  const commitBolge = useCallback((next: AcikAdresBolgeValue) => {
    const ozet = buildBolgeOzet(next);
    const normalized: AcikAdresBolgeValue = { ...next, ozet };
    if (bolgeValue === undefined) {
      setInternalBolge(normalized);
    }
    onBolgeChange?.(normalized);
    onChange?.(ozet);
  }, [bolgeValue, onBolgeChange, onChange]);

  const getBolgeTargetLevel = useCallback((): 'Il' | 'Ilce' | 'Mahalle' | 'CaddeSokak' => {
    if (
      editingChipLevel === 'Il' ||
      editingChipLevel === 'Ilce' ||
      editingChipLevel === 'Mahalle' ||
      editingChipLevel === 'CaddeSokak'
    ) {
      return editingChipLevel;
    }
    if (activeBolge.tumIller) return 'Il';
    if (activeBolge.iller.length === 0 || activeBolge.iller.length > 1) return 'Il';
    if (activeBolge.tumIlceler) return 'Ilce';
    if (activeBolge.ilceler.length === 0 || activeBolge.ilceler.length > 1) return 'Ilce';
    if (activeBolge.tumMahalleler) return 'Mahalle';
    if ((activeBolge.tumCaddeSokaklar || activeBolge.caddeSokaklar.length > 0) && activeBolge.mahalleler.length === 1) {
      return 'CaddeSokak';
    }
    return 'Mahalle';
  }, [editingChipLevel, activeBolge]);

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
    if (isBolgeMode) return;
    if (prevIlceIdRef.current !== null && prevIlceIdRef.current !== resolvedIlceId) {
      autoSelectedKeysRef.current.clear();
      lastHydratedKeyRef.current = '';
      setSelectedChips([]);
      setFreeText('');
    }
    prevIlceIdRef.current = resolvedIlceId;
  }, [isBolgeMode, resolvedIlceId]);

  // Tüm adres ID'leri dışarıdan sıfırlandıysa chip'leri temizle
  useEffect(() => {
    if (isBolgeMode) return;
    if (!resolvedMahalleId && !resolvedCaddeId && !resolvedDisKapiId && !resolvedIcKapiId) {
      lastHydratedKeyRef.current = '';
      if (selectedChips.length > 0) {
        setSelectedChips([]);
        setFreeText('');
      }
    }
  }, [isBolgeMode, resolvedMahalleId, resolvedCaddeId, resolvedDisKapiId, resolvedIcKapiId, selectedChips.length]);

  // Düzenle modu veya AdresSecici dönüşünde mevcut ID'lerden chip'leri çözümle
  useEffect(() => {
    if (isBolgeMode) return;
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
    isBolgeMode,
    resolvedIlceId,
    adresKoyId,
    resolvedMahalleId,
    resolvedCaddeId,
    resolvedDisKapiId,
    resolvedIcKapiId,
    formatMahalleName
  ]);

  const getActiveStepLabel = (): string => {
    if (isBolgeMode) {
      const target = getBolgeTargetLevel();
      if (target === 'Il') return t('adres_seviye_il', 'İl Seçimi');
      if (target === 'Ilce') return t('adres_seviye_ilce', 'İlçe Seçimi');
      if (target === 'Mahalle') return t('adres_seviye_mahalle', 'Mahalle Seçimi');
      return t('adres_seviye_cadde', 'Cadde / Sokak Seçimi');
    }
    const targetLevel = editingChipLevel;
    if (targetLevel === 'Il' || (!targetLevel && !resolvedIlId)) return t('adres_seviye_il', 'İl Seçimi');
    if (targetLevel === 'Ilce' || (!targetLevel && !resolvedIlceId)) return t('adres_seviye_ilce', 'İlçe Seçimi');
    if (targetLevel === 'Mahalle') return t('adres_seviye_mahalle', 'Mahalle Seçimi');
    if (targetLevel === 'IcKapi' || (!targetLevel && resolvedDisKapiId && !resolvedIcKapiId)) return t('adres_seviye_ic_kapi', 'İç Kapı Seçimi');
    if (targetLevel === 'DisKapi' || (!targetLevel && resolvedCaddeId && !resolvedDisKapiId)) return t('adres_seviye_dis_kapi', 'Dış Kapı Seçimi');
    if (targetLevel === 'CaddeSokak' || (!targetLevel && resolvedMahalleId && !resolvedCaddeId)) return t('adres_seviye_cadde', 'Cadde / Sokak Seçimi');
    return t('adres_seviye_hizli', 'Mahalle / Sokak Önerileri');
  };

  const applyBolgeSelection = useCallback((
    item: AcikAdresSuggestionItem,
    intent: 'auto' | 'toggle' | 'drill' = 'auto'
  ) => {
    setBolgeSearchText('');

    if (item.seviye === 'Il') {
      if (intent === 'drill') {
        setEditingChipLevel('Ilce');
        commitBolge({
          iller: [{ id: item.id, ad: item.ad }],
          ilceler: [],
          mahalleler: [],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: false,
          tumCaddeSokaklar: false
        });
        setIsOpen(true);
        textareaRef.current?.focus();
        return;
      }

      const exists = activeBolge.iller.some((x) => x.id === item.id);
      const shouldToggle = intent === 'toggle' || (intent === 'auto' && (editingChipLevel === 'Il' || activeBolge.iller.length >= 1));

      if (shouldToggle) {
        const nextIller = exists
          ? activeBolge.iller.filter((x) => x.id !== item.id)
          : [...activeBolge.iller, { id: item.id, ad: item.ad }];
        setEditingChipLevel('Il');
        commitBolge({
          iller: nextIller,
          ilceler: [],
          mahalleler: [],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: false,
          tumCaddeSokaklar: false
        });
      } else {
        setEditingChipLevel(null);
        commitBolge({
          iller: [{ id: item.id, ad: item.ad }],
          ilceler: [],
          mahalleler: [],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: false,
          tumCaddeSokaklar: false
        });
      }
      setIsOpen(true);
      textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'Ilce') {
      if (intent === 'drill') {
        setEditingChipLevel('Mahalle');
        commitBolge({
          iller: activeBolge.iller.slice(0, 1),
          ilceler: [{ id: item.id, ad: item.ad }],
          mahalleler: [],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: false,
          tumCaddeSokaklar: false
        });
        setIsOpen(true);
        textareaRef.current?.focus();
        return;
      }

      const exists = activeBolge.ilceler.some((x) => x.id === item.id);
      const shouldToggle = intent === 'toggle' || (intent === 'auto' && (editingChipLevel === 'Ilce' || activeBolge.ilceler.length >= 1));

      if (shouldToggle) {
        const nextIlceler = exists
          ? activeBolge.ilceler.filter((x) => x.id !== item.id)
          : [...activeBolge.ilceler, { id: item.id, ad: item.ad }];
        setEditingChipLevel('Ilce');
        commitBolge({
          iller: activeBolge.iller.slice(0, 1),
          ilceler: nextIlceler,
          mahalleler: [],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: false,
          tumCaddeSokaklar: false
        });
      } else {
        setEditingChipLevel(null);
        commitBolge({
          iller: activeBolge.iller.slice(0, 1),
          ilceler: [{ id: item.id, ad: item.ad }],
          mahalleler: [],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: false,
          tumCaddeSokaklar: false
        });
      }
      setIsOpen(true);
      textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'Mahalle') {
      const formattedAd = formatMahalleName(item.ad);
      if (intent === 'drill') {
        setEditingChipLevel('CaddeSokak');
        commitBolge({
          iller: activeBolge.iller.slice(0, 1),
          ilceler: activeBolge.ilceler.slice(0, 1),
          mahalleler: [{ id: item.id, ad: formattedAd, koyId: item.koyId ?? null }],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: false,
          tumCaddeSokaklar: false
        });
        setIsOpen(true);
        textareaRef.current?.focus();
        return;
      }

      const exists = activeBolge.mahalleler.some((x) => x.id === item.id);
      const nextMahalleler = exists
        ? activeBolge.mahalleler.filter((x) => x.id !== item.id)
        : [...activeBolge.mahalleler, { id: item.id, ad: formattedAd, koyId: item.koyId ?? null }];
      setEditingChipLevel('Mahalle');
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: nextMahalleler,
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
      setIsOpen(true);
      textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'CaddeSokak') {
      // Hızlı aramadan doğrudan sokak seçildiyse mahallesini otomatik üst dal olarak sabitle
      const targetMahalleId = item.mahalleId ?? resolvedMahalleId;
      const targetMahalleAd = item.mahalleAdi
        ? formatMahalleName(item.mahalleAdi)
        : (activeBolge.mahalleler[0]?.ad || '');
      const sameMahalle = activeBolge.mahalleler.length === 1 && activeBolge.mahalleler[0].id === targetMahalleId;
      const baseCaddeler = sameMahalle ? activeBolge.caddeSokaklar : [];
      const exists = baseCaddeler.some((x) => x.id === item.id);
      const nextCaddeler = exists
        ? baseCaddeler.filter((x) => x.id !== item.id)
        : [...baseCaddeler, { id: item.id, ad: item.ad }];

      setEditingChipLevel('CaddeSokak');
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: targetMahalleId
          ? [{ id: targetMahalleId, ad: targetMahalleAd, koyId: item.koyId ?? activeBolge.mahalleler[0]?.koyId ?? null }]
          : activeBolge.mahalleler.slice(0, 1),
        caddeSokaklar: nextCaddeler,
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
      setIsOpen(true);
      textareaRef.current?.focus();
    }
  }, [activeBolge, editingChipLevel, commitBolge, formatMahalleName, resolvedMahalleId]);

  const applyTumBolgeSelection = useCallback((level: 'Il' | 'Ilce' | 'Mahalle' | 'CaddeSokak') => {
    setBolgeSearchText('');
    setEditingChipLevel(level);

    if (level === 'Il') {
      commitBolge({
        ...EMPTY_ACIK_ADRES_BOLGE,
        tumIller: !activeBolge.tumIller
      });
    } else if (level === 'Ilce') {
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: [],
        mahalleler: [],
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: !activeBolge.tumIlceler,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    } else if (level === 'Mahalle') {
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: [],
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: !activeBolge.tumMahalleler,
        tumCaddeSokaklar: false
      });
    } else {
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: activeBolge.mahalleler.slice(0, 1),
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: !activeBolge.tumCaddeSokaklar
      });
    }

    setIsOpen(true);
    textareaRef.current?.focus();
  }, [activeBolge, commitBolge]);

  const handleToggleSelectAllBolge = useCallback(() => {
    if (currentBolgeFullItems.length === 0) return;
    const target = getBolgeTargetLevel();
    setBolgeSearchText('');
    setEditingChipLevel(target);

    if (target === 'Il') {
      const selectedIds = new Set(activeBolge.iller.map((x) => x.id));
      const allSelected = currentBolgeFullItems.every((x) => selectedIds.has(x.id));
      commitBolge({
        ...EMPTY_ACIK_ADRES_BOLGE,
        iller: allSelected ? [] : currentBolgeFullItems.map((x) => ({ id: x.id, ad: x.ad }))
      });
    } else if (target === 'Ilce') {
      const selectedIds = new Set(activeBolge.ilceler.map((x) => x.id));
      const allSelected = currentBolgeFullItems.every((x) => selectedIds.has(x.id));
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: allSelected ? [] : currentBolgeFullItems.map((x) => ({ id: x.id, ad: x.ad })),
        mahalleler: [],
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    } else if (target === 'Mahalle') {
      const selectedIds = new Set(activeBolge.mahalleler.map((x) => x.id));
      const allSelected = currentBolgeFullItems.every((x) => selectedIds.has(x.id));
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: allSelected
          ? []
          : currentBolgeFullItems.map((x) => ({
              id: x.id,
              ad: formatMahalleName(x.ad),
              koyId: x.koyId ?? null
            })),
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    } else {
      const selectedIds = new Set(activeBolge.caddeSokaklar.map((x) => x.id));
      const allSelected = currentBolgeFullItems.every((x) => selectedIds.has(x.id));
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: activeBolge.mahalleler.slice(0, 1),
        caddeSokaklar: allSelected ? [] : currentBolgeFullItems.map((x) => ({ id: x.id, ad: x.ad })),
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    }

    setIsOpen(true);
    textareaRef.current?.focus();
  }, [activeBolge, commitBolge, currentBolgeFullItems, formatMahalleName, getBolgeTargetLevel]);

  const applySelection = useCallback((
    item: AcikAdresSuggestionItem,
    options?: { keepOpen?: boolean; focusInput?: boolean }
  ) => {
    const keepOpen = options?.keepOpen ?? true;
    const focusInput = options?.focusInput ?? true;
    setEditingChipLevel(null);

    if (isBolgeMode) {
      applyBolgeSelection(item, 'auto');
      return;
    }

    if (!onSelectHierarchy) {
      onChange?.(item.ad);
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
    isBolgeMode,
    applyBolgeSelection,
    onSelectHierarchy,
    onChange,
    formatMahalleName,
    buildCombinedAddress,
    selectedChips,
    adresKoyId,
    resolvedIlId,
    ilAdi,
    resolvedIlceId,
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
        .replace(new RegExp(`[-/,\\s]*${effectiveIlceAdi || ''}[\\s/]*${effectiveIlAdi || ''}$`, 'i'), '')
        .trim();

      const bolgeTarget = isBolgeMode ? getBolgeTargetLevel() : null;

      // -2. İl seçili değilse veya İl chip'ine tıklandıysa -> İller (tam liste)
      if (
        (isBolgeMode && bolgeTarget === 'Il') ||
        (!isBolgeMode && (editingChipLevel === 'Il' || (!editingChipLevel && !resolvedIlId)))
      ) {
        const res = await axios.get('/api/AdresYonetimi/Iller');
        if (seq !== fetchSeqRef.current) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const sorted = [...list].sort((a: any, b: any) =>
          String(a.gorunurAd || a.ad || '').localeCompare(String(b.gorunurAd || b.ad || ''), 'tr-TR')
        );
        const mappedAll: AcikAdresSuggestionItem[] = sorted.map((item: any) => ({
          seviye: 'Il',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad
        }));
        fullBolgeListCacheRef.current.set('Il:root', mappedAll);
        setCurrentBolgeFullItems(mappedAll);
        const mapped = normalizedQuery
          ? mappedAll.filter((item) =>
              item.ad.toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
            )
          : mappedAll;
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? (isBolgeMode ? 1 : 0) : (isBolgeMode && mappedAll.length > 0 ? 0 : -1));
        return;
      }

      // -1. İlçe seçili değilse veya İlçe chip'ine tıklandıysa -> İlçeler (tam liste)
      if (
        (isBolgeMode && bolgeTarget === 'Ilce') ||
        (!isBolgeMode && (editingChipLevel === 'Ilce' || (!editingChipLevel && !resolvedIlceId)))
      ) {
        if (!resolvedIlId) {
          setCurrentBolgeFullItems([]);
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
        const mappedAll: AcikAdresSuggestionItem[] = sorted.map((item: any) => ({
          seviye: 'Ilce',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad
        }));
        fullBolgeListCacheRef.current.set(`Ilce:${resolvedIlId}`, mappedAll);
        setCurrentBolgeFullItems(mappedAll);
        const mapped = normalizedQuery
          ? mappedAll.filter((item) =>
              item.ad.toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
            )
          : mappedAll;
        if (!isBolgeMode && !editingChipLevel && !normalizedQuery && list.length === 1 && mapped.length === 1) {
          const autoKey = `ilce:${resolvedIlId}`;
          if (!autoSelectedKeysRef.current.has(autoKey)) {
            autoSelectedKeysRef.current.add(autoKey);
            applySelection(mapped[0], { keepOpen: !autoMode, focusInput: !autoMode });
            return;
          }
        }
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? (isBolgeMode ? 1 : 0) : (isBolgeMode && mappedAll.length > 0 ? 0 : -1));
        return;
      }

      // 0. İç kapı zaten seçiliyse ve bir chip düzenlenmiyorsa -> öneri açma
      if (!isBolgeMode && resolvedIcKapiId && !editingChipLevel) {
        setSuggestions([]);
        setIsOpen(false);
        return;
      }

      // 1. İç Kapılar (sıradaki adım veya İç Kapı chip'ine tıklandıysa) - yalnızca 'tam' modda
      if (!isBolgeMode && (editingChipLevel === 'IcKapi' || (!editingChipLevel && resolvedDisKapiId && !resolvedIcKapiId))) {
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

      // 2. Dış Kapılar (sıradaki adım veya Dış Kapı chip'ine tıklandıysa) - yalnızca 'tam' modda
      if (!isBolgeMode && (editingChipLevel === 'DisKapi' || (!editingChipLevel && resolvedCaddeId && !resolvedDisKapiId))) {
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
      if (
        (isBolgeMode && bolgeTarget === 'CaddeSokak') ||
        (!isBolgeMode && (editingChipLevel === 'CaddeSokak' || (!editingChipLevel && resolvedMahalleId && !resolvedCaddeId)))
      ) {
        if (!resolvedMahalleId) {
          setCurrentBolgeFullItems([]);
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
        const mappedAll: AcikAdresSuggestionItem[] = list.map((item: any) => ({
          seviye: 'CaddeSokak',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad,
          subtitle: t('cadde_sokak_etiket', 'Cadde / Sokak'),
          koyId: effectiveKoyId ?? undefined,
          mahalleId: resolvedMahalleId,
          caddeSokakId: Number(item.id),
          caddeSokakAdi: item.gorunurAd || item.ad
        }));
        fullBolgeListCacheRef.current.set(`CaddeSokak:${resolvedMahalleId}`, mappedAll);
        setCurrentBolgeFullItems(mappedAll);
        const mapped = normalizedQuery
          ? mappedAll.filter((item) =>
              item.ad.toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
            )
          : mappedAll;
        if (!isBolgeMode && !editingChipLevel && !normalizedQuery && list.length === 1 && mapped.length === 1) {
          const autoKey = `cadde:${resolvedMahalleId}`;
          if (!autoSelectedKeysRef.current.has(autoKey)) {
            autoSelectedKeysRef.current.add(autoKey);
            applySelection(mapped[0], { keepOpen: !autoMode, focusInput: !autoMode });
            return;
          }
        }
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? (isBolgeMode ? 1 : 0) : (isBolgeMode && mappedAll.length > 0 ? 0 : -1));
        return;
      }

      // 3b. Mahalleler ('bolge' modda tüm mahalle listesini önbellekte tutar)
      if (
        (isBolgeMode && bolgeTarget === 'Mahalle') ||
        (!isBolgeMode && editingChipLevel === 'Mahalle' && resolvedIlceId)
      ) {
        if (!resolvedIlceId) {
          setCurrentBolgeFullItems([]);
          setSuggestions([]);
          return;
        }
        const mahCacheKey = `Mahalle:${resolvedIlceId}`;
        let allMahalleler = fullBolgeListCacheRef.current.get(mahCacheKey);
        if (!allMahalleler) {
          const fullRes = await axios.get('/api/AdresYonetimi/HizliAra', {
            params: {
              ilceId: resolvedIlceId,
              q: '',
              limit: 500
            }
          });
          if (seq !== fetchSeqRef.current) return;
          const rawList = (Array.isArray(fullRes.data) ? fullRes.data : []).filter((i: any) => i.seviye !== 'CaddeSokak');
          allMahalleler = rawList.map((item: any) => ({
            seviye: 'Mahalle' as const,
            id: Number(item.id),
            ad: formatMahalleName(item.ad),
            subtitle: `${item.koyAdi || ''}`,
            koyId: item.koyId ? Number(item.koyId) : undefined,
            koyAdi: item.koyAdi,
            mahalleId: item.mahalleId ? Number(item.mahalleId) : Number(item.id),
            mahalleAdi: item.mahalleAdi || item.ad
          }));
          fullBolgeListCacheRef.current.set(mahCacheKey, allMahalleler);
        }
        setCurrentBolgeFullItems(allMahalleler);

        if (!isBolgeMode || !normalizedQuery || editingChipLevel === 'Mahalle' || activeBolge.mahalleler.length > 0) {
          const mapped = normalizedQuery
            ? allMahalleler.filter((item) =>
                item.ad.toLocaleLowerCase('tr-TR').includes(normalizedQuery.toLocaleLowerCase('tr-TR'))
              )
            : allMahalleler;
          setSuggestions(mapped);
          setActiveIndex(mapped.length > 0 ? (isBolgeMode ? 1 : 0) : (isBolgeMode && allMahalleler.length > 0 ? 0 : -1));
          return;
        }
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
      if (!isBolgeMode && !normalizedQuery && mapped.length === 1) {
        const autoKey = `hizli:${resolvedIlceId}`;
        if (autoMode || !autoSelectedKeysRef.current.has(autoKey)) {
          autoSelectedKeysRef.current.add(autoKey);
          applySelection(mapped[0], { keepOpen: !autoMode, focusInput: !autoMode });
          return;
        }
      }

      setSuggestions(mapped);
      setActiveIndex(mapped.length > 0 ? (isBolgeMode ? 1 : 0) : (isBolgeMode ? 0 : -1));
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
    isBolgeMode,
    getBolgeTargetLevel,
    activeBolge.mahalleler.length,
    resolvedIlId,
    resolvedIlceId,
    resolvedMahalleId,
    resolvedCaddeId,
    resolvedDisKapiId,
    resolvedIcKapiId,
    effectiveKoyId,
    effectiveIlAdi,
    effectiveIlceAdi,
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
      const targetLevel = isBolgeMode ? getBolgeTargetLevel() : editingChipLevel;
      if (targetLevel === 'Il' || (!targetLevel && !resolvedIlId)) {
        fullBolgeListCacheRef.current.delete('Il:root');
        await axios.post('/api/AdresYonetimi/SyncIller').catch(() => {});
      } else if (targetLevel === 'Ilce' || (!targetLevel && !resolvedIlceId)) {
        if (resolvedIlId) {
          fullBolgeListCacheRef.current.delete(`Ilce:${resolvedIlId}`);
          await axios.post(`/api/AdresYonetimi/SyncIlceler/${resolvedIlId}`).catch(() => {});
        }
      } else if (!isBolgeMode && (targetLevel === 'IcKapi' || (!targetLevel && resolvedDisKapiId && !resolvedIcKapiId))) {
        if (resolvedDisKapiId) await axios.post(`/api/AdresYonetimi/SyncIcKapilar/${resolvedDisKapiId}`).catch(() => {});
      } else if (!isBolgeMode && (targetLevel === 'DisKapi' || (!targetLevel && resolvedCaddeId && !resolvedDisKapiId))) {
        if (resolvedCaddeId) await axios.post(`/api/AdresYonetimi/SyncDisKapilar/${resolvedCaddeId}`).catch(() => {});
      } else if (targetLevel === 'CaddeSokak' || (!targetLevel && resolvedMahalleId && !resolvedCaddeId)) {
        if (resolvedMahalleId) {
          fullBolgeListCacheRef.current.delete(`CaddeSokak:${resolvedMahalleId}`);
          await axios.post(`/api/AdresYonetimi/SyncCaddeSokaklar/${resolvedMahalleId}`).catch(() => {});
        }
      } else if (targetLevel === 'Mahalle' || (!targetLevel && resolvedIlceId)) {
        if (resolvedIlceId) {
          fullBolgeListCacheRef.current.delete(`Mahalle:${resolvedIlceId}`);
        }
        if (effectiveKoyId) {
          await axios.post(`/api/AdresYonetimi/SyncMahalleler/${Number(effectiveKoyId)}`).catch(() => {});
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
      const queryToUse = isBolgeMode
        ? bolgeSearchText
        : (editingChipLevel ? '' : (!resolvedIlceId || selectedChips.length > 0 ? freeText : value));
      await fetchSuggestions(queryToUse, false);
    } finally {
      setRefreshing(false);
    }
  };

  // Açık adres boşken ilçe seçiliyse tek sonuç (ör. "Merkez") kontrolünü otomatik yap
  useEffect(() => {
    if (isBolgeMode) return;
    if (!resolvedIlceId || disabled || readOnly) return;
    if (value?.trim() || resolvedMahalleId || resolvedCaddeId) return;
    const autoKey = `hizli:${resolvedIlceId}`;
    if (autoSelectedKeysRef.current.has(autoKey)) return;
    autoSelectedKeysRef.current.add(autoKey);
    fetchSuggestions('', true);
  }, [isBolgeMode, resolvedIlceId, value, resolvedMahalleId, resolvedCaddeId, disabled, readOnly, fetchSuggestions]);

  useEffect(() => {
    if (!isOpen) return;
    const queryToUse = isBolgeMode
      ? bolgeSearchText
      : (editingChipLevel ? '' : (!resolvedIlceId || selectedChips.length > 0 ? freeText : value));
    const timer = setTimeout(() => {
      fetchSuggestions(queryToUse, false);
    }, 180);
    return () => clearTimeout(timer);
  }, [
    isOpen,
    isBolgeMode,
    bolgeSearchText,
    editingChipLevel,
    resolvedIlId,
    resolvedIlceId,
    resolvedMahalleId,
    activeBolge.iller.length,
    activeBolge.ilceler.length,
    activeBolge.mahalleler.length,
    value,
    freeText,
    selectedChips.length,
    fetchSuggestions
  ]);

  const completeEntry = useCallback((forceComplete = false) => {
    setIsOpen(false);
    setEditingChipLevel(null);
    setBolgeSearchText('');

    const canCompleteNow = Boolean((!displayMode || onComplete) && !disabled && !readOnly);
    let canAutoComplete = forceComplete ? canCompleteNow : latestCanAutoCompleteRef.current;

    if (isBolgeMode) {
      const b = latestActiveBolgeRef.current;
      const matchesAllFromCache = (selected: { id: number }[], cacheKey: string): boolean => {
        const full = fullBolgeListCacheRef.current.get(cacheKey);
        if (!full || full.length === 0 || selected.length < full.length) return false;
        const selectedIds = new Set(selected.map((x) => x.id));
        return full.every((item) => selectedIds.has(item.id));
      };

      let normalized: AcikAdresBolgeValue | null = null;
      if (
        b.caddeSokaklar.length > 0 &&
        b.mahalleler.length === 1 &&
        b.ilceler.length === 1 &&
        b.iller.length === 1 &&
        matchesAllFromCache(b.caddeSokaklar, `CaddeSokak:${b.mahalleler[0].id}`)
      ) {
        normalized = {
          iller: b.iller.slice(0, 1),
          ilceler: b.ilceler.slice(0, 1),
          mahalleler: b.mahalleler.slice(0, 1),
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: false,
          tumCaddeSokaklar: true
        };
      } else if (
        b.caddeSokaklar.length === 0 &&
        b.mahalleler.length > 0 &&
        b.ilceler.length === 1 &&
        b.iller.length === 1 &&
        matchesAllFromCache(b.mahalleler, `Mahalle:${b.ilceler[0].id}`)
      ) {
        normalized = {
          iller: b.iller.slice(0, 1),
          ilceler: b.ilceler.slice(0, 1),
          mahalleler: [],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: false,
          tumMahalleler: true,
          tumCaddeSokaklar: false
        };
      } else if (
        b.caddeSokaklar.length === 0 &&
        b.mahalleler.length === 0 &&
        b.ilceler.length > 0 &&
        b.iller.length === 1 &&
        matchesAllFromCache(b.ilceler, `Ilce:${b.iller[0].id}`)
      ) {
        normalized = {
          iller: b.iller.slice(0, 1),
          ilceler: [],
          mahalleler: [],
          caddeSokaklar: [],
          tumIller: false,
          tumIlceler: true,
          tumMahalleler: false,
          tumCaddeSokaklar: false
        };
      } else if (
        b.caddeSokaklar.length === 0 &&
        b.mahalleler.length === 0 &&
        b.ilceler.length === 0 &&
        b.iller.length > 0 &&
        matchesAllFromCache(b.iller, 'Il:root')
      ) {
        normalized = {
          ...EMPTY_ACIK_ADRES_BOLGE,
          tumIller: true
        };
      }

      if (normalized) {
        commitBolge(normalized);
        canAutoComplete = canCompleteNow;
      }
    }

    if (canAutoComplete) {
      if (!displayMode) {
        setInternalMode('view');
      }
      onComplete?.();
    }
  }, [isBolgeMode, commitBolge, displayMode, disabled, readOnly, onComplete]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inWrapper = wrapperRef.current && wrapperRef.current.contains(target);
      const inDropdown = dropdownRef.current && dropdownRef.current.contains(target);
      if (!inWrapper && !inDropdown) {
        completeEntry();
      }
    };
    const handleMouseUp = () => {
      pointerDownInsideRef.current = false;
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('mouseup', handleMouseUp);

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
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [completeEntry]);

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
  }, [
    isOpen,
    selectedChips.length,
    activeBolge.iller.length,
    activeBolge.ilceler.length,
    activeBolge.mahalleler.length,
    activeBolge.caddeSokaklar.length,
    activeBolge.tumIller,
    activeBolge.tumIlceler,
    activeBolge.tumMahalleler,
    activeBolge.tumCaddeSokaklar,
    currentBolgeFullItems.length
  ]);

  const handleRemoveTumChip = (level: 'Il' | 'Ilce' | 'Mahalle' | 'CaddeSokak') => {
    setBolgeSearchText('');
    setEditingChipLevel(level);
    if (level === 'Il') {
      commitBolge({ ...EMPTY_ACIK_ADRES_BOLGE });
    } else if (level === 'Ilce') {
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: [],
        mahalleler: [],
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    } else if (level === 'Mahalle') {
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: [],
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    } else {
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: activeBolge.mahalleler.slice(0, 1),
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    }
    setIsOpen(true);
    textareaRef.current?.focus();
  };

  const handleRemoveBolgeChip = (level: 'Il' | 'Ilce' | 'Mahalle' | 'CaddeSokak', itemId: number) => {
    setBolgeSearchText('');
    if (level === 'Il') {
      const nextIller = activeBolge.iller.filter((x) => x.id !== itemId);
      setEditingChipLevel('Il');
      commitBolge({
        iller: nextIller,
        ilceler: [],
        mahalleler: [],
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    } else if (level === 'Ilce') {
      const nextIlceler = activeBolge.ilceler.filter((x) => x.id !== itemId);
      setEditingChipLevel('Ilce');
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: nextIlceler,
        mahalleler: [],
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    } else if (level === 'Mahalle') {
      const nextMahalleler = activeBolge.mahalleler.filter((x) => x.id !== itemId);
      setEditingChipLevel('Mahalle');
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: nextMahalleler,
        caddeSokaklar: [],
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    } else {
      const nextCaddeler = activeBolge.caddeSokaklar.filter((x) => x.id !== itemId);
      setEditingChipLevel('CaddeSokak');
      commitBolge({
        iller: activeBolge.iller.slice(0, 1),
        ilceler: activeBolge.ilceler.slice(0, 1),
        mahalleler: activeBolge.mahalleler.slice(0, 1),
        caddeSokaklar: nextCaddeler,
        tumIller: false,
        tumIlceler: false,
        tumMahalleler: false,
        tumCaddeSokaklar: false
      });
    }
    setIsOpen(true);
    textareaRef.current?.focus();
  };

  const isBolgeItemSelected = (item: AcikAdresSuggestionItem): boolean => {
    if (!isBolgeMode) return false;
    if (item.seviye === 'Il') return activeBolge.iller.some((x) => x.id === item.id);
    if (item.seviye === 'Ilce') return activeBolge.ilceler.some((x) => x.id === item.id);
    if (item.seviye === 'Mahalle') return activeBolge.mahalleler.some((x) => x.id === item.id);
    if (item.seviye === 'CaddeSokak') return activeBolge.caddeSokaklar.some((x) => x.id === item.id);
    return false;
  };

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
      onChange?.(combined);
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
    const bolgeTarget = isBolgeMode ? getBolgeTargetLevel() : null;
    const hasTumInList = Boolean(
      isBolgeMode &&
      bolgeTarget &&
      (currentBolgeFullItems.length > 0 ||
        (bolgeTarget === 'Il' && activeBolge.tumIller) ||
        (bolgeTarget === 'Ilce' && activeBolge.tumIlceler) ||
        (bolgeTarget === 'Mahalle' && activeBolge.tumMahalleler) ||
        (bolgeTarget === 'CaddeSokak' && activeBolge.tumCaddeSokaklar))
    );
    const len = suggestions.length + (hasTumInList ? 1 : 0);
    if (!isOpen || len === 0) return;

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
      if (hasTumInList && activeIndex === 0 && bolgeTarget) {
        applyTumBolgeSelection(bolgeTarget);
      } else {
        const sugIdx = activeIndex - (hasTumInList ? 1 : 0);
        if (suggestions[sugIdx]) {
          applySelection(suggestions[sugIdx], { keepOpen: true, focusInput: true });
        }
      }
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
  const canCompleteEntry = Boolean((!displayMode || onComplete) && !disabled && !readOnly);

  const handleSwitchToEdit = () => {
    if (!canToggleMode) return;
    setInternalMode('edit');
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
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
    if (isBolgeMode) {
      return activeBolge.ozet || buildBolgeOzet(activeBolge);
    }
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

  const textareaDisplayValue = isBolgeMode
    ? bolgeSearchText
    : (selectedChips.length > 0 ? freeText : (!resolvedIlceId && !value ? freeText : value));
  const hasLocationChips = isBolgeMode
    ? Boolean(activeBolge.tumIller || activeBolge.tumIlceler || activeBolge.iller.length > 0 || activeBolge.ilceler.length > 0)
    : Boolean((ilId && ilAdi) || (ilceId && ilceAdi));
  const hasBolgeLeafChips = isBolgeMode && Boolean(
    activeBolge.tumMahalleler ||
    activeBolge.tumCaddeSokaklar ||
    activeBolge.mahalleler.length > 0 ||
    activeBolge.caddeSokaklar.length > 0
  );
  const hasAnyChip = hasLocationChips || hasBolgeLeafChips || selectedChips.length > 0;
  const hasAnyContent = isBolgeMode
    ? Boolean(activeBolge.tumIller || activeBolge.iller.length > 0)
    : Boolean((value || '').trim() || hasAnyChip);
  latestCanAutoCompleteRef.current = Boolean(
    canCompleteEntry && (hasAnyContent || (isBolgeMode && Boolean(onComplete)))
  );
  const showCompleteButtonInInput = Boolean(canCompleteEntry && (isBolgeMode || hasAnyContent));
  const hasFloatingCompleteButton = Boolean(!hasAnyChip && showCompleteButtonInInput);
  const bolgeTargetForUi = isBolgeMode ? getBolgeTargetLevel() : null;
  const bolgeStepCount = isBolgeMode
    ? (bolgeTargetForUi === 'Il'
        ? activeBolge.iller.length
        : bolgeTargetForUi === 'Ilce'
          ? activeBolge.ilceler.length
          : bolgeTargetForUi === 'Mahalle'
            ? activeBolge.mahalleler.length
            : activeBolge.caddeSokaklar.length)
    : 0;
  const isTumSelectedForTarget = isBolgeMode && (
    (bolgeTargetForUi === 'Il' && Boolean(activeBolge.tumIller)) ||
    (bolgeTargetForUi === 'Ilce' && Boolean(activeBolge.tumIlceler)) ||
    (bolgeTargetForUi === 'Mahalle' && Boolean(activeBolge.tumMahalleler)) ||
    (bolgeTargetForUi === 'CaddeSokak' && Boolean(activeBolge.tumCaddeSokaklar))
  );
  const areAllFullItemsSelected = isBolgeMode && currentBolgeFullItems.length > 0 && (() => {
    const selectedArr = bolgeTargetForUi === 'Il'
      ? activeBolge.iller
      : bolgeTargetForUi === 'Ilce'
        ? activeBolge.ilceler
        : bolgeTargetForUi === 'Mahalle'
          ? activeBolge.mahalleler
          : activeBolge.caddeSokaklar;
    if (selectedArr.length < currentBolgeFullItems.length) return false;
    const ids = new Set(selectedArr.map((x) => x.id));
    return currentBolgeFullItems.every((item) => ids.has(item.id));
  })();
  const getTumLevelLabel = (level: 'Il' | 'Ilce' | 'Mahalle' | 'CaddeSokak'): string => {
    switch (level) {
      case 'Il':
        return t('tum_iller', 'Tüm İller');
      case 'Ilce':
        return t('tum_ilceler', 'Tüm İlçeler');
      case 'Mahalle':
        return t('tum_mahalleler', 'Tüm Mahalleler');
      case 'CaddeSokak':
        return t('tum_cadde_sokaklar', 'Tüm Cadde / Sokaklar');
    }
  };
  const showTumInList = Boolean(
    isBolgeMode && bolgeTargetForUi && (currentBolgeFullItems.length > 0 || isTumSelectedForTarget)
  );

  return (
    <div
      ref={wrapperRef}
      className={`acik-adres-autocomplete ${className}`}
      onMouseDownCapture={() => {
        pointerDownInsideRef.current = true;
      }}
    >
      {label && (
        <label className="form-label">
          {label} {required && <span className="required-mark">*</span>}
        </label>
      )}
      <div
        ref={inputBoxRef}
        className={`acik-adres-input-box ${resolvedHasError ? 'is-invalid' : ''} ${disabled ? 'is-disabled' : ''} ${hasFloatingCompleteButton ? 'has-floating-complete' : ''}`}
      >
        {hasAnyChip ? (
          <div className="acik-adres-input-top">
            <div className="acik-adres-chips">
              {isBolgeMode ? (
                <>
                  {activeBolge.tumIller ? (
                    <span
                      key="bolge-tum-iller"
                      className={`acik-adres-chip is-tum-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'Il' ? 'is-editing' : ''}`}
                      onMouseDown={(e) => {
                        if (disabled || readOnly) return;
                        e.preventDefault();
                        setEditingChipLevel('Il');
                        setIsOpen(true);
                      }}
                      title={!disabled && !readOnly ? t('il_degistir', 'İli değiştirmek için tıklayın') : undefined}
                    >
                      <span>{t('tum_iller', 'Tüm İller')}</span>
                      {!disabled && !readOnly && (
                        <button
                          type="button"
                          className="acik-adres-chip-remove"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRemoveTumChip('Il');
                          }}
                          aria-label={t('kaldir', 'Kaldır')}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </span>
                  ) : (
                    activeBolge.iller.map((ilItem) => (
                      <span
                        key={`bolge-il-${ilItem.id}`}
                        className={`acik-adres-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'Il' ? 'is-editing' : ''}`}
                        onMouseDown={(e) => {
                          if (disabled || readOnly) return;
                          e.preventDefault();
                          setEditingChipLevel('Il');
                          setIsOpen(true);
                        }}
                        title={!disabled && !readOnly ? t('il_degistir', 'İli değiştirmek için tıklayın') : undefined}
                      >
                        <span>{ilItem.ad}</span>
                        {!disabled && !readOnly && (
                          <button
                            type="button"
                            className="acik-adres-chip-remove"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleRemoveBolgeChip('Il', ilItem.id);
                            }}
                            aria-label={t('kaldir', 'Kaldır')}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </span>
                    ))
                  )}
                  {activeBolge.tumIlceler && activeBolge.iller.length === 1 ? (
                    <span
                      key="bolge-tum-ilceler"
                      className={`acik-adres-chip is-tum-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'Ilce' ? 'is-editing' : ''}`}
                      onMouseDown={(e) => {
                        if (disabled || readOnly) return;
                        e.preventDefault();
                        setEditingChipLevel('Ilce');
                        setIsOpen(true);
                      }}
                      title={!disabled && !readOnly ? t('ilce_degistir', 'İlçeyi değiştirmek için tıklayın') : undefined}
                    >
                      <span>{t('tum_ilceler', 'Tüm İlçeler')}</span>
                      {!disabled && !readOnly && (
                        <button
                          type="button"
                          className="acik-adres-chip-remove"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRemoveTumChip('Ilce');
                          }}
                          aria-label={t('kaldir', 'Kaldır')}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </span>
                  ) : (
                    activeBolge.ilceler.map((ilceItem) => (
                      <span
                        key={`bolge-ilce-${ilceItem.id}`}
                        className={`acik-adres-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'Ilce' ? 'is-editing' : ''}`}
                        onMouseDown={(e) => {
                          if (disabled || readOnly) return;
                          e.preventDefault();
                          setEditingChipLevel('Ilce');
                          setIsOpen(true);
                        }}
                        title={!disabled && !readOnly ? t('ilce_degistir', 'İlçeyi değiştirmek için tıklayın') : undefined}
                      >
                        <span>{ilceItem.ad}</span>
                        {!disabled && !readOnly && (
                          <button
                            type="button"
                            className="acik-adres-chip-remove"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleRemoveBolgeChip('Ilce', ilceItem.id);
                            }}
                            aria-label={t('kaldir', 'Kaldır')}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </span>
                    ))
                  )}
                  {activeBolge.tumMahalleler && activeBolge.ilceler.length === 1 ? (
                    <span
                      key="bolge-tum-mahalleler"
                      className={`acik-adres-chip is-tum-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'Mahalle' ? 'is-editing' : ''}`}
                      onMouseDown={(e) => {
                        if (disabled || readOnly) return;
                        e.preventDefault();
                        setEditingChipLevel('Mahalle');
                        setIsOpen(true);
                      }}
                      title={!disabled && !readOnly ? t('secenegi_degistir', 'Seçeneği değiştirmek için tıklayın') : undefined}
                    >
                      <span>{t('tum_mahalleler', 'Tüm Mahalleler')}</span>
                      {!disabled && !readOnly && (
                        <button
                          type="button"
                          className="acik-adres-chip-remove"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRemoveTumChip('Mahalle');
                          }}
                          aria-label={t('kaldir', 'Kaldır')}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </span>
                  ) : (
                    activeBolge.mahalleler.map((mahItem) => (
                      <span
                        key={`bolge-mah-${mahItem.id}`}
                        className={`acik-adres-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'Mahalle' ? 'is-editing' : ''}`}
                        onMouseDown={(e) => {
                          if (disabled || readOnly) return;
                          e.preventDefault();
                          setEditingChipLevel('Mahalle');
                          setIsOpen(true);
                        }}
                        title={!disabled && !readOnly ? t('secenegi_degistir', 'Seçeneği değiştirmek için tıklayın') : undefined}
                      >
                        <span>{mahItem.ad}</span>
                        {!disabled && !readOnly && (
                          <button
                            type="button"
                            className="acik-adres-chip-remove"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleRemoveBolgeChip('Mahalle', mahItem.id);
                            }}
                            aria-label={t('kaldir', 'Kaldır')}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </span>
                    ))
                  )}
                  {activeBolge.tumCaddeSokaklar && activeBolge.mahalleler.length === 1 ? (
                    <span
                      key="bolge-tum-caddeler"
                      className={`acik-adres-chip is-tum-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'CaddeSokak' ? 'is-editing' : ''}`}
                      onMouseDown={(e) => {
                        if (disabled || readOnly) return;
                        e.preventDefault();
                        setEditingChipLevel('CaddeSokak');
                        setIsOpen(true);
                      }}
                      title={!disabled && !readOnly ? t('secenegi_degistir', 'Seçeneği değiştirmek için tıklayın') : undefined}
                    >
                      <span>{t('tum_cadde_sokaklar', 'Tüm Cadde / Sokaklar')}</span>
                      {!disabled && !readOnly && (
                        <button
                          type="button"
                          className="acik-adres-chip-remove"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRemoveTumChip('CaddeSokak');
                          }}
                          aria-label={t('kaldir', 'Kaldır')}
                        >
                          <X size={12} />
                        </button>
                      )}
                    </span>
                  ) : (
                    activeBolge.caddeSokaklar.map((cadItem) => (
                      <span
                        key={`bolge-cad-${cadItem.id}`}
                        className={`acik-adres-chip ${!disabled && !readOnly ? 'is-clickable' : ''} ${editingChipLevel === 'CaddeSokak' ? 'is-editing' : ''}`}
                        onMouseDown={(e) => {
                          if (disabled || readOnly) return;
                          e.preventDefault();
                          setEditingChipLevel('CaddeSokak');
                          setIsOpen(true);
                        }}
                        title={!disabled && !readOnly ? t('secenegi_degistir', 'Seçeneği değiştirmek için tıklayın') : undefined}
                      >
                        <span>{cadItem.ad}</span>
                        {!disabled && !readOnly && (
                          <button
                            type="button"
                            className="acik-adres-chip-remove"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleRemoveBolgeChip('CaddeSokak', cadItem.id);
                            }}
                            aria-label={t('kaldir', 'Kaldır')}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </span>
                    ))
                  )}
                </>
              ) : (
                <>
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
                </>
              )}
            </div>
            {showCompleteButtonInInput && (
              <button
                type="button"
                className="acik-adres-complete-btn"
                onMouseDown={(e) => {
                  e.preventDefault();
                  completeEntry(true);
                }}
                title={t('adresi_tamamla', 'Girişi tamamla')}
                aria-label={t('adresi_tamamla', 'Girişi tamamla')}
              >
                <Check size={13} />
                <span>{t('tamam', 'Tamam')}</span>
              </button>
            )}
          </div>
        ) : (
          showCompleteButtonInInput && (
            <button
              type="button"
              className="acik-adres-complete-btn is-floating"
              onMouseDown={(e) => {
                e.preventDefault();
                completeEntry(true);
              }}
              title={t('adresi_tamamla', 'Girişi tamamla')}
              aria-label={t('adresi_tamamla', 'Girişi tamamla')}
            >
              <Check size={13} />
              <span>{t('tamam', 'Tamam')}</span>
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
            if (isBolgeMode) {
              setBolgeSearchText(nextText);
              if (!isOpen) setIsOpen(true);
              return;
            }
            if (!resolvedIlceId) {
              setFreeText(nextText);
            } else if (selectedChips.length > 0) {
              setFreeText(nextText);
              onChange?.(buildCombinedAddress(selectedChips, nextText));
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
                onChange?.(nextText);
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
            if ((isBolgeMode || !resolvedIcKapiId) && !disabled && !readOnly) {
              setIsOpen(true);
            }
          }}
          onBlur={() => {
            requestAnimationFrame(() => {
              if (suppressWindowFocusRef.current || !document.hasFocus()) return;
              if (pointerDownInsideRef.current) return;
              const activeEl = document.activeElement;
              const inWrapper = Boolean(activeEl && wrapperRef.current?.contains(activeEl));
              const inDropdown = Boolean(activeEl && dropdownRef.current?.contains(activeEl));
              if (!inWrapper && !inDropdown) {
                completeEntry();
              }
            });
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            isBolgeMode
              ? (bolgeTargetForUi === 'Il'
                  ? t('acik_adres_il_placeholder', 'İl seçin veya yazın...')
                  : bolgeTargetForUi === 'Ilce'
                    ? t('acik_adres_ilce_placeholder', 'İlçe seçin veya yazın...')
                    : bolgeTargetForUi === 'Mahalle'
                      ? t('acik_adres_mahalle_filtre_placeholder', 'Mahalle seçin veya filtreleyin...')
                      : t('acik_adres_cadde_filtre_placeholder', 'Cadde / sokak seçin veya filtreleyin...'))
              : (!resolvedIlId
                  ? t('acik_adres_il_placeholder', 'İl seçin veya yazın...')
                  : !resolvedIlceId
                    ? t('acik_adres_ilce_placeholder', 'İlçe seçin veya yazın...')
                    : selectedChips.length > 0
                      ? t('acik_adres_devam_placeholder', 'Sokak, kapı no veya ek tarif yazın...')
                      : placeholder)
          }
          disabled={disabled}
          readOnly={readOnly}
        />
      </div>
      {error && <FieldError error={error} />}

      {isOpen && (isBolgeMode || !resolvedIcKapiId || editingChipLevel !== null) && !disabled && !readOnly && (loading || refreshing || suggestions.length > 0 || (isBolgeMode && currentBolgeFullItems.length > 0)) && dropdownPos &&
        createPortal(
          <div
            ref={dropdownRef}
            className="acik-adres-dropdown"
            onMouseDownCapture={() => {
              pointerDownInsideRef.current = true;
            }}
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
                <span>{getActiveStepLabel()}</span>
                {isBolgeMode && (isTumSelectedForTarget || bolgeStepCount > 0) && (
                  <span className="acik-adres-bolge-count">
                    {isTumSelectedForTarget
                      ? t('tumu', 'Tümü')
                      : t('secili_adet', '{{count}} seçili', { count: bolgeStepCount })}
                  </span>
                )}
              </span>
              <div className="acik-adres-dropdown-actions">
                {isBolgeMode && bolgeTargetForUi === 'Il' && activeBolge.iller.length === 1 && !activeBolge.tumIller && (
                  <button
                    type="button"
                    className="acik-adres-drill-header-btn"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setBolgeSearchText('');
                      setEditingChipLevel('Ilce');
                    }}
                  >
                    <span>{t('ilcelere_gec', 'İlçeler')}</span>
                    <ChevronRight size={12} />
                  </button>
                )}
                {isBolgeMode && bolgeTargetForUi === 'Ilce' && activeBolge.ilceler.length === 1 && !activeBolge.tumIlceler && (
                  <button
                    type="button"
                    className="acik-adres-drill-header-btn"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setBolgeSearchText('');
                      setEditingChipLevel('Mahalle');
                    }}
                  >
                    <span>{t('mahallelere_gec', 'Mahalleler')}</span>
                    <ChevronRight size={12} />
                  </button>
                )}
                {isBolgeMode && bolgeTargetForUi === 'Mahalle' && activeBolge.mahalleler.length === 1 && !activeBolge.tumMahalleler && (
                  <button
                    type="button"
                    className="acik-adres-drill-header-btn"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setBolgeSearchText('');
                      setEditingChipLevel('CaddeSokak');
                    }}
                  >
                    <span>{t('sokaklara_gec', 'Cadde / Sokak')}</span>
                    <ChevronRight size={12} />
                  </button>
                )}
                {isBolgeMode && currentBolgeFullItems.length > 0 && (
                  <button
                    type="button"
                    className={`acik-adres-select-all-btn ${areAllFullItemsSelected ? 'is-active' : ''}`}
                    disabled={loading || refreshing}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleToggleSelectAllBolge();
                    }}
                    title={
                      areAllFullItemsSelected
                        ? t('tumunu_kaldir', 'Tümünü Kaldır')
                        : t('tumunu_sec', 'Tümünü Seç')
                    }
                  >
                    <CheckCheck size={12} />
                    <span>
                      {areAllFullItemsSelected
                        ? t('tumunu_kaldir', 'Tümünü Kaldır')
                        : t('tumunu_sec', 'Tümünü Seç')}
                    </span>
                  </button>
                )}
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
                {(isBolgeMode || (canCompleteEntry && hasAnyContent)) && (
                  <button
                    type="button"
                    className="acik-adres-complete-btn is-compact"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      completeEntry(true);
                    }}
                    title={t('adresi_tamamla', 'Girişi tamamla')}
                  >
                    <Check size={12} />
                    <span>{t('tamam', 'Tamam')}</span>
                  </button>
                )}
              </div>
            </div>

            {(suggestions.length > 0 || showTumInList) && (
              <div
                ref={listRef}
                className={`acik-adres-dropdown-list ${
                  (isBolgeMode ? (bolgeTargetForUi === 'Il' || bolgeTargetForUi === 'Ilce') : suggestions.every((s) => s.seviye === 'Il' || s.seviye === 'Ilce'))
                    ? 'is-grid'
                    : suggestions.length > 0 && suggestions.every((s) => s.seviye === 'DisKapi' || s.seviye === 'IcKapi')
                      ? 'is-grid-compact'
                      : ''
                }`}
              >
                {showTumInList && bolgeTargetForUi && (
                  <div
                    key={`tum-${bolgeTargetForUi}`}
                    role="option"
                    aria-selected={isTumSelectedForTarget}
                    className={`acik-adres-dropdown-item is-bolge-item ${activeIndex === 0 ? 'is-active' : ''} ${isTumSelectedForTarget ? 'is-selected' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyTumBolgeSelection(bolgeTargetForUi);
                    }}
                    onMouseEnter={() => setActiveIndex(0)}
                  >
                    <button
                      type="button"
                      className={`acik-adres-checkbox ${isTumSelectedForTarget ? 'is-checked' : ''}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        applyTumBolgeSelection(bolgeTargetForUi);
                      }}
                      aria-label={getTumLevelLabel(bolgeTargetForUi)}
                    >
                      {isTumSelectedForTarget && <Check size={11} />}
                    </button>
                    <div className="acik-adres-dropdown-item-body">
                      {(bolgeTargetForUi === 'Mahalle' || bolgeTargetForUi === 'CaddeSokak') && (
                        <span className="acik-adres-dropdown-item-level">
                          {getItemLevelLabel(bolgeTargetForUi)}
                        </span>
                      )}
                      <span className="acik-adres-dropdown-item-title">
                        {getTumLevelLabel(bolgeTargetForUi)}
                      </span>
                    </div>
                  </div>
                )}
                {suggestions.map((item, idx) => {
                  const itemDomIndex = idx + (showTumInList ? 1 : 0);
                  const isSelected = isBolgeItemSelected(item);
                  const canDrillDown =
                    isBolgeMode &&
                    (item.seviye === 'Il' || item.seviye === 'Ilce' || item.seviye === 'Mahalle');

                  if (isBolgeMode) {
                    return (
                      <div
                        key={`${item.seviye}-${item.id}`}
                        role="option"
                        aria-selected={isSelected}
                        className={`acik-adres-dropdown-item is-bolge-item ${itemDomIndex === activeIndex ? 'is-active' : ''} ${isSelected ? 'is-selected' : ''}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applyBolgeSelection(item, 'auto');
                        }}
                        onMouseEnter={() => setActiveIndex(itemDomIndex)}
                      >
                        <button
                          type="button"
                          className={`acik-adres-checkbox ${isSelected ? 'is-checked' : ''}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            applyBolgeSelection(item, 'toggle');
                          }}
                          aria-label={item.ad}
                        >
                          {isSelected && <Check size={11} />}
                        </button>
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
                        {canDrillDown && (
                          <button
                            type="button"
                            className="acik-adres-item-drill-btn"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              applyBolgeSelection(item, 'drill');
                            }}
                            title={t('alt_seviyeye_in', 'Alt seviyeye geç')}
                            aria-label={t('alt_seviyeye_in', 'Alt seviyeye geç')}
                          >
                            <ChevronRight size={14} />
                          </button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <button
                      key={`${item.seviye}-${item.id}`}
                      type="button"
                      className={`acik-adres-dropdown-item ${itemDomIndex === activeIndex ? 'is-active' : ''}`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applySelection(item, { keepOpen: true, focusInput: true });
                      }}
                      onMouseEnter={() => setActiveIndex(itemDomIndex)}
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
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};

export default AcikAdresAutocomplete;
