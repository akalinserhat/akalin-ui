import React, { useState, useEffect, useRef, useContext, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Minus, Plus, Trash2, X } from 'lucide-react';
import { DocumentHeaderFieldContext } from '../../../pages/base/BaseDocumentPage';
import { focusNextElement } from '../../../utils/domUtils';
import {
    useInputSettings,
    applyCasing,
    resolveActiveCasing,
    getCssTextTransform,
    type HarfDonusumu
} from '../input/BaseInput';

export interface DropdownOption {
    id: string | number;
    value?: string | number;
    label: string | React.ReactNode;
    group?: string;
    isAllOption?: boolean;
    rawValue?: any;
    searchText?: string;
    onDelete?: (e: React.MouseEvent) => void;
    deleteTitle?: string;
}

export interface DropdownExtraAction {
    icon?: React.ReactNode;
    label: string;
    onClick: () => void;
}

export interface BaseDropdownSeciciProps {
    id?: string;
    value?: any;
    onChange?: (id: any, rawValue?: any) => void;
    options: DropdownOption[];
    multiple?: boolean;
    disabled?: boolean;
    placeholder?: string;
    clearable?: boolean;
    className?: string;
    style?: React.CSSProperties;
    error?: boolean | string;
    extraAction?: DropdownExtraAction;
    displayText?: string;
    openOnClick?: boolean;
    emptyMessage?: string;
    autoFocusNext?: boolean;
    onCreateOption?: (text: string) => Promise<void> | void;
    createOptionLabel?: (text: string) => string;
    createOptionActionLabel?: string;
    createOptionPlaceholder?: string;
    casing?: HarfDonusumu;
    harfDonusumu?: HarfDonusumu;
    harfFormati?: HarfDonusumu;
    textTransform?: HarfDonusumu;
}

/**
 * ReactNode içerisindeki tüm metin düğümlerini (text nodes) rekürsif olarak çıkarır.
 */
export const extractTextFromNode = (node: React.ReactNode): string => {
    if (node === null || node === undefined || typeof node === 'boolean') {
        return '';
    }
    if (typeof node === 'string' || typeof node === 'number') {
        return String(node);
    }
    if (Array.isArray(node)) {
        return node.map(extractTextFromNode).join('');
    }
    if (React.isValidElement(node)) {
        return extractTextFromNode((node.props as any)?.children);
    }
    return '';
};

const TR_CHAR_MAP: Record<string, string> = {
    'ç': 'c', 'Ç': 'c',
    'ğ': 'g', 'Ğ': 'g',
    'ı': 'i', 'I': 'i',
    'İ': 'i', 'i': 'i',
    'ö': 'o', 'Ö': 'o',
    'ş': 's', 'Ş': 's',
    'ü': 'u', 'Ü': 'u'
};

/**
 * Türkçe karakterleri ve büyük/küçük harf farklarını normalize eder (1-1 karakter indeksi korunur).
 */
const normalizeSearchChar = (ch: string): string =>
    TR_CHAR_MAP[ch] ?? ch.toLocaleLowerCase('tr-TR');

const normalizeForSearch = (text: string): string => {
    let result = '';
    for (let i = 0; i < text.length; i++) {
        result += normalizeSearchChar(text[i]);
    }
    return result;
};

/**
 * Arama sorgusundaki eşleşen aralıkları [start, end] olarak bulur.
 * Önce tam ifade eşleşmesini, yoksa boşlukla ayrılmış tüm kelimelerin eşleşmelerini döndürür.
 */
const findMatchRanges = (text: string, query: string): [number, number][] => {
    const trimmed = query.trim();
    if (!trimmed || !text) return [];

    const normText = normalizeForSearch(text);
    const normQuery = normalizeForSearch(trimmed);
    if (!normQuery) return [];

    const ranges: [number, number][] = [];

    // 1. Tam ifade eşleşmesi
    let idx = normText.indexOf(normQuery);
    if (idx !== -1) {
        while (idx !== -1) {
            ranges.push([idx, idx + normQuery.length]);
            idx = normText.indexOf(normQuery, idx + normQuery.length);
        }
        return ranges;
    }

    // 2. Çoklu kelime eşleşmesi (her kelime ayrı ayrı vurgulanır)
    const tokens = normQuery.split(/\s+/).filter(Boolean);
    if (tokens.length <= 1) return [];

    for (const token of tokens) {
        let tIdx = normText.indexOf(token);
        if (tIdx === -1) return []; // Tüm kelimeler metinde geçmiyorsa eşleşme yok
        while (tIdx !== -1) {
            ranges.push([tIdx, tIdx + token.length]);
            tIdx = normText.indexOf(token, tIdx + token.length);
        }
    }

    // Çakışan veya bitişik aralıkları sıralayıp birleştir
    ranges.sort((a, b) => a[0] - b[0]);
    const merged: [number, number][] = [];
    for (const [start, end] of ranges) {
        const prev = merged[merged.length - 1];
        if (prev && start <= prev[1]) {
            prev[1] = Math.max(prev[1], end);
        } else {
            merged.push([start, end]);
        }
    }
    return merged;
};

