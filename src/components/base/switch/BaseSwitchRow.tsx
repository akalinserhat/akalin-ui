import React, { forwardRef } from 'react';
import BaseSwitch from './BaseSwitch';
import './BaseSwitchRow.css';

export interface BaseSwitchRowProps {
  label: React.ReactNode;
  description?: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean, event: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  error?: boolean;
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  name?: string;
}

/**
 * Tek satıra yayılan "Metin + Boşluk + Switch" düzeninde standart açma/kapama satır bileşeni.
 */
const BaseSwitchRow = forwardRef<HTMLInputElement, BaseSwitchRowProps>(({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  error = false,
  className = '',
  style,
  id,
  name,
}, ref) => {
  return (
    <label
      htmlFor={id}
      className={`base-switch-row ${disabled ? 'is-disabled' : ''} ${className}`.trim()}
      style={style}
    >
      <span className="base-switch-row-text">
        <span className="base-switch-row-label">{label}</span>
        {description && (
          <span className="base-switch-row-description">{description}</span>
        )}
      </span>
      <span className="base-switch-row-spacer" aria-hidden="true" />
      <BaseSwitch
        ref={ref}
        id={id}
        name={name}
        checked={checked}
        disabled={disabled}
        error={error}
        onChange={(e) => onChange(e.target.checked, e)}
        className="base-switch-row-control"
      />
    </label>
  );
});

BaseSwitchRow.displayName = 'BaseSwitchRow';

export default BaseSwitchRow;
