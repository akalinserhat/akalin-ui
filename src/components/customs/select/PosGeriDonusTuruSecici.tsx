/**
 * @file PosGeriDonusTuruSecici.tsx
 * @description
 * Webakus UI Core - POS Geri Dönüş Türü Seçici Bileşeni (PosGeriDonusTuruSecici)
 *
 * Başlıca Görevleri:
 * - POS cihazları için çalışma / geri dönüş türlerini (Ertesi Gün, Blokeli - Taksit Günlerinde Aktarım) listeler.
 * - Backend Metadata Enum verisini (`options` prop) destekler; verilmezse i18n varsayılanlarıyla çalışır.
 * - BaseDropdownSecici altyapısını kullanarak seçim sağlar.
 */

import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseDropdownSecici, type DropdownOption } from '@akalin/ui';

export interface PosGeriDonusTuruSeciciProps {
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

export const PosGeriDonusTuruSecici: React.FC<PosGeriDonusTuruSeciciProps> = ({
    id = 'pos-geri-donus-turu-secici',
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
    const defaultPlaceholder = placeholder || t('PosGeriDonusTuruSecici_seciniz', { defaultValue: 'Geri Dönüş Türü Seçiniz...' });

    const options = useMemo<DropdownOption[]>(() => {
        if (externalOptions && externalOptions.length > 0) {
            return externalOptions;
        }
        return [
            { id: '1', label: t('PosGeriDonusTuru_ErtesiGun', { defaultValue: 'Ertesi Gün (Peşin Aktarım)' }), rawValue: 1 },
            { id: '2', label: t('PosGeriDonusTuru_Blokeli', { defaultValue: 'Blokeli (Taksit Günlerinde Aktarım)' }), rawValue: 2 }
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

export default PosGeriDonusTuruSecici;
