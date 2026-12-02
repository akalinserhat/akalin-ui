/**
 * Webakus UI Core - Dinamik Açık Adres Otomatik Tamamlama Bileşeni (AcikAdresAutocomplete)
 *
 * Başlıca Görevleri:
 * - Açık adres textarea alanı üzerinde odaklanıldığında veya yazılmaya başlandığında
 *   seçili İl / İlçe bilgisine göre dinamik adres önerileri sunar.
 * - Hibrit çalışma modeli:
 *   1. Mahalle / Cadde-Sokak seçilmemişse ilçe genelinde `GET /api/AdresYonetimi/HizliAra` ile
 *      doğrudan Mahalle veya Cadde/Sokak önerir.
 *   2. Mahalle seçilmişse o mahallenin Cadde/Sokak listesini, Cadde/Sokak seçilmişse Dış Kapıları,
 *      Dış Kapı seçilmişse İç Kapıları dinamik olarak listeler.
 * - Kullanıcı öneri seçmeden serbest metin olarak da yazmaya devam edebilir.
 * - Klavye navigasyonu (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`) ve sıfır inline CSS ile çalışır.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { MapPin, Loader2, Navigation } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface AcikAdresSuggestionItem {
  seviye: 'Mahalle' | 'CaddeSokak' | 'DisKapi' | 'IcKapi';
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
  adresKoyId?: number | null;
  adresMahalleId?: number | null;
  adresCaddeSokakId?: number | null;
  adresDisKapiId?: number | null;
  adresIcKapiId?: number | null;
  adres: string;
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
  placeholder?: string;
  disabled?: boolean;
  readOnly?: boolean;
  hasError?: boolean;
  className?: string;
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
  placeholder,
  disabled = false,
  readOnly = false,
  hasError = false,
  className = ''
}) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AcikAdresSuggestionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fetchSeqRef = useRef(0);
  const selectedMahalleNameRef = useRef<string>('');

  const formatMahalleName = (raw?: string | null): string => {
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
  };

  const resolvedIlceId = ilceId ? Number(ilceId) : null;
  const resolvedMahalleId = adresMahalleId ? Number(adresMahalleId) : null;
  const resolvedCaddeId = adresCaddeSokakId ? Number(adresCaddeSokakId) : null;
  const resolvedDisKapiId = adresDisKapiId ? Number(adresDisKapiId) : null;
  const resolvedIcKapiId = adresIcKapiId ? Number(adresIcKapiId) : null;

  const getActiveStepLabel = (): string => {
    if (resolvedDisKapiId && !resolvedIcKapiId) return t('adres_seviye_ic_kapi', 'İç Kapı Seçimi');
    if (resolvedCaddeId && !resolvedDisKapiId) return t('adres_seviye_dis_kapi', 'Dış Kapı Seçimi');
    if (resolvedMahalleId && !resolvedCaddeId) return t('adres_seviye_cadde', 'Cadde / Sokak Seçimi');
    return t('adres_seviye_hizli', 'Mahalle / Cadde / Sokak Önerileri');
  };

  const fetchSuggestions = useCallback(async (searchText: string) => {
    if (!resolvedIlceId || disabled || readOnly) {
      setSuggestions([]);
      return;
    }

    const seq = ++fetchSeqRef.current;
    setLoading(true);

    try {
      const normalizedQuery = (searchText || '')
        .replace(new RegExp(`[-/,\\s]*${ilceAdi || ''}[\\s/]*${ilAdi || ''}$`, 'i'), '')
        .trim();

      // 1. Dış kapı seçili ve iç kapı seçilmemişse -> İç Kapılar
      if (resolvedDisKapiId && !resolvedIcKapiId) {
        const res = await axios.get(`/api/AdresYonetimi/IcKapilar/${resolvedDisKapiId}`);
        if (seq !== fetchSeqRef.current) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const mapped: AcikAdresSuggestionItem[] = list.slice(0, 25).map((item: any) => ({
          seviye: 'IcKapi',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad,
          subtitle: t('ic_kapi_etiket', 'İç Kapı No'),
          disKapiId: resolvedDisKapiId
        }));
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // 2. Cadde/Sokak seçili ve dış kapı seçilmemişse -> Dış Kapılar
      if (resolvedCaddeId && !resolvedDisKapiId) {
        const res = await axios.get(`/api/AdresYonetimi/DisKapilar/${resolvedCaddeId}`);
        if (seq !== fetchSeqRef.current) return;
        const list = Array.isArray(res.data) ? res.data : [];
        const mapped: AcikAdresSuggestionItem[] = list.slice(0, 25).map((item: any) => ({
          seviye: 'DisKapi',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad,
          subtitle: t('dis_kapi_etiket', 'Dış Kapı No'),
          caddeSokakId: resolvedCaddeId
        }));
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // 3. Mahalle seçili ve cadde/sokak seçilmemişse -> O mahallenin Cadde/Sokakları
      if (resolvedMahalleId && !resolvedCaddeId) {
        const res = await axios.get(`/api/AdresYonetimi/CaddeSokaklar/${resolvedMahalleId}`);
        if (seq !== fetchSeqRef.current) return;
        const list = Array.isArray(res.data) ? res.data : [];
        let caddeQuery = normalizedQuery;
        const mahallePrefix = selectedMahalleNameRef.current.trim();
        if (mahallePrefix) {
          const lowerQ = caddeQuery.toLocaleLowerCase('tr-TR');
          const lowerP = mahallePrefix.toLocaleLowerCase('tr-TR');
          const rawP = mahallePrefix.replace(/\s+mahallesi$/i, '').trim().toLocaleLowerCase('tr-TR');
          if (lowerQ.startsWith(lowerP)) {
            caddeQuery = caddeQuery.slice(mahallePrefix.length).trim();
          } else if (rawP && lowerQ.startsWith(rawP)) {
            caddeQuery = caddeQuery.slice(rawP.length).replace(/^\s*mahallesi\b/i, '').trim();
          }
        }
        const filtered = caddeQuery
          ? list.filter((item: any) =>
              (item.gorunurAd || item.ad || '').toLocaleLowerCase('tr-TR').includes(caddeQuery.toLocaleLowerCase('tr-TR'))
            )
          : list;
        const mapped: AcikAdresSuggestionItem[] = filtered.slice(0, 20).map((item: any) => ({
          seviye: 'CaddeSokak',
          id: Number(item.id),
          ad: item.gorunurAd || item.ad,
          subtitle: t('cadde_sokak_etiket', 'Cadde / Sokak'),
          koyId: adresKoyId ? Number(adresKoyId) : undefined,
          mahalleId: resolvedMahalleId,
          caddeSokakId: Number(item.id),
          caddeSokakAdi: item.gorunurAd || item.ad
        }));
        setSuggestions(mapped);
        setActiveIndex(mapped.length > 0 ? 0 : -1);
        return;
      }

      // 4. İlçe genelinde Hibrit Hızlı Arama (Cadde/Sokak + Mahalle)
      const res = await axios.get('/api/AdresYonetimi/HizliAra', {
        params: {
          ilceId: resolvedIlceId,
          q: normalizedQuery,
          limit: 15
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
    t
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      fetchSuggestions(value);
    }, 180);
    return () => clearTimeout(timer);
  }, [isOpen, value, fetchSuggestions]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const inWrapper = wrapperRef.current && wrapperRef.current.contains(target);
      const inDropdown = dropdownRef.current && dropdownRef.current.contains(target);
      if (!inWrapper && !inDropdown) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setDropdownPos(null);
      return;
    }

    const updatePosition = () => {
      const el = textareaRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setDropdownPos({
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width
      });
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen]);

  const stripLocationSuffix = (rawText: string): string => {
    if (!rawText) return '';
    const suffixParts = [ilceAdi, ilAdi].filter(Boolean).join(' / ');
    let clean = rawText.trim();
    if (suffixParts) {
      const idx = clean.toLocaleLowerCase('tr-TR').lastIndexOf(suffixParts.toLocaleLowerCase('tr-TR'));
      if (idx > 0) {
        clean = clean.slice(0, idx).replace(/[-,\s]+$/, '').trim();
      }
    }
    return clean;
  };

  const handleSelectSuggestion = (item: AcikAdresSuggestionItem) => {
    if (!onSelectHierarchy) {
      onChange(item.ad);
      setIsOpen(false);
      return;
    }

    const baseStreet = stripLocationSuffix(value);

    if (item.seviye === 'Mahalle') {
      const streetPart = formatMahalleName(item.ad);
      selectedMahalleNameRef.current = streetPart;
      onSelectHierarchy({
        adresKoyId: item.koyId ?? (adresKoyId ? Number(adresKoyId) : null),
        adresMahalleId: item.id,
        adresCaddeSokakId: null,
        adresDisKapiId: null,
        adresIcKapiId: null,
        adres: streetPart
      });
      setIsOpen(true);
      textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'CaddeSokak') {
      const mAdi = item.mahalleAdi && item.mahalleAdi.toLocaleLowerCase('tr-TR') !== 'merkez'
        ? formatMahalleName(item.mahalleAdi)
        : '';
      const streetPart = [mAdi, item.ad].filter(Boolean).join(' ').trim();
      onSelectHierarchy({
        adresKoyId: item.koyId ?? (adresKoyId ? Number(adresKoyId) : null),
        adresMahalleId: item.mahalleId ?? resolvedMahalleId ?? null,
        adresCaddeSokakId: item.id,
        adresDisKapiId: null,
        adresIcKapiId: null,
        adres: streetPart
      });
      setIsOpen(true);
      textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'DisKapi') {
      const cleanBase = baseStreet.replace(/\s*No:\s*[^\s]+/gi, '').trim();
      const streetPart = [cleanBase, `No: ${item.ad}`].filter(Boolean).join(' ').trim();
      onSelectHierarchy({
        adresKoyId: adresKoyId ? Number(adresKoyId) : null,
        adresMahalleId: resolvedMahalleId ?? null,
        adresCaddeSokakId: resolvedCaddeId ?? null,
        adresDisKapiId: item.id,
        adresIcKapiId: null,
        adres: streetPart
      });
      setIsOpen(true);
      textareaRef.current?.focus();
      return;
    }

    if (item.seviye === 'IcKapi') {
      const isYok = item.ad.toLocaleLowerCase('tr-TR').includes('yok');
      const streetPart = isYok ? baseStreet : [baseStreet, `Daire: ${item.ad}`].filter(Boolean).join(' ').trim();
      onSelectHierarchy({
        adresKoyId: adresKoyId ? Number(adresKoyId) : null,
        adresMahalleId: resolvedMahalleId ?? null,
        adresCaddeSokakId: resolvedCaddeId ?? null,
        adresDisKapiId: resolvedDisKapiId ?? null,
        adresIcKapiId: item.id,
        adres: streetPart
      });
      setIsOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!isOpen || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < suggestions.length) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={wrapperRef} className={`acik-adres-autocomplete ${className}`}>
      <textarea
        ref={textareaRef}
        className={`form-input ${hasError ? 'is-invalid' : ''}`}
        rows={rows}
        value={value}
        onChange={(e) => {
          const nextText = e.target.value;
          if (
            !nextText.trim() &&
            onSelectHierarchy &&
            (resolvedMahalleId || resolvedCaddeId || resolvedDisKapiId || resolvedIcKapiId)
          ) {
            selectedMahalleNameRef.current = '';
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
          if (resolvedIlceId && !isOpen) setIsOpen(true);
        }}
        onFocus={() => {
          if (resolvedIlceId && !disabled && !readOnly) {
            setIsOpen(true);
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        readOnly={readOnly}
      />

      {isOpen && resolvedIlceId && !disabled && !readOnly && (loading || suggestions.length > 0) && dropdownPos &&
        createPortal(
          <div
            ref={dropdownRef}
            className="acik-adres-dropdown"
            style={{
              position: 'fixed',
              top: dropdownPos.top,
              left: dropdownPos.left,
              width: dropdownPos.width,
              marginTop: 0,
              zIndex: 9999
            }}
          >
            <div className="acik-adres-dropdown-header">
              <span className="acik-adres-dropdown-title">
                <Navigation size={12} />
                {getActiveStepLabel()}
              </span>
              {loading && <Loader2 size={13} className="spinning" />}
            </div>

            <div className="acik-adres-dropdown-list">
              {suggestions.map((item, idx) => (
                <button
                  key={`${item.seviye}-${item.id}`}
                  type="button"
                  className={`acik-adres-dropdown-item ${idx === activeIndex ? 'is-active' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectSuggestion(item);
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                >
                  <MapPin size={14} className="acik-adres-dropdown-item-icon" />
                  <div className="acik-adres-dropdown-item-body">
                    <span className="acik-adres-dropdown-item-title">{item.ad}</span>
                    {item.subtitle && (
                      <span className="acik-adres-dropdown-item-sub">{item.subtitle}</span>
                    )}
                  </div>
                  <span className="acik-adres-dropdown-item-badge">
                    {item.seviye === 'CaddeSokak'
                      ? t('cadde_kisa', 'Cadde/Sk')
                      : item.seviye === 'Mahalle'
                        ? t('mahalle_kisa', 'Mahalle')
                        : item.seviye === 'DisKapi'
                          ? t('dis_kapi_kisa', 'Kapı')
                          : t('ic_kapi_kisa', 'İç Kapı')}
                  </span>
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
