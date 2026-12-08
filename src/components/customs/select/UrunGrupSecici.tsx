/**
 * @component UrunGrupSecici (core/common)
 *
 * @description
 * Ürün veya Hizmet Grubu seçmek için kullanılan, hiyerarşik ağaç yapısını
 * (tree dropdown) bir açılır menü içinde gösteren seçici bileşendir.
 * Tekli veya çoklu (`multiple`) seçimi ve `SpreadsheetGrid` içi (`variant="grid"`) görünümü destekler.
 *
 * Ürün Grubu Ekle/Düzenle ekranı (UrunGrupForm) için ise @core/ui/crud/UrunGrupSecici
 * bileşenini kullanın — o bileşen BaseSeciciInput + BaseSeciciModal altyapısı üzerine
 * kuruludur ve ana grup seçiminde döngüsel seçimi engeller.
 */

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { Plus } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { BaseTreeDropdownSecici, TreeDropdownNode } from '@akalin/ui';

export interface UrunGrupSeciciProps {
    id?: string;
    value?: any;
    onChange?: (selectedId: any, rawValue?: any) => void;
    multiple?: boolean;
    disabled?: boolean;
    required?: boolean;
    placeholder?: string;
    clearable?: boolean;
    style?: React.CSSProperties;
    className?: string;
    tur?: number;
    sadecaAnaGruplar?: boolean;
    hideExtraAction?: boolean;
    variant?: 'default' | 'grid';
    usePortal?: boolean;
    resizable?: boolean;
    groups?: any[];
}

const inFlightRequests: Record<string, Promise<any[]>> = {};

const filterGruplarByProps = (data: any[], tur: number | undefined, sadecaAnaGruplar: boolean) => {
    let filtered = data || [];
    if (tur !== undefined && tur !== null) {
        filtered = filtered.filter((g: any) => {
            const itemTur = g.tur ?? g.Tur;
            if (itemTur === undefined || itemTur === null) return true;
            if (typeof itemTur === 'string') {
                if (itemTur === 'Urun') return Number(tur) === 1;
                if (itemTur === 'Hizmet') return Number(tur) === 2;
            }
            return Number(itemTur) === Number(tur);
        });
    }
    if (sadecaAnaGruplar) {
        filtered = filtered.filter((g: any) => !g.ustGrupId && !g.UstGrupId);
    }
    return filtered;
};

const UrunGrupSecici: React.FC<UrunGrupSeciciProps> = ({
    id,
    value,
    onChange,
    multiple = false,
    disabled,
    required = false,
    placeholder = 'Seçiniz...',
    clearable = true,
    style,
    className,
    tur = 1,
    sadecaAnaGruplar = false,
    hideExtraAction,
    variant = 'default',
    usePortal,
    resizable = true,
    groups
}) => {
    const [fetchedGruplar, setFetchedGruplar] = useState<any[]>([]);
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        if (Array.isArray(groups)) return;
        let cancelled = false;
        const cacheKey = String(tur ?? 'all');

        if (!inFlightRequests[cacheKey]) {
            inFlightRequests[cacheKey] = axios
                .get('/api/UrunVeHizmetGruplari', { params: { tur } })
                .then(res => (Array.isArray(res.data) ? res.data : []))
                .finally(() => {
                    delete inFlightRequests[cacheKey];
                });
        }

        inFlightRequests[cacheKey]
            .then(data => {
                if (!cancelled) {
                    setFetchedGruplar(data);
                }
            })
            .catch(err => {
                console.error(err);
            });

        return () => {
            cancelled = true;
        };
    }, [tur, groups]);

    const gruplar = useMemo(() => {
        const source = Array.isArray(groups) ? groups : fetchedGruplar;
        return filterGruplarByProps(source, tur, sadecaAnaGruplar);
    }, [groups, fetchedGruplar, tur, sadecaAnaGruplar]);

    // Düz listeyi hiyerarşik ağaca dönüştürür
    const treeData = useMemo((): TreeDropdownNode[] => {
        if (sadecaAnaGruplar) {
            return gruplar.map(item => ({
                id: item.id,
                label: item.ad || item.Ad,
                searchableText: `${item.kod || item.Kod || ''} ${item.ad || item.Ad || ''}`.trim(),
                isGroup: false,
                rawValue: item
            }));
        }

        const tree: TreeDropdownNode[] = [];
        const lookup: Record<string | number, TreeDropdownNode> = {};

        gruplar.forEach(item => {
            lookup[item.id] = {
                id: item.id,
                label: item.ad || item.Ad,
                searchableText: `${item.kod || item.Kod || ''} ${item.ad || item.Ad || ''}`.trim(),
                isGroup: false,
                children: [],
                rawValue: item
            };
        });

        gruplar.forEach(item => {
            const parentId = item.ustGrupId || item.UstGrupId;
            if (parentId && lookup[parentId]) {
                lookup[parentId].children!.push(lookup[item.id]);
                lookup[parentId].isGroup = true;
            } else {
                tree.push(lookup[item.id]);
            }
        });
        return tree;
    }, [gruplar, sadecaAnaGruplar]);

    const resolvedHideExtraAction = hideExtraAction !== undefined ? hideExtraAction : variant === 'grid';
    const resolvedUsePortal = usePortal !== undefined ? usePortal : variant === 'grid';

    return (
        <div style={{ ...style }} className={className}>
            <BaseTreeDropdownSecici
                id={id || 'urun-grup-secici'}
                value={value}
                onChange={(selectedId, rawValue) => {
                    if (onChange) onChange(selectedId, rawValue);
                }}
                treeData={treeData}
                multiple={multiple}
                disabled={disabled}
                required={required}
                placeholder={placeholder}
                clearable={clearable}
                usePortal={resolvedUsePortal}
                resizable={resizable}
                sizePreferenceKey={resizable ? `UrunGrupSecici_tur${tur}` : undefined}
                inputClassName={variant === 'grid' ? '' : 'form-input'}
                inputStyle={variant === 'grid' ? {
                    border: 'none',
                    background: 'transparent',
                    paddingLeft: '8px',
                    paddingRight: '32px',
                    borderRadius: 'var(--md3-shape-small, 6px)',
                    fontSize: '13px',
                    height: '36px',
                    boxSizing: 'border-box',
                    outline: 'none',
                    boxShadow: 'none'
                } : undefined}
                extraAction={
                    (!sadecaAnaGruplar && !resolvedHideExtraAction) ? {
                        label: `Yeni ${tur === 1 ? 'Ürün' : 'Hizmet'} Grubu Ekle`,
                        icon: <Plus size={14} style={{ marginRight: '8px' }} />,
                        onClick: (expandedNodes) => {
                            let ustGrupId = '';
                            if (expandedNodes) {
                                // Ağacın en altından (son eklenenlerden) en üstüne (root) doğru genişletilen son klasörü bul
                                const keys = Object.keys(expandedNodes);
                                for (let i = keys.length - 1; i >= 0; i--) {
                                    if (expandedNodes[keys[i]]) {
                                        ustGrupId = keys[i];
                                        break;
                                    }
                                }
                            }
                            navigate(`/urun-gruplari/yeni?tur=${tur}&ustGrupId=${ustGrupId}`, { state: { returnTo: location.pathname + location.search } });
                        }
                    } : undefined
                }
            />
        </div>
    );
};

export default UrunGrupSecici;
