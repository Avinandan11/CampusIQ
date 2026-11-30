export type ProgressTone = 'brand' | 'cyan' | 'success' | 'warning' | 'danger';

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  valueLabel?: string;
  tone?: ProgressTone;
  size?: 'sm' | 'md';
}

export function ProgressBar({
  value,
  max = 100,
  label,
  valueLabel,
  tone = 'brand',
  size = 'md',
}: ProgressBarProps) {
  const safeMax = max <= 0 ? 100 : max;
  const pct = Math.min(100, Math.max(0, (value / safeMax) * 100));

  return (
    <div className="ciq-progress">
      {(label || valueLabel) && (
        <div className="ciq-progress__meta">
          <span className="ciq-progress__label">{label}</span>
          <span className="ciq-progress__value tabular-nums">
            {valueLabel ?? `${Math.round(pct)}%`}
          </span>
        </div>
      )}
      <div
        className={`ciq-progress__track ${size === 'sm' ? 'ciq-progress__track--sm' : ''}`}
        role="progressbar"
        aria-label={label ?? 'Progress'}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(value)}
      >
        <div
          className={`ciq-progress__fill ciq-progress__fill--${tone}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
