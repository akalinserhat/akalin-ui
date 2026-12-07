/**
 * @file DateInput.tsx
 * @description Akalin UI - Tarih Giriş Bileşeni.
 * Üzerine gelindiğinde ok işareti (default cursor) gösterir; tıklandığında takvim açılır
 * ve kullanıcı takvim açıkken klavyeden doğrudan tarih girişi yapabilir.
 */

import React, { useRef, forwardRef, useState, useEffect, useCallback, useContext } from 'react';
import { createPortal } from 'react-dom';
import { Calendar } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DocumentFormContext, DocumentHeaderFieldContext } from '../../pages/base/BaseDocumentPage';
import {
    normalizeDate,
    formatDateToDisplay,
    getDateString,
    parseUserDateInput,
    isCompleteTypedDate,
    isSameDay,
    getDaysInMonth,
    getWeekDays,
    getMonthName,
    computePopoverPosition
} from './dateUtils';
import './DatePicker.css';

export interface DateInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
    value?: string | null;
    onChange?: (e: React.ChangeEvent<HTMLInputElement> | any) => void;
    className?: string;
    style?: React.CSSProperties;
    disabled?: boolean;
    id?: string;
    name?: string;
    autoFocus?: boolean;
    error?: boolean | string;
    min?: string;
    max?: string;
}

