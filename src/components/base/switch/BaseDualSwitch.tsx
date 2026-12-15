import React from 'react';
import './BaseDualSwitch.css';

export interface BaseDualSwitchOption<T extends string | number = string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
}

export interface BaseDualSwitchProps<T extends string | number = string> {
  value: T;
  onChange: (value: T) => void;
  leftOption: BaseDualSwitchOption<T>;
  rightOption: BaseDualSwitchOption<T>;
  label?: React.ReactNode;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  style?: React.CSSProperties;
  id?: string;
}

function BaseDualSwitchInner<T extends string | number = string>(
  {
    value,
    onChange,
    leftOption,
    rightOption,
    label,
    disabled = false,
    size = 'md',
    className = '',
    style,
    id
  }: BaseDualSwitchProps<T>,
  ref: React.ForwardedRef<HTMLButtonElement>
) {
  const isRight = value === rightOption.value;

  const handleToggle = () => {
    if (disabled) return;
    onChange(isRight ? leftOption.value : rightOption.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (isRight) onChange(leftOption.value);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (!isRight) onChange(rightOption.value);
    }
  };

  return (
    <div
      className={`base-dual-switch-wrapper is-size-${size} ${disabled ? 'is-disabled' : ''} ${className}`}
      style={style}
    >
      {label && <span className="base-dual-switch-field-label">{label}</span>}

      <div className="base-dual-switch-control">
        <button
          type="button"
          className={`base-dual-switch-side ${!isRight ? 'is-active' : ''}`}
          disabled={disabled}
          onClick={() => !disabled && onChange(leftOption.value)}
        >
          {leftOption.icon && <span className="base-dual-switch-icon">{leftOption.icon}</span>}
          <span>{leftOption.label}</span>
        </button>

        <button
          id={id}
          ref={ref}
          type="button"
          role="switch"
          aria-checked={isRight}
          aria-label={
            typeof label === 'string'
              ? label
              : `${String(leftOption.label)} / ${String(rightOption.label)}`
          }
          disabled={disabled}
          className={`base-dual-switch-track ${isRight ? 'is-right' : 'is-left'}`}
          onClick={handleToggle}
          onKeyDown={handleKeyDown}
        >
          <span className="base-dual-switch-thumb" />
        </button>

        <button
          type="button"
          className={`base-dual-switch-side ${isRight ? 'is-active' : ''}`}
          disabled={disabled}
          onClick={() => !disabled && onChange(rightOption.value)}
        >
          {rightOption.icon && <span className="base-dual-switch-icon">{rightOption.icon}</span>}
          <span>{rightOption.label}</span>
        </button>
      </div>
    </div>
  );
}

const BaseDualSwitch = React.forwardRef(BaseDualSwitchInner) as <
  T extends string | number = string
>(
  props: BaseDualSwitchProps<T> & { ref?: React.ForwardedRef<HTMLButtonElement> }
) => React.ReactElement;

export default BaseDualSwitch;
