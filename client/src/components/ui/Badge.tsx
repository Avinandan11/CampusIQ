import type { ReactNode } from 'react';

export type BadgeVariant = 'default' | 'accent' | 'cyan' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
}

export function Badge({ variant = 'default', icon, children }: BadgeProps) {
  return (
    <span className={`ciq-badge ciq-badge--${variant}`}>
      {icon}
      <span>{children}</span>
    </span>
  );
}
