/**
 * Akalin UI - Tarih Aralığı Seçici Giriş Bileşeni (DateRangeInput.tsx)
 * 
 * Başlıca Görevleri:
 * - Başlangıç ve bitiş tarihlerini klavyeden doğrudan yazarak veya takvim üzerinden aralık (range) şeklinde seçtirmek
 * - Üzerine gelindiğinde ok işareti (default cursor) göstermek, tıklandığında takvimi açıp aktif alana odaklanarak klavye girişine izin vermek
 * - Popover takvim açılır penceresi üzerinden ay ve gün navigasyonu sağlamak
 * - Form doğrulama (DocumentFormContext) ve hata durumlarını yönetmek
 */

import React, { forwardRef, useContext, useRef, useImperativeHandle, useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import FieldError from '../common/FieldError';
import { DocumentFormContext } from '../../pages/base/BaseDocumentPage';
import {
    normalizeDate,
    formatDateToDisplay,
    getDateString,
    parseUserDateInput,
    isCompleteTypedDate,
    isSameDay,
    isDayInRange,
    getDaysInMonth,
    getWeekDays,
    getMonthName,
    computePopoverPosition
} from './dateUtils';
import './DatePicker.css';

export interface DateRangeInputProps {
    id?: string;
    startDate?: string;
    endDate?: string;
    baslangicTarihi?: string;
    bitisTarihi?: string;
    onChange?: (startDate: string, endDate: string) => void;
    startName?: string;
    endName?: string;
    baslangicName?: string;
    bitisName?: string;
    disabled?: boolean;
    required?: boolean;
    placeholderStart?: string;
    placeholderEnd?: string;
    placeholderBaslangic?: string;
    placeholderBitis?: string;
    errorStart?: boolean;
    errorEnd?: boolean;
    errorBaslangic?: boolean;
    errorBitis?: boolean;
    className?: string;
    autoFocus?: boolean;
}

export type TarihAraligiSeciciProps = DateRangeInputProps;

const DateRangeInput = forwardRef<any, DateRangeInputProps>(({
    id = 'dateRangeInput',
    startDate,
    endDate,
    baslangicTarihi,
    bitisTarihi,
    onChange,
    startName,
    endName,
    baslangicName = 'baslangicTarihi',
    bitisName = 'bitisTarihi',
    disabled,
    required,
    placeholderStart,
    placeholderEnd,
    placeholderBaslangic,
    placeholderBitis,
    errorStart,
    errorEnd,
    errorBaslangic,
    errorBitis,
    className = '',
    autoFocus = false,
}, ref) => {
    const { t, i18n } = useTranslation();
    const formContext = (useContext as any)(DocumentFormContext);
    const formErrors = formContext?.errors;

    const actualStartDate = startDate !== undefined ? startDate : baslangicTarihi;
    const actualEndDate = endDate !== undefined ? endDate : bitisTarihi;
    const actualStartName = startName || baslangicName;
    const actualEndName = endName || bitisName;

    const [isOpen, setIsOpen] = useState(false);
    const [activeField, setActiveField] = useState<'start' | 'end' | null>(null);
    const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({});

    const [startText, setStartText] = useState(() => formatDateToDisplay(actualStartDate));
    const [endText, setEndText] = useState(() => formatDateToDisplay(actualEndDate));
    const [isEditingStart, setIsEditingStart] = useState(false);
    const [isEditingEnd, setIsEditingEnd] = useState(false);

    const startTextRef = useRef(formatDateToDisplay(actualStartDate));
    const endTextRef = useRef(formatDateToDisplay(actualEndDate));
    const latestStartRef = useRef(normalizeDate(actualStartDate));
    const latestEndRef = useRef(normalizeDate(actualEndDate));
    const isUserInteractingRef = useRef(false);
    const wasOpenOnMouseDownRef = useRef(false);
    const activeFieldOnMouseDownRef = useRef<'start' | 'end' | null>(null);

    const updateStartText = useCallback((val: string) => {
        startTextRef.current = val;
        setStartText(val);
    }, []);

    const updateEndText = useCallback((val: string) => {
        endTextRef.current = val;
        setEndText(val);
    }, []);

    useEffect(() => {
        latestStartRef.current = normalizeDate(actualStartDate);
        if (!isEditingStart) {
            updateStartText(formatDateToDisplay(actualStartDate));
        }
    }, [actualStartDate, isEditingStart, updateStartText]);

    useEffect(() => {
        latestEndRef.current = normalizeDate(actualEndDate);
        if (!isEditingEnd) {
            updateEndText(formatDateToDisplay(actualEndDate));
        }
    }, [actualEndDate, isEditingEnd, updateEndText]);

    const emitChange = useCallback((newStart: string, newEnd: string) => {
        latestStartRef.current = newStart;
        latestEndRef.current = newEnd;
        updateStartText(formatDateToDisplay(newStart));
        updateEndText(formatDateToDisplay(newEnd));
        if (onChange) {
            onChange(newStart, newEnd);
        }
    }, [onChange, updateStartText, updateEndText]);

    const [viewDate, setViewDate] = useState<Date>(() => {
        const s = normalizeDate(actualStartDate);
        if (s) {
            const [y, m, d] = s.split('-').map(Number);
            if (y && m) return new Date(y, m - 1, d || 1);
        }
        return new Date();
    });

    const containerRef = useRef<HTMLDivElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);
    const startInputRef = useRef<HTMLInputElement>(null);
    const endInputRef = useRef<HTMLInputElement>(null);

    const syncViewDateToField = useCallback((field: 'start' | 'end') => {
        const currentStart = latestStartRef.current || normalizeDate(actualStartDate);
        const currentEnd = latestEndRef.current || normalizeDate(actualEndDate);
        const targetDate = field === 'end' ? (currentEnd || currentStart) : (currentStart || currentEnd);
        const norm = normalizeDate(targetDate);
        if (norm) {
            const [y, m, d] = norm.split('-').map(Number);
            if (y && m) {
                setViewDate(new Date(y, m - 1, d || 1));
            }
        }
    }, [actualStartDate, actualEndDate]);

    const focusFieldAndOpen = useCallback((field: 'start' | 'end', selectAll: boolean) => {
        if (disabled) return;
        setActiveField(field);
        syncViewDateToField(field);
        setIsOpen(true);
        const targetInput = field === 'start' ? startInputRef.current : endInputRef.current;
        if (field === 'start') {
            setIsEditingStart(true);
        } else {
            setIsEditingEnd(true);
        }
        targetInput?.focus();
        if (selectAll) {
            requestAnimationFrame(() => {
                targetInput?.select();
            });
        }
    }, [disabled, syncViewDateToField]);

    // Forward ref to allow parent components to programmatically open/focus the calendar
    useImperativeHandle(ref, () => ({
        focus: () => {
            if (!disabled) {
                setActiveField('start');
                syncViewDateToField('start');
                startInputRef.current?.focus();
            }
        }
    }));

    // Update fixed portal coordinates while open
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

    // Handle outside clicks to close the calendar popover
    useEffect(() => {
        if (!isOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;
            const inContainer = containerRef.current?.contains(target);
            const inPopover = popoverRef.current?.contains(target);
            if (!inContainer && !inPopover) {
                setIsOpen(false);
                setActiveField(null);
                isUserInteractingRef.current = false;
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    // Handle autoFocus property
    useEffect(() => {
        if (autoFocus && !disabled) {
            setActiveField('start');
            syncViewDateToField('start');
            startInputRef.current?.focus();
        }
    }, [autoFocus, disabled, syncViewDateToField]);

    const baslangicError = errorStart || errorBaslangic || (formErrors && formErrors[actualStartName]);
    const bitisError = errorEnd || errorBitis || (formErrors && formErrors[actualEndName]);
    const hasError = !!baslangicError || !!bitisError;

    // Month Navigation handlers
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

    // Calendar click logic
    const handleDayClick = (dayDate: Date) => {
        const dateStr = getDateString(dayDate);
        const s = latestStartRef.current;
        const e = latestEndRef.current;

        if (activeField === 'end') {
            // User explicitly wants to select or update the END date
            const newStart = (s && dateStr < s) ? dateStr : (s || dateStr);
            const newEnd = (s && dateStr < s) ? s : dateStr;
            setIsEditingStart(false);
            setIsEditingEnd(false);
            emitChange(newStart, newEnd);
            setIsOpen(false);
            setActiveField(null);
            return;
        }

        if (activeField === 'start') {
            // User explicitly wants to select or update the START date
            const newStart = dateStr;
            const newEnd = (e && dateStr > e) ? '' : (e || '');
            setIsEditingStart(false);
            emitChange(newStart, newEnd);
            setActiveField('end');
            setIsEditingEnd(true);
            endInputRef.current?.focus();
            requestAnimationFrame(() => {
                endInputRef.current?.select();
            });
            return;
        }

        // Generic click (neither field specifically focused)
        if (!s || (s && e)) {
            emitChange(dateStr, '');
            setActiveField('end');
            setIsEditingEnd(true);
            endInputRef.current?.focus();
            requestAnimationFrame(() => {
                endInputRef.current?.select();
            });
        } else {
            const newStart = dateStr >= s ? s : dateStr;
            const newEnd = dateStr >= s ? dateStr : s;
            setIsEditingStart(false);
            setIsEditingEnd(false);
            emitChange(newStart, newEnd);
            setIsOpen(false);
            setActiveField(null);
        }
    };

    const checkCloseOnFocusLeave = () => {
        setTimeout(() => {
            if (typeof document !== 'undefined') {
                const activeEl = document.activeElement;
                const inContainer = containerRef.current?.contains(activeEl);
                const inPopover = popoverRef.current?.contains(activeEl);
                if (!activeEl || (!inContainer && !inPopover)) {
                    setIsOpen(false);
                    setActiveField(null);
                    isUserInteractingRef.current = false;
                }
            }
        }, 0);
    };

    // Text Input typing handlers
    const handleStartBlur = () => {
        setIsEditingStart(false);
        const rawText = startTextRef.current;
        const parsed = parseUserDateInput(rawText);
        const currentStart = latestStartRef.current;
        const currentEnd = latestEndRef.current;

        if (parsed) {
            if (currentEnd && parsed > currentEnd) {
                emitChange(parsed, parsed);
            } else if (parsed !== currentStart) {
                emitChange(parsed, currentEnd || '');
            } else {
                updateStartText(formatDateToDisplay(currentStart));
            }
        } else if (!rawText.trim()) {
            if (currentStart !== '') {
                emitChange('', currentEnd || '');
            }
        } else {
            updateStartText(formatDateToDisplay(currentStart));
        }
        checkCloseOnFocusLeave();
    };

    const handleEndBlur = () => {
        setIsEditingEnd(false);
        const rawText = endTextRef.current;
        const parsed = parseUserDateInput(rawText);
        const currentStart = latestStartRef.current;
        const currentEnd = latestEndRef.current;

        if (parsed) {
            if (currentStart && parsed < currentStart) {
                emitChange(parsed, currentStart);
            } else if (parsed !== currentEnd) {
                emitChange(currentStart || '', parsed);
            } else {
                updateEndText(formatDateToDisplay(currentEnd));
            }
        } else if (!rawText.trim()) {
            if (currentEnd !== '') {
                emitChange(currentStart || '', '');
            }
        } else {
            updateEndText(formatDateToDisplay(currentEnd));
        }
        checkCloseOnFocusLeave();
    };

    const handleStartChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        updateStartText(val);
        if (isCompleteTypedDate(val)) {
            const parsed = parseUserDateInput(val);
            if (parsed && parsed !== latestStartRef.current) {
                const currentEnd = latestEndRef.current;
                latestStartRef.current = parsed;
                if (onChange) {
                    onChange(parsed, currentEnd || '');
                }
                const [y, m, d] = parsed.split('-').map(Number);
                if (y && m) setViewDate(new Date(y, m - 1, d || 1));
            }
        }
    };

    const handleEndChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        updateEndText(val);
        if (isCompleteTypedDate(val)) {
            const parsed = parseUserDateInput(val);
            if (parsed && parsed !== latestEndRef.current) {
                const currentStart = latestStartRef.current;
                latestEndRef.current = parsed;
                if (onChange) {
                    onChange(currentStart || '', parsed);
                }
                const [y, m, d] = parsed.split('-').map(Number);
                if (y && m) setViewDate(new Date(y, m - 1, d || 1));
            }
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, field: 'start' | 'end') => {
        if (e.key === 'Escape') {
            setIsOpen(false);
            setActiveField(null);
        } else if (e.key === 'ArrowDown' && !isOpen) {
            e.preventDefault();
            setActiveField(field);
            syncViewDateToField(field);
            setIsOpen(true);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (field === 'start') {
                handleStartBlur();
                setActiveField('end');
                setIsEditingEnd(true);
                endInputRef.current?.focus();
                requestAnimationFrame(() => {
                    endInputRef.current?.select();
                });
            } else {
                handleEndBlur();
                setIsOpen(false);
                setActiveField(null);
            }
        }
    };

    const resolveTargetField = (): 'start' | 'end' => {
        const s = latestStartRef.current;
        const e = latestEndRef.current;
        return (!s || (s && e)) ? 'start' : 'end';
    };

    const handleContainerClick = () => {
        if (disabled) return;
        if (!wasOpenOnMouseDownRef.current) {
            const targetField = resolveTargetField();
            focusFieldAndOpen(targetField, true);
        } else {
            const currentField = activeField || resolveTargetField();
            focusFieldAndOpen(currentField, false);
        }
    };

    const todayStr = getDateString(new Date());
    const lang = i18n.language || 'tr';

    return (
        <div
            id={id}
            ref={containerRef}
            className={`flex-col w-full tarih-araligi-wrapper ${className}`}
            onMouseDown={() => {
                isUserInteractingRef.current = true;
                wasOpenOnMouseDownRef.current = isOpen;
                activeFieldOnMouseDownRef.current = activeField;
            }}
        >
            <div
                className={`tarih-araligi-input-container ${hasError ? 'is-invalid' : ''} ${disabled ? 'disabled' : ''}`}
                onClick={handleContainerClick}
            >
                <input
                    ref={startInputRef}
                    type="text"
                    name={actualStartName}
                    value={isEditingStart ? startText : formatDateToDisplay(actualStartDate)}
                    placeholder={placeholderStart || placeholderBaslangic || t('TarihAraligi_baslangic') || 'Başlangıç'}
                    className={`tarih-araligi-sub-input start-date ${activeField === 'start' && isOpen ? 'active' : ''}`}
                    disabled={disabled}
                    required={required}
                    autoComplete="off"
                    onClick={(e) => {
                        e.stopPropagation();
                        const alreadyOpenAndActive = wasOpenOnMouseDownRef.current && activeFieldOnMouseDownRef.current === 'start';
                        focusFieldAndOpen('start', !alreadyOpenAndActive);
                    }}
                    onFocus={() => {
                        setActiveField('start');
                        setIsEditingStart(true);
                        updateStartText(formatDateToDisplay(latestStartRef.current || actualStartDate));
                        syncViewDateToField('start');
                        if (isUserInteractingRef.current) {
                            setIsOpen(true);
                        }
                    }}
                    onBlur={handleStartBlur}
                    onChange={handleStartChange}
                    onKeyDown={(e) => handleKeyDown(e, 'start')}
                />

                <span className="tarih-araligi-separator">-</span>

                <input
                    ref={endInputRef}
                    type="text"
                    name={actualEndName}
                    value={isEditingEnd ? endText : formatDateToDisplay(actualEndDate)}
                    placeholder={placeholderEnd || placeholderBitis || t('TarihAraligi_bitis') || 'Bitiş'}
                    className={`tarih-araligi-sub-input end-date ${activeField === 'end' && isOpen ? 'active' : ''}`}
                    disabled={disabled}
                    autoComplete="off"
                    onClick={(e) => {
                        e.stopPropagation();
                        const alreadyOpenAndActive = wasOpenOnMouseDownRef.current && activeFieldOnMouseDownRef.current === 'end';
                        focusFieldAndOpen('end', !alreadyOpenAndActive);
                    }}
                    onFocus={() => {
                        setActiveField('end');
                        setIsEditingEnd(true);
                        updateEndText(formatDateToDisplay(latestEndRef.current || actualEndDate));
                        syncViewDateToField('end');
                        if (isUserInteractingRef.current) {
                            setIsOpen(true);
                        }
                    }}
                    onBlur={handleEndBlur}
                    onChange={handleEndChange}
                    onKeyDown={(e) => handleKeyDown(e, 'end')}
                />

                <div className="flex-grow flex-1" />

                <span
                    className="tarih-araligi-icon-btn"
                    onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        isUserInteractingRef.current = true;
                        wasOpenOnMouseDownRef.current = isOpen;
                        activeFieldOnMouseDownRef.current = activeField;
                    }}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (disabled) return;
                        if (!wasOpenOnMouseDownRef.current) {
                            const targetField = resolveTargetField();
                            focusFieldAndOpen(targetField, true);
                        } else {
                            setIsOpen(false);
                            setActiveField(null);
                        }
                    }}
                >
                    <Calendar size={16} />
                </span>

                {isOpen && !disabled && typeof document !== 'undefined' && createPortal(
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

                                const isStart = isSameDay(day, actualStartDate);
                                const isEnd = isSameDay(day, actualEndDate);
                                const isInRange = isDayInRange(day, actualStartDate, actualEndDate);
                                const dayStr = getDateString(day);
                                const isToday = dayStr === todayStr;

                                return (
                                    <button
                                        key={dayStr}
                                        type="button"
                                        tabIndex={-1}
                                        className={`day-cell ${isStart ? 'range-start' : ''} ${isEnd ? 'range-end' : ''} ${isInRange ? 'range-between' : ''} ${isToday ? 'today' : ''}`}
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

            {(baslangicError || bitisError) && (
                <div className="flex-col gap-4 mt-4 w-full">
                    {baslangicError && <FieldError error={baslangicError} />}
                    {bitisError && bitisError !== baslangicError && <FieldError error={bitisError} />}
                </div>
            )}
        </div>
    );
});

DateRangeInput.displayName = 'DateRangeInput';

export { DateRangeInput as TarihAraligiSecici };
export default DateRangeInput;