/**
 * Verilen düz metin içinde aranan ifadeyi Türkçe karakter duyarlı şekilde bulup
 * eşleşen kısımları <span className="tree-search-highlight"> ile sarar.
 */
export const highlightString = (text: string, query: string): React.ReactNode => {
    if (!query || !text) return text;

    const ranges = findMatchRanges(text, query);
    if (ranges.length === 0) return text;

    const parts: React.ReactNode[] = [];
    let cursor = 0;
    let key = 0;

    for (const [start, end] of ranges) {
        if (start > cursor) {
            parts.push(text.substring(cursor, start));
        }
        parts.push(
            <span key={key++} className="tree-search-highlight">
                {text.substring(start, end)}
            </span>
        );
        cursor = end;
    }

    if (cursor < text.length) {
        parts.push(text.substring(cursor));
    }

    return <>{parts}</>;
};

/**
 * ReactNode ağacını (ikon, elementler, metinler vb.) koruyarak metin düğümlerindeki eşleşmeleri vurgular.
 */
export const highlightNode = (node: React.ReactNode, query: string): React.ReactNode => {
    if (!query || node === null || node === undefined || typeof node === 'boolean') {
        return node;
    }
    if (typeof node === 'string') {
        return highlightString(node, query);
    }
    if (typeof node === 'number') {
        return highlightString(String(node), query);
    }
    if (Array.isArray(node)) {
        return node.map((child, index) => (
            <React.Fragment key={index}>
                {highlightNode(child, query)}
            </React.Fragment>
        ));
    }
    if (React.isValidElement(node)) {
        const children = (node.props as any)?.children;
        if (children !== undefined && children !== null) {
            return React.cloneElement(node, {
                ...node.props,
                children: highlightNode(children, query)
            } as any);
        }
        return node;
    }
    return node;
};

const isTextMatch = (text: string, query: string): boolean => {
    const trimmed = query.trim();
    if (!trimmed) return true;
    const normText = normalizeForSearch(text);
    const normQuery = normalizeForSearch(trimmed);
    if (!normQuery) return true;
    if (normText.includes(normQuery)) return true;

    const tokens = normQuery.split(/\s+/).filter(Boolean);
    return tokens.length > 1 && tokens.every(token => normText.includes(token));
};

/**
 * Seçeneğin arama metniyle eşleşip eşleşmediğini kontrol eder.
 * Türkçe karakter duyarlılığı ve çoklu kelime desteği korunur.
 */
export const isOptionMatch = (opt: DropdownOption, query: string): boolean => {
    if (!query || !query.trim()) return true;

    // 1. Grup adı kontrolü
    if (opt.group && isTextMatch(opt.group, query)) {
        return true;
    }

    // 2. DropdownOption searchText kontrolü
    if (opt.searchText !== undefined && opt.searchText !== null) {
        if (isTextMatch(opt.searchText, query)) {
            return true;
        }
    }

    // 3. label string ise kontrol
    if (typeof opt.label === 'string') {
        if (isTextMatch(opt.label, query)) {
            return true;
        }
    } else if (opt.label) {
        // 4. label bir ReactNode ise rekürsif metin çıkarımı
        const extracted = extractTextFromNode(opt.label);
        if (extracted && isTextMatch(extracted, query)) {
            return true;
        }
    }

    // 5. rawValue alanları (ad, kdvOrani, Label, name, title)
    if (opt.rawValue) {
        const rawLabel = opt.rawValue.ad ?? opt.rawValue.kdvOrani ?? opt.rawValue.Label ?? opt.rawValue.name ?? opt.rawValue.title;
        if (rawLabel !== undefined && rawLabel !== null) {
            if (isTextMatch(String(rawLabel), query)) {
                return true;
            }
        }
    }

    return false;
};

/**
 * Seçeneğin label içeriğini arama sorgusuna göre vurgulu şekilde oluşturur.
 */
export const renderOptionLabel = (option: DropdownOption, query: string): React.ReactNode => {
    if (!query) {
        return option.label ?? option.searchText ?? null;
    }

    if (option.label !== undefined && option.label !== null) {
        if (typeof option.label === 'string') {
            return highlightString(option.label, query);
        }

        const hasText = extractTextFromNode(option.label).trim().length > 0;
        if (hasText) {
            return highlightNode(option.label, query);
        }

        if (option.searchText) {
            return (
                <span className="flex items-center gap-2">
                    {option.label}
                    {highlightString(option.searchText, query)}
                </span>
            );
        }

        return option.label;
    }

    if (option.searchText) {
        return highlightString(option.searchText, query);
    }

    return null;
};

