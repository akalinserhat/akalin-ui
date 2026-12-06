/**
 * @file TutarView.tsx
 * @description 
 * Akalin UI - Tutar Görüntüleme Bileşeni (TutarView)
 * 
 * Başlıca Görevleri:
 * - Sayısal tutar verilerini Türkçe para formatında (virgüllü kuruş vb.) gösterir.
 * - Uluslararası normlara (ISO 4217 / CLDR) göre para birimi simgesini rakamlarla aynı satırda
 *   sağda veya solda konumlandırır (örn. ₺29.500,00, $1.250,00, 1.250,00 €).
 * - BaseFormatterView altyapısını kullanır.
 */

import React from 'react';
import BaseFormatterView, { BaseFormatterViewProps } from '../../base/customs/view/BaseFormatterView';
import { resolveCurrencyMeta, CurrencySymbolPosition } from './ParaBirimiView';

export interface TutarViewProps extends BaseFormatterViewProps {
    paraBirimi?: any; // Para birimi objesi veya metni (kod veya sembol)
    symbolPosition?: 'auto' | CurrencySymbolPosition;
    showSymbol?: boolean;
}

export class TutarView extends BaseFormatterView<TutarViewProps> {
    
    protected formatValue(val: any): React.ReactNode {
        if (val === null || val === undefined || isNaN(Number(val))) return '-';
        
        const numericVal = Number(val);
        const { paraBirimi, symbolPosition = 'auto', showSymbol = true } = this.props;
        const meta = paraBirimi ? resolveCurrencyMeta(paraBirimi) : null;
        const decimals = meta?.decimals ?? 2;

        const formattedNum = new Intl.NumberFormat('tr-TR', { 
            minimumFractionDigits: decimals, 
            maximumFractionDigits: decimals 
        }).format(numericVal);

        if (!showSymbol || !meta?.symbol) {
            return <span style={{ whiteSpace: 'nowrap' }}>{formattedNum}</span>;
        }

        const resolvedPosition: CurrencySymbolPosition = symbolPosition === 'auto'
            ? meta.symbolPosition
            : symbolPosition;

        const symbolEl = (
            <span className="tutar-para-birimi" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                {meta.symbol}
            </span>
        );

        const numEl = (
            <span style={{ whiteSpace: 'nowrap' }}>
                {formattedNum}
            </span>
        );

        return (
            <span
                style={{
                    display: 'inline-flex',
                    alignItems: 'baseline',
                    flexWrap: 'nowrap',
                    whiteSpace: 'nowrap',
                    gap: meta.hasSpace ? '4px' : '1px'
                }}
            >
                {resolvedPosition === 'left' ? (
                    <>
                        {symbolEl}
                        {numEl}
                    </>
                ) : (
                    <>
                        {numEl}
                        {symbolEl}
                    </>
                )}
            </span>
        );
    }
}

export default TutarView;
