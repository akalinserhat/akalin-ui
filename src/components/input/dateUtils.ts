/**
 * @file dateUtils.ts
 * @description Akalin UI - Tarih ve Takvim Yardımcı Fonksiyonları.
 * DateInput ve DateRangeInput bileşenleri tarafından ortak kullanılır.
 */

import type React from 'react';

export const normalizeDate = (dateStr?: string | null): string => {
    if (!dateStr) return '';
    let s = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
    s = s.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
        return s;
    }
    if (/^\d{2}\.\d{2}\.\d{4}$/.test(s)) {
        const [d, m, y] = s.split('.');
        return `${y}-${m}-${d}`;
    }
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
        const [d, m, y] = s.split('/');
        return `${y}-${m}-${d}`;
    }
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }
    return s;
};

export const formatDateToDisplay = (dateStr?: string | null): string => {
    const normalized = normalizeDate(dateStr);
    if (!normalized) return '';
    const parts = normalized.split('-');
    if (parts.length === 3) {
        return `${parts[2]}.${parts[1]}.${parts[0]}`;
    }
    return normalized;
};

export const getDateString = (d: Date): string => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
};

export const parseUserDateInput = (val: string): string | null => {
    if (!val) return null;
    const s = val.trim();
    if (!s) return null;

    // YYYY-MM-DD
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
        const [y, m, d] = s.split('-').map(Number);
        const date = new Date(y, m - 1, d);
        if (date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }

    // DD.MM.YYYY, DD/MM/YYYY or DD-MM-YYYY
    if (/^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(s)) {
        const parts = s.split(/[./-]/).map(Number);
        const d = parts[0];
        const m = parts[1];
        const y = parts[2];
        const date = new Date(y, m - 1, d);
        if (date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }

    // DDMMYYYY (8 digits)
    if (/^\d{8}$/.test(s)) {
        const d = Number(s.substring(0, 2));
        const m = Number(s.substring(2, 4));
        const y = Number(s.substring(4, 8));
        const date = new Date(y, m - 1, d);
        if (date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }

    return null;
};

export const isCompleteTypedDate = (val: string): boolean => {
    const s = val.trim();
    return /^\d{2}[./-]\d{2}[./-]\d{4}$/.test(s) || /^\d{4}-\d{2}-\d{2}$/.test(s) || /^\d{8}$/.test(s);
};

export const isSameDay = (d: Date, dateStr?: string | null): boolean => {
    const normalized = normalizeDate(dateStr);
    if (!normalized) return false;
    return getDateString(d) === normalized;
};

export const isDayInRange = (d: Date, startStr?: string | null, endStr?: string | null): boolean => {
    const s = normalizeDate(startStr);
    const e = normalizeDate(endStr);
    if (!s || !e) return false;
    const currentStr = getDateString(d);
    return currentStr > s && currentStr < e;
};

export const getDaysInMonth = (date: Date): (Date | null)[] => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // Monday as start of the week
    let startDayOfWeek = firstDayOfMonth.getDay() - 1;
    if (startDayOfWeek === -1) startDayOfWeek = 6;

    const totalDays = lastDayOfMonth.getDate();
    const days: (Date | null)[] = [];

    for (let i = 0; i < startDayOfWeek; i++) {
        days.push(null);
    }
    for (let day = 1; day <= totalDays; day++) {
        days.push(new Date(year, month, day));
    }
    return days;
};

export const getWeekDays = (lang = 'tr'): string[] => {
    if (lang.startsWith('en')) {
        return ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
    }
    return ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
};

export const getMonthName = (monthIndex: number, lang = 'tr'): string => {
    const trMonths = [
        'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
        'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
    ];
    const enMonths = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];
    return lang.startsWith('en') ? enMonths[monthIndex] : trMonths[monthIndex];
};

export const computePopoverPosition = (
    anchorEl: HTMLElement,
    popoverWidth = 280,
    estimatedHeight = 310
): React.CSSProperties => {
    const rect = anchorEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const gap = 6;

    const spaceBelow = viewportHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openAbove = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    let left = rect.left;
    if (left + popoverWidth > viewportWidth - 8) {
        left = Math.max(8, viewportWidth - popoverWidth - 8);
    }
    if (left < 8) {
        left = 8;
    }

    if (openAbove) {
        return {
            position: 'fixed',
            bottom: `${Math.max(8, viewportHeight - rect.top + gap)}px`,
            top: 'auto',
            left: `${left}px`,
            marginTop: 0,
            zIndex: 10050
        };
    }

    return {
        position: 'fixed',
        top: `${rect.bottom + gap}px`,
        bottom: 'auto',
        left: `${left}px`,
        marginTop: 0,
        zIndex: 10050
    };
};