const DateInput = forwardRef<HTMLInputElement, DateInputProps>(({
    value,
    onChange,
    className,
    style,
    disabled,
    readOnly,
    id,
    name,
    autoFocus,
    placeholder,
    error,
    min,
    max,
    onKeyDown,
    onClick,
    onFocus,
    onBlur,
    ...props
}, ref) => {
    const { t, i18n } = useTranslation();
    const formContext = (useContext as any)(DocumentFormContext);
    const headerFieldContext = useContext(DocumentHeaderFieldContext);

    const formError = (name && formContext?.errors?.[name]) || (id && formContext?.errors?.[id]);
    const hasError = Boolean(
        error ||
        formError ||
        headerFieldContext?.hasError ||
        (className && className.includes('is-invalid'))
    );

    const normalizedValue = normalizeDate(value);
    const minDate = normalizeDate(min);
    const maxDate = normalizeDate(max);

    const [isOpen, setIsOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [inputText, setInputText] = useState(() => formatDateToDisplay(normalizedValue));
    const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({});

    const inputTextRef = useRef(formatDateToDisplay(normalizedValue));
    const latestValueRef = useRef(normalizedValue);
    const containerRef = useRef<HTMLDivElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const internalInputRef = useRef<HTMLInputElement>(null);
    const isUserInteractingRef = useRef(false);
    const wasOpenOnMouseDownRef = useRef(false);

    const setMergedInputRef = useCallback((node: HTMLInputElement | null) => {
        (internalInputRef as React.MutableRefObject<HTMLInputElement | null>).current = node;
        if (typeof ref === 'function') {
            ref(node);
        } else if (ref) {
            (ref as React.MutableRefObject<HTMLInputElement | null>).current = node;
        }
    }, [ref]);

    const updateInputText = useCallback((val: string) => {
        inputTextRef.current = val;
        setInputText(val);
    }, []);

    useEffect(() => {
        latestValueRef.current = normalizedValue;
        if (!isEditing) {
            updateInputText(formatDateToDisplay(normalizedValue));
        }
    }, [normalizedValue, isEditing, updateInputText]);

    const [viewDate, setViewDate] = useState<Date>(() => {
        if (normalizedValue) {
            const [y, m, d] = normalizedValue.split('-').map(Number);
            if (y && m) return new Date(y, m - 1, d || 1);
        }
        return new Date();
    });

    const syncViewDate = useCallback((targetIso?: string) => {
        const norm = normalizeDate(targetIso ?? latestValueRef.current);
        if (norm) {
            const [y, m, d] = norm.split('-').map(Number);
            if (y && m) {
                setViewDate(new Date(y, m - 1, d || 1));
                return;
            }
        }
        setViewDate(new Date());
    }, []);

    const isDateDisabled = useCallback((isoDate: string): boolean => {
        if (minDate && isoDate < minDate) return true;
        if (maxDate && isoDate > maxDate) return true;
        return false;
    }, [minDate, maxDate]);

    const emitValue = useCallback((isoDate: string) => {
        latestValueRef.current = isoDate;
        if (!onChange) return;
        const inputEl = internalInputRef.current;
        const syntheticEvent = {
            target: {
                ...(inputEl || {}),
                value: isoDate,
                name: name || '',
                id: id || '',
                type: 'date'
            },
            currentTarget: {
                ...(inputEl || {}),
                value: isoDate,
                name: name || '',
                id: id || '',
                type: 'date'
            },
            preventDefault: () => {},
            stopPropagation: () => {}
        };
        onChange(syntheticEvent as unknown as React.ChangeEvent<HTMLInputElement>);
    }, [onChange, name, id]);

    useEffect(() => {
        if (!isOpen) return;

        const updatePosition = () => {
            if (containerRef.current) {
                setPopoverStyle(computePopoverPosition(containerRef.current));
            }
        };

        updatePosition();
        window.addEventListener('scroll', updatePosition, true);
        window.addEventListener('resize', updatePosition);
        return () => {
            window.removeEventListener('scroll', updatePosition, true);
            window.removeEventListener('resize', updatePosition);
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            const inContainer = containerRef.current?.contains(target);
            const inPopover = popoverRef.current?.contains(target);
            if (!inContainer && !inPopover) {
                setIsOpen(false);
                isUserInteractingRef.current = false;
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    useEffect(() => {
        if (autoFocus && !disabled) {
            internalInputRef.current?.focus();
        }
    }, [autoFocus, disabled]);

    const commitTypedValue = useCallback(() => {
        const rawText = inputTextRef.current;
        const currentIso = latestValueRef.current;
        const parsed = parseUserDateInput(rawText);

        if (parsed && !isDateDisabled(parsed)) {
            updateInputText(formatDateToDisplay(parsed));
            syncViewDate(parsed);
            if (parsed !== currentIso) {
                emitValue(parsed);
            }
        } else if (!rawText.trim()) {
            updateInputText('');
            if (currentIso !== '') {
                emitValue('');
            }
        } else {
            updateInputText(formatDateToDisplay(currentIso));
        }
    }, [emitValue, isDateDisabled, syncViewDate, updateInputText]);

    const openCalendarAndFocus = useCallback((selectAll: boolean) => {
        if (disabled || readOnly) return;
        syncViewDate();
        setIsOpen(true);
        setIsEditing(true);
        internalInputRef.current?.focus();
        if (selectAll) {
            requestAnimationFrame(() => {
                internalInputRef.current?.select();
            });
        }
    }, [disabled, readOnly, syncViewDate]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        updateInputText(val);
        if (isCompleteTypedDate(val)) {
            const parsed = parseUserDateInput(val);
            if (parsed && !isDateDisabled(parsed)) {
                syncViewDate(parsed);
                if (parsed !== latestValueRef.current) {
                    emitValue(parsed);
                }
            }
        }
    };

    const handleInputFocus = (e: React.FocusEvent<HTMLInputElement>) => {
        setIsEditing(true);
        updateInputText(formatDateToDisplay(latestValueRef.current));
        if (isUserInteractingRef.current) {
            syncViewDate();
            setIsOpen(true);
        }
        if (onFocus) {
            onFocus(e);
        }
    };

    const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
        setIsEditing(false);
        commitTypedValue();
        setTimeout(() => {
            if (typeof document !== 'undefined') {
                const activeEl = document.activeElement;
                const inContainer = containerRef.current?.contains(activeEl);
                const inPopover = popoverRef.current?.contains(activeEl);
                if (!inContainer && !inPopover) {
                    setIsOpen(false);
                    isUserInteractingRef.current = false;
                }
            }
        }, 0);
        if (onBlur) {
            onBlur(e);
        }
    };

    const handleInputClick = (e: React.MouseEvent<HTMLInputElement>) => {
        if (!disabled && !readOnly) {
            if (!wasOpenOnMouseDownRef.current) {
                openCalendarAndFocus(true);
            }
        }
        if (onClick) {
            onClick(e);
        }
    };

    const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        const isInSpreadsheet = Boolean(containerRef.current?.closest('.spreadsheet-cell'));

        if (e.key === 'Escape') {
            if (isOpen) {
                e.preventDefault();
                e.stopPropagation();
                setIsOpen(false);
                const parsed = parseUserDateInput(inputTextRef.current);
                if (!parsed || isDateDisabled(parsed)) {
                    updateInputText(formatDateToDisplay(latestValueRef.current));
                }
            }
        } else if (e.key === 'ArrowDown' && !isOpen && !isInSpreadsheet && !disabled && !readOnly) {
            e.preventDefault();
            syncViewDate();
            setIsOpen(true);
        } else if (e.key === 'Enter') {
            commitTypedValue();
            if (isOpen) {
                e.preventDefault();
                setIsOpen(false);
            }
        } else if (e.key === 'Tab') {
            setIsOpen(false);
        }

        if (onKeyDown) {
            onKeyDown(e);
        }
    };

    const handlePrevMonth = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const handleNextMonth = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const handleDayClick = (dayDate: Date) => {
        const dateStr = getDateString(dayDate);
        if (isDateDisabled(dateStr)) return;
        setIsEditing(false);
        updateInputText(formatDateToDisplay(dateStr));
        emitValue(dateStr);
        setIsOpen(false);
        internalInputRef.current?.focus();
    };

    const todayStr = getDateString(new Date());
    const lang = i18n.language || 'tr';
    const inputClassName = ['tarih-secici-input', className || 'form-input', hasError ? 'is-invalid' : '']
        .filter(Boolean)
        .join(' ');

    return (
        <div
            ref={containerRef}
            className={`tarih-secici-wrapper ${disabled ? 'disabled' : ''}`}
            style={style}
            onMouseDown={() => {
                isUserInteractingRef.current = true;
                wasOpenOnMouseDownRef.current = isOpen;
            }}
        >
            <input
                id={id}
                name={name}
                ref={setMergedInputRef}
                type="text"
                className={inputClassName}
                value={isEditing ? inputText : formatDateToDisplay(normalizedValue)}
                placeholder={placeholder || t('TarihSecici_placeholder', 'GG.AA.YYYY')}
                onChange={handleInputChange}
                onFocus={handleInputFocus}
                onBlur={handleInputBlur}
                onClick={handleInputClick}
                onKeyDown={handleInputKeyDown}
                disabled={disabled}
                readOnly={readOnly}
                autoComplete="off"
                {...props}
            />

            <span
                className="tarih-secici-icon-btn"
                onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    isUserInteractingRef.current = true;
                    wasOpenOnMouseDownRef.current = isOpen;
                }}
                onClick={(e) => {
                    e.stopPropagation();
                    if (disabled || readOnly) return;
                    if (!wasOpenOnMouseDownRef.current) {
                        openCalendarAndFocus(true);
                    } else {
                        setIsOpen(false);
                    }
                }}
            >
                <Calendar size={16} />
            </span>

            {isOpen && !disabled && !readOnly && typeof document !== 'undefined' && createPortal(
                <div
                    ref={popoverRef}
                    className="date-range-popover"
                    style={popoverStyle}
                    onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="popover-header">
                        <button type="button" className="month-nav-btn" onClick={handlePrevMonth} tabIndex={-1}>
                            &lt;
                        </button>
                        <span className="month-title">
                            {getMonthName(viewDate.getMonth(), lang)} {viewDate.getFullYear()}
                        </span>
                        <button type="button" className="month-nav-btn" onClick={handleNextMonth} tabIndex={-1}>
                            &gt;
                        </button>
                    </div>

                    <div className="days-grid">
                        {getWeekDays(lang).map(day => (
                            <span key={day} className="day-name">{day}</span>
                        ))}
                    </div>

                    <div className="days-grid">
                        {getDaysInMonth(viewDate).map((day, idx) => {
                            if (!day) return <span key={`empty-${idx}`} className="day-cell empty" />;

                            const dayStr = getDateString(day);
                            const selected = isSameDay(day, latestValueRef.current || normalizedValue);
                            const isToday = dayStr === todayStr;
                            const dayDisabled = isDateDisabled(dayStr);

                            return (
                                <button
                                    key={dayStr}
                                    type="button"
                                    tabIndex={-1}
                                    disabled={dayDisabled}
                                    className={`day-cell ${selected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
                                    onClick={() => handleDayClick(day)}
                                >
                                    {day.getDate()}
                                </button>
                            );
                        })}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
});

DateInput.displayName = 'DateInput';

export default DateInput;
