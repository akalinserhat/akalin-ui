import React, { forwardRef } from 'react';
import { Check, Minus } from 'lucide-react';
import './BaseCheckbox.css';

export interface BaseCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean, event: React.ChangeEvent<HTMLInputElement>) => void;
  label?: React.ReactNode;
  disabled?: boolean;
  indeterminate?: boolean;
  stopPropagation?: boolean;
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  name?: string;
  ariaLabel?: string;
}

/**
 * Standart Material Design uyumlu onay kutusu (Checkbox) bileşeni.
 */
const BaseCheckbox = forwardRef<HTMLInputElement, BaseCheckboxProps>(({
  checked,
  onChange,
  label,
  disabled = false,
  indeterminate = false,
  stopPropagation = false,
  className = '',
  style,
  id,
  name,
  ariaLabel,
}, ref) => {
  const handleContainerClick = (e: React.MouseEvent<HTMLLabelElement>) => {
    if (stopPropagation) {
      e.stopPropagation();
    }
  };

  return (
    <label
      htmlFor={id}
      onClick={handleContainerClick}
      className={`base-checkbox-wrapper ${checked ? 'is-checked' : ''} ${indeterminate ? 'is-indeterminate' : ''} ${disabled ? 'is-disabled' : ''} ${className}`.trim()}
      style={style}
    >
      <span className="base-checkbox-container">
        <input
          ref={ref}
          id={id}
          name={name}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={ariaLabel}
          className="base-checkbox-input"
          onChange={(e) => {
            if (stopPropagation) {
              e.stopPropagation();
            }
            onChange(e.target.checked, e);
          }}
        />
        <span className="base-checkbox-box" aria-hidden="true">
          {indeterminate ? <Minus size={13} strokeWidth={3} /> : checked ? <Check size={13} strokeWidth={3} /> : null}
        </span>
      </span>
      {label && <span className="base-checkbox-label">{label}</span>}
    </label>
  );
});

BaseCheckbox.displayName = 'BaseCheckbox';

export default BaseCheckbox;
