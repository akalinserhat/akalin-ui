/**
 * Akalin UI - Genişleyebilen Çoklu Chip Giriş Bileşeni (ChipInput)
 *
 * Kullanıcı klavyeden veri girerken seçilen ayırıcı tuşa ("space" varsayılan veya "comma")
 * ya da Enter'a bastığında, veya toplu metin yapıştırdığında girilen değerleri otomatik
 * olarak chip öğelerine dönüştürür. Chip'e dönüşüm anında `onChipCreate` callback'ini
 * tetikleyerek dış doğrulama/zenginleştirme (ör. ürün kartı kontrolü) yapılmasını sağlar.
 */
import React, { useState, useRef, useCallback, useContext } from 'react';
import { Plus } from 'lucide-react';
import Chip from '../chip/Chip';
import { applyCasing, InputSettingsContext, type HarfDonusumu } from './BaseInput';
import './ChipInput.css';

export type ChipInputDelimiter = 'space' | 'comma' | 'both';

export interface ChipInputItem {
  id: string | number;
  label: string;
  subLabel?: string;
  badge?: string;
  icon?: React.ReactNode;
  status?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  tooltip?: string;
  meta?: any;
}

export interface ChipInputProps {
  items: ChipInputItem[];
  onItemsChange?: (items: ChipInputItem[]) => void;
  onChipCreate?: (
    tokens: string[],
    currentItems: ChipInputItem[]
  ) => Promise<ChipInputItem[] | void> | ChipInputItem[] | void;
  onChipRemove?: (item: ChipInputItem) => void;
  delimiter?: ChipInputDelimiter;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean | string;
  minHeight?: number;
  allowDuplicates?: boolean;
  uppercase?: boolean;
  casing?: HarfDonusumu;
  harfDonusumu?: HarfDonusumu;
  harfFormati?: HarfDonusumu;
  textTransform?: HarfDonusumu;
  className?: string;
  style?: React.CSSProperties;
  showAddButton?: boolean;
  onAddClick?: () => void;
  addButtonLabel?: string;
  addButtonTitle?: string;
}

