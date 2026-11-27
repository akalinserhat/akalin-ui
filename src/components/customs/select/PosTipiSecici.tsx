/**
 * @file PosTipiSecici.tsx
 * @description
 * Webakus UI Core - POS Kanal Tipi Seçici Bileşeni (PosTipiSecici)
 *
 * Başlıca Görevleri:
 * - POS cihazları için kanal tiplerini (Fiziksel POS, Sanal POS, YN ÖKC, Ortak POS / Ödeme Kuruluşu) listeler.
 * - Backend Metadata Enum verisini (`options` prop) destekler; verilmezse i18n varsayılanlarıyla çalışır.
 * - BaseDropdownSecici altyapısını kullanarak seçim ve otomatik odak ilerletme sağlar.
 */

import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseDropdownSecici, type DropdownOption } from '@akalin/ui';

export interface PosTipiSeciciProps {
    id?: string;
    value?: number | string | null;
    onChange?: (id: any, rawValue?: any) => void;
    options?: DropdownOption[];
    disabled?: boolean;
    clearable?: boolean;
    style?: React.CSSProperties;
    className?: string;
    placeholder?: string;
    error?: string;
}

export const PosTipiSecici: React.FC<PosTipiSeciciProps> = ({
    id = 'pos-tipi-secici',
    value,
    onChange,
    options: externalOptions,
    disabled = false,
    clearable = false,
    style,
    className,
    placeholder,
    error
}) => {
    const { t } = useTranslation();
    const defaultPlaceholder = placeholder || t('PosTipiSecici_seciniz', { defaultValue: 'POS Kanal Tipi Seçiniz...' });

    const options = useMemo<DropdownOption[]>(() => {
        if (externalOptions && externalOptions.length > 0) {
            return externalOptions;
        }
        return [
            { id: '1', label: t('PosTipi_Fiziksel', { defaultValue: 'Fiziksel POS' }), rawValue: 1 },
            { id: '2', label: t('PosTipi_Sanal', { defaultValue: 'Sanal POS' }), rawValue: 2 },
            { id: '3', label: t('PosTipi_YnOkc', { defaultValue: 'YN ÖKC (Yazarkasa POS)' }), rawValue: 3 },
            { id: '4', label: t('PosTipi_Ortak', { defaultValue: 'Ortak POS / Ödeme Kuruluşu' }), rawValue: 4 }
        ];
    }, [externalOptions, t]);

    const selectedOption = useMemo(() => {
        if (value === undefined || value === null || value === '') return undefined;
        return options.find(o => o.id === value.toString());
    }, [value, options]);

    return (
        <div style={style} className={`w-full ${className || ''}`}>
            <BaseDropdownSecici
                id={id}
                value={value?.toString()}
                onChange={(selectedId, rawValue) => {
                    if (onChange) onChange(selectedId ? Number(selectedId) : null, rawValue);
                }}
                options={options}
                disabled={disabled}
                placeholder={defaultPlaceholder}
                clearable={clearable}
                displayText={selectedOption?.label as string}
                error={error}
            />
        </div>
    );
};

export default PosTipiSecici;