export const renderHighlightedLabel = (label: string | React.ReactNode, query: string): React.ReactNode => {
    return highlightNode(label, query);
};

const BaseDropdownSecici: React.FC<BaseDropdownSeciciProps> = ({
    id,
    value,
    onChange,
    options = [],
    multiple = false,
    disabled = false,
    placeholder = "Seçiniz...",
    clearable = false,
    className,
    style,
    error,
    extraAction,
    displayText,
    openOnClick = true,
    emptyMessage = "Sonuç bulunamadı",
    autoFocusNext = true,
    onCreateOption,
    createOptionLabel,
    createOptionActionLabel,
    createOptionPlaceholder,
    casing,
    harfDonusumu,
    harfFormati,
    textTransform
}) => {
    const headerFieldContext = useContext(DocumentHeaderFieldContext);
    const inputContext = useInputSettings();
    const effectiveError = Boolean(error || headerFieldContext?.hasError);
    const isCreatable = Boolean(onCreateOption);
    const resolvedCasing = resolveActiveCasing(casing, harfDonusumu, harfFormati, textTransform, inputContext?.defaultCasing);
    const activeCasing = !disabled ? resolvedCasing : undefined;
    const cssTextTransform = getCssTextTransform(activeCasing);

    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [focusedIndex, setFocusedIndex] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [isCreatingInline, setIsCreatingInline] = useState(false);
    const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const searchStringRef = useRef<string>('');

    // Çoklu seçim için normalize edilmiş seçili ID dizisi
    const selectedIds = useMemo<string[]>(() => {
        if (!multiple) {
            if (value === undefined || value === null || value === '') return [];
            return [String(value)];
        }
        if (Array.isArray(value)) {
            return value
                .filter((v) => v !== undefined && v !== null && v !== '')
                .map((v) => String(v));
        }
        if (value !== undefined && value !== null && value !== '') {
            return [String(value)];
        }
        return [];
    }, [multiple, value]);

    const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

    // Filtrelenmiş seçenekler
    const filteredOptions = useMemo(() => {
        if (!searchQuery.trim()) {
            return options;
        }
        return options.filter(opt => isOptionMatch(opt, searchQuery.trim()));
    }, [options, searchQuery]);

    // Gruplanmış görünüm verisi
    const groupedSections = useMemo(() => {
        const hasAnyGroup = filteredOptions.some((o) => Boolean(o.group));
        if (!hasAnyGroup) return null;

        const ungrouped: { opt: DropdownOption; flatIdx: number }[] = [];
        const groupsMap = new Map<string, { opt: DropdownOption; flatIdx: number }[]>();

        filteredOptions.forEach((opt, flatIdx) => {
            if (!opt.group) {
                ungrouped.push({ opt, flatIdx });
            } else {
                const list = groupsMap.get(opt.group) || [];
                list.push({ opt, flatIdx });
                groupsMap.set(opt.group, list);
            }
        });

        return {
            ungrouped,
            groups: Array.from(groupsMap.entries()).map(([groupName, items]) => ({
                groupName,
                items
            }))
        };
    }, [filteredOptions]);

    // Dışarı tıklayınca kapat ve aramayı sıfırla
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const isOutsideContainer = containerRef.current && !containerRef.current.contains(event.target as Node);
            const isOutsideDropdown = dropdownRef.current && !dropdownRef.current.contains(event.target as Node);

            if (isOutsideContainer && isOutsideDropdown) {
                searchStringRef.current = '';
                setSearchQuery('');
                setIsCreatingInline(false);
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const getOptionLabelText = (opt: DropdownOption): string => {
        if (typeof opt.label === 'string') return opt.label;
        if (opt.searchText) return opt.searchText;
        const extracted = extractTextFromNode(opt.label);
        return extracted.trim() ? extracted : `Seçildi (${opt.id})`;
    };

    const trimmedQuery = searchQuery.trim();
    const hasExactQueryMatch = useMemo(() => {
        if (!trimmedQuery) return false;
        const lowerQ = trimmedQuery.toLocaleLowerCase('tr-TR');
        return options.some((opt) => getOptionLabelText(opt).toLocaleLowerCase('tr-TR') === lowerQ);
    }, [options, trimmedQuery]);

    const showInlineCreateRow = Boolean(isCreatable && trimmedQuery && !hasExactQueryMatch);
    const showCreateStarterRow = Boolean(isCreatable && !trimmedQuery && createOptionActionLabel);
    const hasBottomActionRow = Boolean(extraAction || showInlineCreateRow || showCreateStarterRow);

    // Dropdown açıldığında veya arama değiştiğinde odaklanan öğeyi ayarla
    useEffect(() => {
        if (isDropdownOpen) {
            if (!searchQuery) {
                if (value !== undefined && value !== null) {
                    const idx = filteredOptions.findIndex(o => o.id?.toString() === value?.toString());
                    setFocusedIndex(idx >= 0 ? idx : 0);
                } else {
                    setFocusedIndex(0);
                }
            } else {
                setFocusedIndex(filteredOptions.length > 0 ? 0 : (hasBottomActionRow ? 0 : -1));
            }
        }
    }, [isDropdownOpen, searchQuery, value, filteredOptions.length, hasBottomActionRow]);

    // Odaklanan item'ı kaydır
    useEffect(() => {
        if (isDropdownOpen && focusedIndex >= 0) {
            const el = dropdownRef.current?.querySelector('.tree-node.focused') ||
                document.body.querySelector('.custom-tree-dropdown .tree-node.focused');
            if (el) {
                el.scrollIntoView({ block: 'nearest' });
            }
        }
    }, [focusedIndex, isDropdownOpen]);

    const [dropdownStyles, setDropdownStyles] = useState<React.CSSProperties>({});

    useEffect(() => {
        if (!isDropdownOpen) return;

        const updatePosition = () => {
            if (containerRef.current) {
                const rect = containerRef.current.getBoundingClientRect();
                setDropdownStyles({
                    position: 'fixed',
                    top: `${rect.bottom + 4}px`,
                    left: `${rect.left}px`,
                    width: `${rect.width}px`,
                    zIndex: 9999
                });
            }
        };

        updatePosition();
        window.addEventListener('scroll', updatePosition, true);
        window.addEventListener('resize', updatePosition);
        return () => {
            window.removeEventListener('scroll', updatePosition, true);
            window.removeEventListener('resize', updatePosition);
        };
    }, [isDropdownOpen, filteredOptions.length]);

    const isAllOptionItem = (opt?: DropdownOption) =>
        Boolean(opt && (opt.isAllOption || String(opt.id) === 'all'));

    const submitCreateOption = async (rawText: string, forceFocusNext = false) => {
        const trimmed = rawText.trim();
        if (!trimmed || !onCreateOption || isSubmittingCreate) return;
        const text = activeCasing ? applyCasing(trimmed, activeCasing) : trimmed;
        setIsSubmittingCreate(true);
        try {
            await onCreateOption(text);
            searchStringRef.current = '';
            setSearchQuery('');
            setIsCreatingInline(false);
            setIsDropdownOpen(false);
            if (autoFocusNext || forceFocusNext) {
                focusNextElement(containerRef.current);
            }
        } catch {
            // Hata durumunda kullanıcının yazdığı metni ve giriş alanını koru
            requestAnimationFrame(() => inputRef.current?.focus());
        } finally {
            setIsSubmittingCreate(false);
        }
    };

    const startInlineCreate = () => {
        searchStringRef.current = '';
        setSearchQuery('');
        setIsCreatingInline(true);
        setIsDropdownOpen(true);
        requestAnimationFrame(() => {
            inputRef.current?.focus();
        });
    };

    const handleSelect = (optionId: any) => {
        if (optionId === 'CREATE_INLINE_OPTION') {
            if (trimmedQuery && !hasExactQueryMatch) {
                void submitCreateOption(trimmedQuery);
            } else {
                startInlineCreate();
            }
            return;
        }

        searchStringRef.current = '';
        setSearchQuery('');
        setIsCreatingInline(false);

        if (optionId === 'EXTRA_ACTION' && extraAction) {
            setIsDropdownOpen(false);
            extraAction.onClick();
            return;
        }

        if (multiple) {
            const clickedOpt = options.find((o) => String(o.id) === String(optionId));
            const allOpt = options.find((o) => isAllOptionItem(o));
            let nextIds: (string | number)[];

            if (isAllOptionItem(clickedOpt)) {
                nextIds = [clickedOpt!.id];
            } else {
                const withoutAll = selectedIds.filter((idStr) => {
                    const matchOpt = options.find((o) => String(o.id) === idStr);
                    return !isAllOptionItem(matchOpt);
                });
                const targetStr = String(optionId);
                if (withoutAll.includes(targetStr)) {
                    const remaining = withoutAll.filter((idStr) => idStr !== targetStr);
                    nextIds = remaining.length > 0 ? remaining : (allOpt ? [allOpt.id] : []);
                } else {
                    nextIds = [...withoutAll, optionId];
                }
            }

            if (onChange) {
                const selectedRaw = options
                    .filter((o) => nextIds.map(String).includes(String(o.id)))
                    .map((o) => o.rawValue ?? o);
                onChange(nextIds, selectedRaw);
            }
            return;
        }

        if (onChange) {
            const selectedOpt = options.find(o => o.id === optionId);
            onChange(optionId, selectedOpt?.rawValue);
        }
        setIsDropdownOpen(false);

        if (autoFocusNext) {
            focusNextElement(containerRef.current);
        }
    };

    const handleGroupToggle = (groupName: string) => {
        if (!multiple || disabled) return;
        const groupOpts = options.filter((o) => o.group === groupName && !isAllOptionItem(o));
        if (groupOpts.length === 0) return;

        const groupIds = groupOpts.map((o) => String(o.id));
        const allOpt = options.find((o) => isAllOptionItem(o));
        const withoutAll = selectedIds.filter((idStr) => {
            const matchOpt = options.find((o) => String(o.id) === idStr);
            return !isAllOptionItem(matchOpt);
        });

        const isEveryGroupItemSelected = groupIds.every((gid) => withoutAll.includes(gid));
        let nextIds: string[];

        if (isEveryGroupItemSelected) {
            const remaining = withoutAll.filter((idStr) => !groupIds.includes(idStr));
            nextIds = remaining.length > 0 ? remaining : (allOpt ? [String(allOpt.id)] : []);
        } else {
            const combined = new Set([...withoutAll, ...groupIds]);
            nextIds = Array.from(combined);
        }

        if (onChange) {
            const selectedRaw = options
                .filter((o) => nextIds.includes(String(o.id)))
                .map((o) => o.rawValue ?? o);
            onChange(nextIds, selectedRaw);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (disabled || isSubmittingCreate) return;
        const totalItems = filteredOptions.length + (hasBottomActionRow ? 1 : 0);

        // Dropdown kapalıyken veya seçili değer varken ilk tuş vuruşunda aramayı temiz başlat
        if (!isDropdownOpen && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            setIsDropdownOpen(true);
            if (e.key !== ' ') {
                searchStringRef.current = e.key;
                setSearchQuery(e.key);
            }
            return;
        }

        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                if (!isDropdownOpen) {
                    setIsDropdownOpen(true);
                } else if (totalItems > 0) {
                    setFocusedIndex(prev => (prev < totalItems - 1 ? prev + 1 : prev));
                }
                break;
            case 'ArrowUp':
                e.preventDefault();
                if (isDropdownOpen && totalItems > 0) {
                    setFocusedIndex(prev => (prev > 0 ? prev - 1 : prev));
                }
                break;
            case 'Enter':
                e.preventDefault();
                if (isCreatable && isCreatingInline && trimmedQuery && !hasExactQueryMatch) {
                    void submitCreateOption(trimmedQuery);
                } else if (isDropdownOpen) {
                    if ((showInlineCreateRow || showCreateStarterRow) && focusedIndex === filteredOptions.length) {
                        handleSelect('CREATE_INLINE_OPTION');
                    } else if (extraAction && focusedIndex === filteredOptions.length) {
                        handleSelect('EXTRA_ACTION');
                    } else if (filteredOptions[focusedIndex]) {
                        handleSelect(filteredOptions[focusedIndex].id);
                    } else if (showInlineCreateRow) {
                        void submitCreateOption(trimmedQuery);
                    }
                } else {
                    setIsDropdownOpen(true);
                }
                break;
            case 'Escape':
                searchStringRef.current = '';
                setSearchQuery('');
                setIsCreatingInline(false);
                setIsDropdownOpen(false);
                break;
            case 'Tab':
                if (isCreatable && (isDropdownOpen || isCreatingInline)) {
                    if (showInlineCreateRow) {
                        e.preventDefault();
                        void submitCreateOption(trimmedQuery, true);
                        return;
                    }
                    if (trimmedQuery && hasExactQueryMatch) {
                        const exactOpt = options.find(
                            (opt) => getOptionLabelText(opt).toLocaleLowerCase('tr-TR') === trimmedQuery.toLocaleLowerCase('tr-TR')
                        );
                        if (exactOpt) {
                            searchStringRef.current = '';
                            setSearchQuery('');
                            setIsCreatingInline(false);
                            setIsDropdownOpen(false);
                            if (onChange) {
                                onChange(exactOpt.id, exactOpt.rawValue);
                            }
                            return;
                        }
                    }
                }
                searchStringRef.current = '';
                setSearchQuery('');
                setIsCreatingInline(false);
                setIsDropdownOpen(false);
                break;
        }
    };

    let resolvedDisplayText = displayText;
    if (!resolvedDisplayText) {
        if (multiple) {
            if (selectedIds.length === 0) {
                resolvedDisplayText = '';
            } else {
                const matchedOpts = selectedIds
                    .map((idStr) => options.find((o) => String(o.id) === idStr))
                    .filter((o): o is DropdownOption => Boolean(o));
                if (matchedOpts.length > 0) {
                    resolvedDisplayText = matchedOpts.map(getOptionLabelText).join(', ');
                } else {
                    resolvedDisplayText = selectedIds.join(', ');
                }
            }
        } else {
            const selectedOpt = options.find(o => o.id?.toString() === value?.toString());
            if (selectedOpt) {
                resolvedDisplayText = getOptionLabelText(selectedOpt);
            } else if (value !== undefined && value !== null && value !== '') {
                resolvedDisplayText = `Seçildi (${value})`;
            } else {
                resolvedDisplayText = '';
            }
        }
    }

    const hasEffectiveValue = multiple
        ? selectedIds.length > 0 && !(selectedIds.length === 1 && selectedIds[0] === 'all')
        : Boolean(value);

    const inputValue = (isCreatingInline || isDropdownOpen)
        ? searchQuery
        : (resolvedDisplayText || '');

    return (
        <div
            ref={containerRef}
            className={`relative w-full ${className || ''}`}
            style={style}
            onBlur={(e) => {
                const isOutsideContainer = containerRef.current && !containerRef.current.contains(e.relatedTarget as Node);
                const isOutsideDropdown = dropdownRef.current && !dropdownRef.current.contains(e.relatedTarget as Node);

                if (isOutsideContainer && isOutsideDropdown) {
                    searchStringRef.current = '';
                    setSearchQuery('');
                    setIsCreatingInline(false);
                    setIsDropdownOpen(false);
                }
            }}
            tabIndex={-1}
        >
            <div className={`dropdown-secici-wrapper ${effectiveError ? 'is-invalid' : ''}`}>
                <input
                    ref={inputRef}
                    id={id || 'dropdown-secici'}
                    type="text"
                    className={`form-input ${effectiveError ? 'is-invalid' : ''} ${(clearable && hasEffectiveValue) || isCreatingInline ? 'has-clear' : ''}`}
                    style={(isCreatable && (isDropdownOpen || isCreatingInline) && cssTextTransform) ? { textTransform: cssTextTransform } : undefined}
                    value={inputValue}
                    onChange={(e) => {
                        if (disabled || isSubmittingCreate) return;
                        const input = e.target;
                        const start = input.selectionStart;
                        const end = input.selectionEnd;
                        const rawVal = input.value;
                        const shouldApplyCasing = isCreatable && activeCasing && rawVal;
                        const val = shouldApplyCasing ? applyCasing(rawVal, activeCasing) : rawVal;
                        if (shouldApplyCasing && val !== rawVal) {
                            input.value = val;
                            if (start !== null && end !== null) {
                                requestAnimationFrame(() => {
                                    input.setSelectionRange(start, end);
                                });
                            }
                        }
                        searchStringRef.current = val;
                        setSearchQuery(val);
                        if (!isDropdownOpen) {
                            setIsDropdownOpen(true);
                        }
                    }}
                    onKeyDown={handleKeyDown}
                    onClick={() => {
                        if (openOnClick && !disabled && !isDropdownOpen) {
                            setIsDropdownOpen(true);
                        }
                    }}
                    disabled={disabled || isSubmittingCreate}
                    readOnly={disabled || isSubmittingCreate}
                    placeholder={
                        isCreatingInline
                            ? (createOptionPlaceholder || 'Yeni grup adını yazıp Enter\'a basın...')
                            : (isDropdownOpen && resolvedDisplayText ? resolvedDisplayText : (placeholder || 'Seçiniz...'))
                    }
                    autoComplete="off"
                />
                <div className="dropdown-action-container">
                    {showInlineCreateRow && (
                        <button
                            type="button"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                void submitCreateOption(trimmedQuery);
                            }}
                            disabled={disabled || isSubmittingCreate}
                            tabIndex={-1}
                            title={createOptionLabel ? createOptionLabel(trimmedQuery) : `"${trimmedQuery}" oluştur`}
                            className="dropdown-action-btn dropdown-create-confirm-btn"
                        >
                            <Check size={16} />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            if (disabled || isSubmittingCreate) return;
                            if (isCreatingInline) {
                                searchStringRef.current = '';
                                setSearchQuery('');
                                setIsCreatingInline(false);
                                setIsDropdownOpen(false);
                                return;
                            }
                            if (clearable && hasEffectiveValue) {
                                // For dropdowns, immediately clear without alert, as standard dropdowns do
                                const allOpt = options.find((o) => isAllOptionItem(o));
                                if (onChange) {
                                    onChange(multiple ? (allOpt ? [allOpt.id] : []) : null, null);
                                }
                                searchStringRef.current = '';
                                setSearchQuery('');
                            } else {
                                if (isDropdownOpen) {
                                    searchStringRef.current = '';
                                    setSearchQuery('');
                                } else {
                                    requestAnimationFrame(() => inputRef.current?.focus());
                                }
                                setIsDropdownOpen(!isDropdownOpen);
                            }
                        }}
                        disabled={disabled || isSubmittingCreate}
                        tabIndex={-1}
                        title={
                            isCreatingInline
                                ? 'İptal'
                                : ((clearable && hasEffectiveValue) ? "Seçimi Temizle" : "Seçim Menüsü")
                        }
                        className="dropdown-action-btn"
                    >
                        {(isCreatingInline || (clearable && hasEffectiveValue)) ? <X size={16} /> : <ChevronDown size={16} />}
                    </button>
                </div>
            </div>

            {isDropdownOpen && createPortal(
                <div
                    ref={dropdownRef}
                    className="custom-tree-dropdown fade-in-fast"
                    style={dropdownStyles}
                    onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                            e.nativeEvent.stopImmediatePropagation();
                        }
                    }}
                >
                    <div className="tree-content">
                        {filteredOptions.length === 0 ? (
                            <div className="tree-node-empty">
                                {emptyMessage || 'Sonuç bulunamadı'}
                            </div>
                        ) : groupedSections ? (
                            <>
                                {groupedSections.ungrouped.map(({ opt: o, flatIdx: idx }) => {
                                    const isSelected = selectedIdSet.has(String(o.id));
                                    return (
                                        <div
                                            key={o.id}
                                            className={`tree-node ${focusedIndex === idx ? 'focused' : ''} ${isSelected ? 'selected' : ''}`}
                                            onMouseDown={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                                    e.nativeEvent.stopImmediatePropagation();
                                                }
                                                handleSelect(o.id);
                                            }}
                                            onMouseEnter={() => setFocusedIndex(idx)}
                                        >
                                            <div className="tree-node-content flex justify-between items-center w-full">
                                                <div className={`tree-node-label flex-1 flex items-center ${isSelected ? 'font-semibold' : ''}`}>
                                                    {multiple && (
                                                        <span className={`tree-multi-checkbox ${isSelected ? 'checked' : ''}`}>
                                                            {isSelected && <Check size={12} />}
                                                        </span>
                                                    )}
                                                    {renderOptionLabel(o, searchQuery)}
                                                </div>
                                                <div className="flex items-center gap-4">
                                                    {o.onDelete && (
                                                        <button
                                                            type="button"
                                                            className="dropdown-option-delete-btn"
                                                            title={o.deleteTitle || 'Sil'}
                                                            onMouseDown={(e) => {
                                                                e.preventDefault();
                                                                e.stopPropagation();
                                                                if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                                                    e.nativeEvent.stopImmediatePropagation();
                                                                }
                                                                setIsDropdownOpen(false);
                                                                o.onDelete?.(e);
                                                            }}
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    )}
                                                    {!multiple && isSelected && <Check size={18} className="tree-check-icon" />}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {groupedSections.groups.map(({ groupName, items }) => {
                                    const groupSelectableItems = items.filter(({ opt }) => !isAllOptionItem(opt));
                                    const selectedCountInGroup = groupSelectableItems.filter(({ opt }) =>
                                        selectedIdSet.has(String(opt.id))
                                    ).length;
                                    const isAllGroupSelected =
                                        groupSelectableItems.length > 0 &&
                                        selectedCountInGroup === groupSelectableItems.length;
                                    const isPartialGroupSelected =
                                        selectedCountInGroup > 0 && !isAllGroupSelected;

                                    return (
                                        <React.Fragment key={`group_${groupName}`}>
                                            <div
                                                className={`tree-group-header ${multiple ? 'selectable' : ''} ${isAllGroupSelected ? 'group-selected' : ''
                                                    }`}
                                                onMouseDown={(e) => {
                                                    if (!multiple) return;
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                                        e.nativeEvent.stopImmediatePropagation();
                                                    }
                                                    handleGroupToggle(groupName);
                                                }}
                                            >
                                                <div className="flex items-center">
                                                    {multiple && (
                                                        <span
                                                            className={`tree-multi-checkbox ${isAllGroupSelected
                                                                ? 'checked'
                                                                : isPartialGroupSelected
                                                                    ? 'partial'
                                                                    : ''
                                                                }`}
                                                        >
                                                            {isAllGroupSelected ? (
                                                                <Check size={12} />
                                                            ) : isPartialGroupSelected ? (
                                                                <Minus size={12} />
                                                            ) : null}
                                                        </span>
                                                    )}
                                                    <span>{groupName}</span>
                                                </div>
                                                {multiple && groupSelectableItems.length > 0 && (
                                                    <span className="tree-group-badge">
                                                        {selectedCountInGroup}/{groupSelectableItems.length}
                                                    </span>
                                                )}
                                            </div>

                                            {items.map(({ opt: o, flatIdx: idx }) => {
                                                const isSelected = selectedIdSet.has(String(o.id));
                                                return (
                                                    <div
                                                        key={o.id}
                                                        className={`tree-node grouped-item ${focusedIndex === idx ? 'focused' : ''} ${isSelected ? 'selected' : ''
                                                            }`}
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                                                e.nativeEvent.stopImmediatePropagation();
                                                            }
                                                            handleSelect(o.id);
                                                        }}
                                                        onMouseEnter={() => setFocusedIndex(idx)}
                                                    >
                                                        <div className="tree-node-content flex justify-between items-center w-full">
                                                            <div
                                                                className={`tree-node-label flex-1 flex items-center ${isSelected ? 'font-semibold' : ''
                                                                    }`}
                                                            >
                                                                {multiple && (
                                                                    <span
                                                                        className={`tree-multi-checkbox ${isSelected ? 'checked' : ''
                                                                            }`}
                                                                    >
                                                                        {isSelected && <Check size={12} />}
                                                                    </span>
                                                                )}
                                                                {renderOptionLabel(o, searchQuery)}
                                                            </div>
                                                            <div className="flex items-center gap-4">
                                                                {o.onDelete && (
                                                                    <button
                                                                        type="button"
                                                                        className="dropdown-option-delete-btn"
                                                                        title={o.deleteTitle || 'Sil'}
                                                                        onMouseDown={(e) => {
                                                                            e.preventDefault();
                                                                            e.stopPropagation();
                                                                            if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                                                                e.nativeEvent.stopImmediatePropagation();
                                                                            }
                                                                            setIsDropdownOpen(false);
                                                                            o.onDelete?.(e);
                                                                        }}
                                                                    >
                                                                        <Trash2 size={14} />
                                                                    </button>
                                                                )}
                                                                {!multiple && isSelected && (
                                                                    <Check size={18} className="tree-check-icon" />
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </React.Fragment>
                                    );
                                })}
                            </>
                        ) : (
                            filteredOptions.map((o, idx) => {
                                const isSelected = selectedIdSet.has(String(o.id));
                                return (
                                    <div
                                        key={o.id}
                                        className={`tree-node ${focusedIndex === idx ? 'focused' : ''} ${isSelected ? 'selected' : ''}`}
                                        onMouseDown={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                                e.nativeEvent.stopImmediatePropagation();
                                            }
                                            handleSelect(o.id);
                                        }}
                                        onMouseEnter={() => setFocusedIndex(idx)}
                                    >
                                        <div className="tree-node-content flex justify-between items-center w-full">
                                            <div className={`tree-node-label flex-1 flex items-center ${isSelected ? 'font-semibold' : ''}`}>
                                                {multiple && (
                                                    <span className={`tree-multi-checkbox ${isSelected ? 'checked' : ''}`}>
                                                        {isSelected && <Check size={12} />}
                                                    </span>
                                                )}
                                                {renderOptionLabel(o, searchQuery)}
                                            </div>
                                            <div className="flex items-center gap-4">
                                                {o.onDelete && (
                                                    <button
                                                        type="button"
                                                        className="dropdown-option-delete-btn"
                                                        title={o.deleteTitle || 'Sil'}
                                                        onMouseDown={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                                                e.nativeEvent.stopImmediatePropagation();
                                                            }
                                                            setIsDropdownOpen(false);
                                                            o.onDelete?.(e);
                                                        }}
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                )}
                                                {!multiple && isSelected && <Check size={18} className="tree-check-icon" />}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}

                        {(showInlineCreateRow || showCreateStarterRow) ? (
                            <div
                                className={`tree-node tree-node-extra-action ${focusedIndex === filteredOptions.length ? 'focused' : ''}`}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                        e.nativeEvent.stopImmediatePropagation();
                                    }
                                    handleSelect('CREATE_INLINE_OPTION');
                                }}
                                onMouseEnter={() => setFocusedIndex(filteredOptions.length)}
                            >
                                <div className="tree-node-content flex items-center">
                                    <span className="mr-2 flex items-center"><Plus size={14} /></span>
                                    <span className="tree-node-label">
                                        {showInlineCreateRow
                                            ? (createOptionLabel ? createOptionLabel(trimmedQuery) : `"${trimmedQuery}" oluştur`)
                                            : createOptionActionLabel}
                                    </span>
                                </div>
                            </div>
                        ) : extraAction && (
                            <div
                                className={`tree-node tree-node-extra-action ${focusedIndex === filteredOptions.length ? 'focused' : ''}`}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (e.nativeEvent && e.nativeEvent.stopImmediatePropagation) {
                                        e.nativeEvent.stopImmediatePropagation();
                                    }
                                    handleSelect('EXTRA_ACTION');
                                }}
                                onMouseEnter={() => setFocusedIndex(filteredOptions.length)}
                            >
                                <div className="tree-node-content flex items-center">
                                    {extraAction.icon && <span className="mr-2 flex items-center">{extraAction.icon}</span>}
                                    <span className="tree-node-label">{extraAction.label}</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default BaseDropdownSecici;
