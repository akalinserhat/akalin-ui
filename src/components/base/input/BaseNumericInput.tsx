/**
 * @file BaseNumericInput.tsx
 * @description Sayısal veri girişleri için formatlı (binlik ayracı, ondalık basamak, para/yüzde soneki) temel input bileşeni.
 * Türkçe sayı formatlaması (tr-TR), negatif sayı kontrolü ve dinamik ondalık ölçek desteği sunar.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';
import BaseInput from './BaseInput';

export interface BaseNumericInputProps {
    value?: number;
    onChange?: (e: { target: { value: number } }) => void;
    className?: string;
    style?: React.CSSProperties;
    disabled?: boolean;
    decimalScale?: number;
    allowNegative?: boolean;
    suffix?: string;
    placeholder?: string;
    showStepper?: boolean;
    min?: number;
    max?: number;
    step?: number;
}

const BaseNumericInput = ({ 
    value, 
    onChange, 
    className, 
    style, 
    disabled, 
    decimalScale = 2, 
    allowNegative = false,
    suffix = '',
    placeholder = '0',
    showStepper = false,
    min,
    max,
    step = 1
}: BaseNumericInputProps) => {
    const [displayValue, setDisplayValue] = useState('');
    const [isFocused, setIsFocused] = useState(false);
    const justFocusedRef = useRef(false);

    // Dışarıdan gelen ondalıklı değeri formatlı TR stringine çevir (örn: 1250.5 -> 1.250,50)
    const formatValueForDisplay = (val: any) => {
        if (val === null || val === undefined || isNaN(val)) return '';
        let formattedStr = new Intl.NumberFormat('tr-TR', { 
            minimumFractionDigits: decimalScale, 
            maximumFractionDigits: decimalScale 
        }).format(val);
        
        if (suffix && !isFocused) {
            formattedStr += ` ${suffix}`;
        }
        return formattedStr;
    };

    // Formatlı TR stringinden gerçek float değere dön
    const parseFormattedValue = (str: string) => {
        if (!str) return 0;
        let cleanStr = str;
        if (suffix) {
             cleanStr = cleanStr.replace(suffix, '').trim();
        }
        cleanStr = cleanStr.replace(/\./g, ''); // Noktaları (binlik ayraç) sil
        cleanStr = cleanStr.replace(/,/g, '.'); // Virgülü (ondalık ayraç) noktaya çevir
        
        let parsed = parseFloat(cleanStr);
        if (isNaN(parsed)) parsed = 0;
        if (!allowNegative && parsed < 0) parsed = Math.abs(parsed);
        
        return parsed;
    };

    // Kullanıcı yazarken anlık olarak formatla
    const formatWhileTyping = (str: string) => {
        // Sadece rakamlar, virgül ve (izin varsa) eksi kalsın
        let regex = allowNegative ? /[^0-9,-]/g : /[^0-9,]/g;
        let cleanStr = str.replace(regex, '');
        
        // Eksi işareti sadece en başta olabilir
        if (allowNegative) {
            const hasMinus = cleanStr.startsWith('-');
            cleanStr = cleanStr.replace(/-/g, '');
            if (hasMinus) cleanStr = '-' + cleanStr;
        }

        const parts = cleanStr.split(',');
        let integerPart = parts[0];
        let decimalPart = parts.length > 1 && decimalScale > 0 ? ',' + parts[1].slice(0, decimalScale) : '';

        if (integerPart && integerPart !== '-') {
            const isNegative = integerPart.startsWith('-');
            let absoluteInt = isNegative ? integerPart.substring(1) : integerPart;
            
            // Başındaki sıfırları at, değer boş kalırsa 0 yaz
            absoluteInt = parseInt(absoluteInt || '0', 10).toString();
            // Binlik ayraçları nokta olarak ekle
            absoluteInt = absoluteInt.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
            
            integerPart = (isNegative ? '-' : '') + absoluteInt;
        }

        return integerPart + decimalPart;
    };

    useEffect(() => {
        if (!isFocused) {
            setDisplayValue(formatValueForDisplay(value));
        }
    }, [value, isFocused, decimalScale, suffix]);

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
        const inputEl = e.currentTarget;
        justFocusedRef.current = true;
        setIsFocused(true);
        // Odaklanınca suffix'i (örn: " KG") gizleyelim ki rahat yazsın
        if (value !== null && value !== undefined && !isNaN(value)) {
            let valStr = new Intl.NumberFormat('tr-TR', { 
                minimumFractionDigits: decimalScale, 
                maximumFractionDigits: decimalScale 
            }).format(value);
            setDisplayValue(valStr);
        } else {
            setDisplayValue('');
        }
        
        requestAnimationFrame(() => {
            if (document.activeElement === inputEl) {
                inputEl.select();
            }
        });
    };

    const handleMouseUp = (e: React.MouseEvent<HTMLInputElement>) => {
        if (justFocusedRef.current) {
            justFocusedRef.current = false;
            e.preventDefault();
            e.currentTarget.select();
        }
    };

    const handleBlur = () => {
        justFocusedRef.current = false;
        setIsFocused(false);
        const parsedValue = parseFormattedValue(displayValue);
        setDisplayValue(formatValueForDisplay(parsedValue));
        if (onChange) {
            onChange({ target: { value: parsedValue } });
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value;
        const formatted = formatWhileTyping(rawValue);
        setDisplayValue(formatted);
        
        if (onChange) {
             onChange({ target: { value: parseFormattedValue(formatted) } });
        }
    };

    const clampValue = (val: number) => {
        let next = val;
        if (!allowNegative && next < 0) next = 0;
        if (min !== undefined && next < min) next = min;
        if (max !== undefined && next > max) next = max;
        return next;
    };

    const handleStep = (direction: 1 | -1) => {
        if (disabled) return;
        const current = typeof value === 'number' && !isNaN(value) ? value : (min !== undefined ? min : 0);
        const factor = Math.pow(10, decimalScale);
        const rawNext = Math.round((current + direction * step) * factor) / factor;
        const next = clampValue(rawNext);
        setDisplayValue(formatValueForDisplay(next));
        if (onChange) {
            onChange({ target: { value: next } });
        }
    };

    const currentNumeric = typeof value === 'number' && !isNaN(value) ? value : 0;
    const isMinDisabled = disabled || (!allowNegative && currentNumeric <= 0) || (min !== undefined && currentNumeric <= min);
    const isMaxDisabled = disabled || (max !== undefined && currentNumeric >= max);

    return (
        <BaseInput
            type="text"
            inputClassName={className ? `form-input ${className}` : "form-input"}
            style={style}
            inputStyle={{
                cursor: 'text',
                textAlign: 'right',
                ...(showStepper ? { paddingRight: '68px' } : {})
            }}
            value={displayValue}
            onChange={handleChange}
            onFocus={handleFocus}
            onMouseUp={handleMouseUp}
            onBlur={handleBlur}
            placeholder={placeholder}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                if (e.key === 'Enter') {
                    (e.target as HTMLInputElement).blur();
                } else if (showStepper && e.key === 'ArrowUp') {
                    e.preventDefault();
                    handleStep(1);
                } else if (showStepper && e.key === 'ArrowDown') {
                    e.preventDefault();
                    handleStep(-1);
                }
            }}
            disabled={disabled}
            rightActions={showStepper ? (
                <div className="numeric-stepper-group">
                    <button
                        type="button"
                        className="numeric-stepper-btn"
                        onClick={() => handleStep(-1)}
                        disabled={isMinDisabled}
                        tabIndex={-1}
                        aria-label="Azalt"
                    >
                        <Minus size={13} />
                    </button>
                    <button
                        type="button"
                        className="numeric-stepper-btn"
                        onClick={() => handleStep(1)}
                        disabled={isMaxDisabled}
                        tabIndex={-1}
                        aria-label="Artır"
                    >
                        <Plus size={13} />
                    </button>
                </div>
            ) : undefined}
        />
    );
};

export default BaseNumericInput;
