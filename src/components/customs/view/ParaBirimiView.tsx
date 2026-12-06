/**
 * @file ParaBirimiView.tsx
 * @description 
 * Akalin UI - Para Birimi Görüntüleme Bileşeni (ParaBirimiView)
 * 
 * Başlıca Görevleri:
 * - Para birimi objesini veya metnini formatlayarak kullanıcıya sunar.
 * - 'name' | 'code' | 'symbol' | 'symbol-code' formatlama modlarını destekler.
 * - Uluslararası normlara (ISO 4217 / CLDR) göre sembol ve sağ/sol konum bilgisini çözümler.
 * - BaseFormatterView altyapısını kullanır.
 */

import React from 'react';
import BaseFormatterView, { BaseFormatterViewProps } from '../../base/customs/view/BaseFormatterView';

export type CurrencySymbolPosition = 'left' | 'right';

export interface ResolvedCurrencyMeta {
    code: string;
    symbol: string;
    name: string;
    symbolPosition: CurrencySymbolPosition;
    decimals: number;
    hasSpace: boolean;
}

const CURRENCY_META_MAP: Record<string, { symbol: string; symbolPosition: CurrencySymbolPosition; decimals?: number; hasSpace?: boolean }> = {
    TRY: { symbol: '₺', symbolPosition: 'left', hasSpace: false },
    TL: { symbol: '₺', symbolPosition: 'left', hasSpace: false },
    USD: { symbol: '$', symbolPosition: 'left', hasSpace: false },
    EUR: { symbol: '€', symbolPosition: 'right', hasSpace: true },
    GBP: { symbol: '£', symbolPosition: 'left', hasSpace: false },
    JPY: { symbol: '¥', symbolPosition: 'left', decimals: 0, hasSpace: false },
    CNY: { symbol: '¥', symbolPosition: 'left', hasSpace: false },
    CHF: { symbol: 'CHF', symbolPosition: 'left', hasSpace: true },
    CAD: { symbol: 'CA$', symbolPosition: 'left', hasSpace: false },
    AUD: { symbol: 'A$', symbolPosition: 'left', hasSpace: false },
    RUB: { symbol: '₽', symbolPosition: 'right', hasSpace: true },
    PLN: { symbol: 'zł', symbolPosition: 'right', hasSpace: true },
    SEK: { symbol: 'kr', symbolPosition: 'right', hasSpace: true },
    NOK: { symbol: 'kr', symbolPosition: 'right', hasSpace: true },
    DKK: { symbol: 'kr', symbolPosition: 'right', hasSpace: true },
    CZK: { symbol: 'Kč', symbolPosition: 'right', hasSpace: true },
    HUF: { symbol: 'Ft', symbolPosition: 'right', hasSpace: true },
    RON: { symbol: 'lei', symbolPosition: 'right', hasSpace: true },
    BGN: { symbol: 'лв', symbolPosition: 'right', hasSpace: true },
    SAR: { symbol: '﷼', symbolPosition: 'right', hasSpace: true },
    AED: { symbol: 'د.إ', symbolPosition: 'right', hasSpace: true },
    INR: { symbol: '₹', symbolPosition: 'left', hasSpace: false },
    KRW: { symbol: '₩', symbolPosition: 'left', decimals: 0, hasSpace: false },
    BRL: { symbol: 'R$', symbolPosition: 'left', hasSpace: true }
};

const SYMBOL_TO_CODE_MAP: Record<string, string> = {
    '₺': 'TRY',
    '$': 'USD',
    '€': 'EUR',
    '£': 'GBP',
    '¥': 'JPY',
    '₽': 'RUB',
    '₹': 'INR',
    '₩': 'KRW'
};

export function resolveCurrencyMeta(val: any): ResolvedCurrencyMeta {
    if (!val) {
        return { code: '', symbol: '', name: '', symbolPosition: 'left', decimals: 2, hasSpace: false };
    }

    const name = typeof val === 'object' ? (val?.ad || val?.name || '') : '';
    let code = typeof val === 'object' ? (val?.kod || val?.code || '') : '';
    let symbol = typeof val === 'object' ? (val?.sembol || val?.symbol || '') : '';
    const explicitPos = typeof val === 'object' ? (val?.simgeKonumu || val?.symbolPosition) : undefined;

    if (typeof val === 'string') {
        const trimmed = val.trim();
        if (SYMBOL_TO_CODE_MAP[trimmed]) {
            symbol = trimmed;
            code = SYMBOL_TO_CODE_MAP[trimmed];
        } else {
            code = trimmed;
        }
    }

    const upperCode = code.toUpperCase();
    const mapped = upperCode ? CURRENCY_META_MAP[upperCode] : undefined;

    if (!symbol && mapped) {
        symbol = mapped.symbol;
    }

    // Fallback via Intl.NumberFormat for any other ISO 4217 code
    let intlPosition: CurrencySymbolPosition | undefined;
    if ((!symbol || !mapped) && upperCode && upperCode.length === 3) {
        try {
            const parts = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: upperCode }).formatToParts(1);
            const currIdx = parts.findIndex(p => p.type === 'currency');
            const intIdx = parts.findIndex(p => p.type === 'integer');
            if (currIdx !== -1 && !symbol) {
                symbol = parts[currIdx].value;
            }
            if (currIdx !== -1 && intIdx !== -1) {
                intlPosition = currIdx < intIdx ? 'left' : 'right';
            }
        } catch {
            // Invalid ISO code, keep fallback
        }
    }

    if (!symbol && typeof val === 'string') {
        symbol = val;
    }

    let symbolPosition: CurrencySymbolPosition = mapped?.symbolPosition || intlPosition || 'left';
    if (explicitPos === 'right' || explicitPos === 'sag' || explicitPos === 'sağ') {
        symbolPosition = 'right';
    } else if (explicitPos === 'left' || explicitPos === 'sol') {
        symbolPosition = 'left';
    }

    const decimals = typeof val === 'object' && typeof val?.ondalik === 'number'
        ? val.ondalik
        : (mapped?.decimals ?? 2);

    const hasSpace = mapped?.hasSpace ?? (symbol.length > 1);

    return {
        code: upperCode || code,
        symbol: symbol || code,
        name,
        symbolPosition,
        decimals,
        hasSpace
    };
}

export interface ParaBirimiViewProps extends BaseFormatterViewProps {
    format?: 'name' | 'code' | 'symbol' | 'symbol-code';
}

export class ParaBirimiView extends BaseFormatterView<ParaBirimiViewProps> {
    
    protected formatValue(val: any): React.ReactNode {
        if (!val) return '';

        const meta = resolveCurrencyMeta(val);
        const format = this.props.format || 'symbol-code';

        if (format === 'name') {
            return meta.name || meta.code || meta.symbol;
        }
        
        if (format === 'code') {
            return meta.code || meta.symbol;
        }

        if (format === 'symbol') {
            return meta.symbol || meta.code;
        }
        
        // Default: symbol-code ("₺ TRY" şeklinde)
        if (meta.code && meta.symbol && meta.code !== meta.symbol) {
            return `${meta.symbol} ${meta.code}`;
        }
        return meta.symbol || meta.code || meta.name;
    }
}

export default ParaBirimiView;
