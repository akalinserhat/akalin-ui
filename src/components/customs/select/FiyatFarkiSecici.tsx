/**
 * @file FiyatFarkiSecici.tsx
 * @description 
 * Webakus UI Core - Merkezi Fiyat Farkı Belgesi Seçici Bileşeni (FiyatFarkiSecici)
 * 
 * Başlıca Görevleri:
 * - Fiyat farkı belgelerini API (/api/BshFiyatFarki) üzerinden listeler.
 * - Sadece aktif geçerlilik tarih aralığında olan belgeleri filtreleyerek arama ve seçim imkanı sunar.
 * - BaseDropdownSecici altyapısıyla çalışır.
 */

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { FileSpreadsheet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BaseDropdownSecici } from '@akalin/ui';

export interface FiyatFarkiSeciciProps {
    id?: string;
    value?: number | string | null;
    onChange?: (id: any, rawValue?: any) => void;
    disabled?: boolean;
    clearable?: boolean;
    style?: React.CSSProperties;
    className?: string;
    placeholder?: string;
    error?: string;
    /** true verilirse yalnızca bugünün tarihini kapsayan belgeleri listeler (varsayılan: false — tüm dönemler). */
    sadeceAktifler?: boolean;
    /** Kampanya belgesi dönem başlangıcı (kesişen fiyat farkı belgeleri üstte önceliklendirilir). */
    donemBaslangic?: string | Date | null;
    /** Kampanya belgesi dönem bitişi (kesişen fiyat farkı belgeleri üstte önceliklendirilir). */
    donemBitis?: string | Date | null;
}

const formatShortDate = (val?: string | Date | null): string => {
    if (!val) return '';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const FiyatFarkiSecici: React.FC<FiyatFarkiSeciciProps> = ({
    id = 'fiyat-farki-secici',
    value,
    onChange,
    disabled = false,
    clearable = true,
    style,
    className,
    placeholder,
    error,
    sadeceAktifler = false,
    donemBaslangic,
    donemBitis
}) => {
    const { t } = useTranslation();
    const defaultPlaceholder = placeholder || t('FiyatFarkiSecici_seciniz', { defaultValue: 'Fiyat Farkı Belgesi Seçiniz...' });
    const [options, setOptions] = useState<any[]>([]);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        let isMounted = true;
        const fetchOptions = async () => {
            try {
                const res = await axios.get('/api/BshFiyatFarki');
                const data: any[] = res.data?.items || res.data || [];

                let filtered = data;
                if (sadeceAktifler) {
                    const now = new Date();
                    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    filtered = data.filter((item: any) => {
                        if (!item.baslangicTarihi || !item.bitisTarihi) return true;
                        const start = new Date(item.baslangicTarihi);
                        const startDate = new Date(start.getFullYear(), start.getMonth(), start.getDate());
                        const end = new Date(item.bitisTarihi);
                        const endDate = new Date(end.getFullYear(), end.getMonth(), end.getDate());
                        return startDate <= today && endDate >= today;
                    });
                }

                // Dönem aralığı verilmişse kesişen belgeleri üst sıraya al
                const refStart = donemBaslangic ? new Date(donemBaslangic) : null;
                const refEnd = donemBitis ? new Date(donemBitis) : null;
                const hasRef = Boolean(refStart && !Number.isNaN(refStart.getTime()) && refEnd && !Number.isNaN(refEnd.getTime()));

                const sorted = [...filtered].sort((a, b) => {
                    if (hasRef && refStart && refEnd) {
                        const aMatch = a.baslangicTarihi && a.bitisTarihi
                            ? new Date(a.baslangicTarihi) <= refEnd && new Date(a.bitisTarihi) >= refStart
                            : false;
                        const bMatch = b.baslangicTarihi && b.bitisTarihi
                            ? new Date(b.baslangicTarihi) <= refEnd && new Date(b.bitisTarihi) >= refStart
                            : false;
                        if (aMatch !== bMatch) return aMatch ? -1 : 1;
                    }
                    return (b.id || 0) - (a.id || 0);
                });

                if (isMounted) {
                    setOptions(sorted);
                }
            } catch (err) {
                console.error('Fiyat farkı listesi yüklenirken hata oluştu:', err);
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchOptions();

        return () => {
            isMounted = false;
        };
    }, [sadeceAktifler, donemBaslangic, donemBitis]);

    const dropdownOptions = useMemo(() => {
        return options.map(o => {
            const tarihEtiketi = o.baslangicTarihi || o.bitisTarihi
                ? `${formatShortDate(o.baslangicTarihi)} - ${formatShortDate(o.bitisTarihi)}`
                : '';
            return {
                id: o.id?.toString() ?? '',
                label: (
                    <div className="flex-row items-center gap-8 w-full">
                        <FileSpreadsheet size={16} className="text-secondary" />
                        <span>{o.belgeNo || '-'}</span>
                        {tarihEtiketi && (
                            <span className="badge-secondary text-xs px-2 py-0.5 rounded">
                                {tarihEtiketi}
                            </span>
                        )}
                        {o.aciklama && (
                            <span className="text-xs text-secondary truncate">
                                {o.aciklama}
                            </span>
                        )}
                    </div>
                ),
                rawValue: o
            };
        });
    }, [options]);

    const selectedText = useMemo(() => {
        if (!value) return undefined;
        const selected = options.find(o => o.id === value || o.id?.toString() === value?.toString());
        if (!selected) return undefined;
        return selected.aciklama ? `${selected.belgeNo} — ${selected.aciklama}` : selected.belgeNo;
    }, [value, options]);

    return (
        <BaseDropdownSecici
            id={id}
            value={value?.toString()}
            onChange={onChange}
            options={dropdownOptions}
            disabled={disabled || loading}
            placeholder={loading ? (t('FiyatFarkiSecici_yukleniyor', { defaultValue: 'Yükleniyor...' })) : defaultPlaceholder}
            clearable={clearable}
            style={style}
            className={className}
            displayText={selectedText}
            error={error}
        />
    );
};

export default FiyatFarkiSecici;
