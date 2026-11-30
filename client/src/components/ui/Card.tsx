import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  compact?: boolean;
}

export function Card({
  interactive = false,
  compact = false,
  className = '',
  children,
  ...props
}: CardProps) {
  const classes = [
    'ciq-card',
    interactive ? 'ciq-card--interactive' : '',
    compact ? 'ciq-card--compact' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} {...props}>
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
  return (
    <div className="ciq-card__header">
      <div>
        <h3 className="ciq-card__title">{title}</h3>
        {subtitle && <p className="ciq-card__subtitle">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export interface StatCardProps {
  label: string;
  value: string;
  icon: ReactNode;
  badge?: ReactNode;
  footerLeft?: string;
  footerRight?: string;
}

export function StatCard({
  label,
  value,
  icon,
  badge,
  footerLeft,
  footerRight,
}: StatCardProps) {
  return (
    <Card interactive className="ciq-stat-card">
      <div className="ciq-stat-card__top">
        <span className="ciq-stat-card__label">{label}</span>
        <div className="ciq-stat-card__icon" aria-hidden="true">
          {icon}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.5rem' }}>
        <span className="ciq-stat-card__value tabular-nums">{value}</span>
        {badge}
      </div>
      {(footerLeft || footerRight) && (
        <div className="ciq-stat-card__footer">
          <span>{footerLeft}</span>
          <span className="tabular-nums">{footerRight}</span>
        </div>
      )}
    </Card>
  );
}
