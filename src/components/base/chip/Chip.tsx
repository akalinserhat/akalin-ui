/**
 * Akalin UI - Standart Chip Bileşeni (Chip)
 * Belge Ayarları (TemplateBuilder) ile birebir aynı pill chip tasarımını sunar.
 */
import React from 'react';
import { X } from 'lucide-react';
import './Chip.css';

export type ChipVariant = 'tag' | 'text' | 'warning' | 'success' | 'danger';

export interface ChipProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  label: React.ReactNode;
  subLabel?: React.ReactNode;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  variant?: ChipVariant;
  disabled?: boolean;
  tooltip?: string;
  onRemove?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  children?: React.ReactNode;
}

const VARIANT_CLASS_MAP: Record<ChipVariant, string> = {
  tag: 'is-tag',
  text: 'is-text',
  warning: 'is-warning',
  success: 'is-success',
  danger: 'is-danger'
};

const Chip: React.FC<ChipProps> = ({
  label,
  subLabel,
  badge,
  icon,
  variant = 'tag',
  disabled = false,
  tooltip,
  onRemove,
  className = '',
  children,
  ...restProps
}) => {
  const variantClass = VARIANT_CLASS_MAP[variant] || 'is-tag';
  return (
    <div
      className={`akalin-chip template-chip-item ${variantClass} ${disabled ? 'disabled' : ''} ${className}`.trim()}
      title={tooltip}
      {...restProps}
    >
      {icon && <span className="inline-flex items-center flex-shrink-0">{icon}</span>}
      <span className="template-chip-text">{label}</span>
      {subLabel && <span className="template-chip-subtext">{subLabel}</span>}
      {badge && <span className="template-chip-casing-badge">{badge}</span>}
      {children}
      {!disabled && onRemove && (
        <button
          type="button"
          className="template-chip-btn remove"
          onClick={(e) => {
            e.stopPropagation();
            onRemove(e);
          }}
          title="Kaldır"
          aria-label="Kaldır"
        >
          <X size={11} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
};

export default Chip;