const ChipInput: React.FC<ChipInputProps> = ({
  items,
  onItemsChange,
  onChipCreate,
  onChipRemove,
  delimiter = 'space',
  placeholder = 'Değer yazıp Space tuşuna basın veya liste yapıştırın...',
  disabled = false,
  error,
  minHeight,
  allowDuplicates = false,
  uppercase = false,
  casing,
  harfDonusumu,
  harfFormati,
  textTransform,
  className = '',
  style,
  showAddButton = false,
  onAddClick,
  addButtonLabel = 'Ekle',
  addButtonTitle
}) => {
  const inputContext = useContext(InputSettingsContext);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const rawCasing: HarfDonusumu | undefined =
    casing ||
    harfDonusumu ||
    harfFormati ||
    textTransform ||
    (uppercase ? 'hepsiBuyuk' : undefined) ||
    inputContext?.defaultCasing;

  const isNoneCasing =
    !rawCasing || rawCasing === 'none' || rawCasing === 'girildigiGibi' || rawCasing === 'serbest';
  const activeCasing: HarfDonusumu | undefined = !isNoneCasing ? rawCasing : undefined;

  const normalizeToken = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return '';
      return activeCasing ? applyCasing(trimmed, activeCasing) : trimmed;
    },
    [activeCasing]
  );

  const splitTokens = useCallback(
    (rawText: string): string[] => {
      const pattern =
        delimiter === 'comma'
          ? /[,;\n\r\t]+/
          : /[\s,;\n\r\t]+/;
      return rawText
        .split(pattern)
        .map(normalizeToken)
        .filter(Boolean);
    },
    [delimiter, normalizeToken]
  );

  const commitTokens = useCallback(
    async (rawTokens: string[]) => {
      if (disabled || rawTokens.length === 0) return;

      const existingSet = new Set(
        items.map((it) => String(it.label || it.id).trim().toLocaleLowerCase('tr-TR'))
      );

      const acceptedTokens: string[] = [];
      const seenBatch = new Set<string>();

      for (const raw of rawTokens) {
        const tok = normalizeToken(raw);
        if (!tok) continue;
        const lower = tok.toLocaleLowerCase('tr-TR');
        if (!allowDuplicates && (existingSet.has(lower) || seenBatch.has(lower))) {
          continue;
        }
        seenBatch.add(lower);
        acceptedTokens.push(tok);
      }

      if (acceptedTokens.length === 0) {
        setInputValue('');
        return;
      }

      setInputValue('');

      if (onChipCreate) {
        const result = await onChipCreate(acceptedTokens, items);
        if (Array.isArray(result) && result.length > 0 && onItemsChange) {
          onItemsChange([...items, ...result]);
        }
        return;
      }

      if (onItemsChange) {
        const newItems: ChipInputItem[] = acceptedTokens.map((tok) => ({
          id: tok,
          label: tok,
          status: 'default'
        }));
        onItemsChange([...items, ...newItems]);
      }
    },
    [disabled, items, normalizeToken, allowDuplicates, onChipCreate, onItemsChange]
  );

  const handleRemove = useCallback(
    (targetItem: ChipInputItem, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (disabled) return;
      if (onChipRemove) {
        onChipRemove(targetItem);
      } else if (onItemsChange) {
        onItemsChange(items.filter((it) => String(it.id) !== String(targetItem.id)));
      }
    },
    [disabled, items, onChipRemove, onItemsChange]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    const isSpaceTrigger = (delimiter === 'space' || delimiter === 'both') && e.key === ' ';
    const isCommaTrigger = (delimiter === 'comma' || delimiter === 'both') && e.key === ',';
    const isEnterTrigger = e.key === 'Enter';

    if (isSpaceTrigger || isCommaTrigger || isEnterTrigger) {
      if (inputValue.trim()) {
        e.preventDefault();
        commitTokens(splitTokens(inputValue));
      } else if (isSpaceTrigger || isCommaTrigger) {
        e.preventDefault();
      }
      return;
    }

    if (e.key === 'Backspace' && !inputValue && items.length > 0) {
      e.preventDefault();
      handleRemove(items[items.length - 1]);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const start = e.target.selectionStart;
    const end = e.target.selectionEnd;
    const val = activeCasing && rawVal ? applyCasing(rawVal, activeCasing) : rawVal;

    const hasActiveDelimiter =
      (delimiter === 'space' && /\s/.test(val)) ||
      (delimiter === 'comma' && val.includes(',')) ||
      (delimiter === 'both' && /[\s,]/.test(val));

    if (hasActiveDelimiter) {
      const tokens = splitTokens(val);
      if (tokens.length > 0) {
        commitTokens(tokens);
      } else {
        setInputValue('');
      }
      return;
    }

    setInputValue(val);
    if (activeCasing && rawVal !== val && start !== null && end !== null) {
      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.setSelectionRange(start, end);
        }
      });
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    const pasted = e.clipboardData?.getData('text') || '';
    if (!pasted) return;
    if (/[\s,;\n\r\t]/.test(pasted)) {
      e.preventDefault();
      const combined = inputValue ? `${inputValue} ${pasted}` : pasted;
      commitTokens(splitTokens(combined));
    }
  };

  const hasAddBtn = Boolean(showAddButton && onAddClick && !disabled);

  return (
    <div
      className={`chip-input-wrapper ${hasAddBtn ? 'has-add-button' : ''} ${error ? 'is-invalid' : ''} ${disabled ? 'is-disabled' : ''} ${className}`}
      style={{ ...(minHeight ? { minHeight } : {}), ...style }}
      onClick={() => {
        if (!disabled) inputRef.current?.focus();
      }}
    >
      {items.map((item) => {
        const chipVariant =
          item.status === 'warning'
            ? 'warning'
            : item.status === 'success'
              ? 'success'
              : item.status === 'danger'
                ? 'danger'
                : item.status === 'default'
                  ? 'text'
                  : 'tag';
        return (
          <Chip
            key={String(item.id)}
            label={item.label}
            subLabel={item.subLabel}
            badge={item.badge}
            icon={item.icon}
            variant={chipVariant}
            disabled={disabled}
            tooltip={item.tooltip}
            onRemove={!disabled ? (e) => handleRemove(item, e) : undefined}
          />
        );
      })}
      <input
        ref={inputRef}
        type="text"
        className="chip-input-field"
        value={inputValue}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        placeholder={items.length === 0 ? placeholder : ''}
        disabled={disabled}
        autoComplete="off"
      />
      {hasAddBtn && (
        <button
          type="button"
          className="chip-input-add-btn"
          title={addButtonTitle || addButtonLabel}
          onClick={(e) => {
            e.stopPropagation();
            onAddClick?.();
          }}
        >
          <Plus size={15} />
          {addButtonLabel && <span>{addButtonLabel}</span>}
        </button>
      )}
    </div>
  );
};

export default ChipInput;
