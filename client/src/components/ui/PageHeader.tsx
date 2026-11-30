import type { ReactNode } from 'react';

export interface PageHeaderProps {
  eyebrow?: string;
  eyebrowIcon?: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({
  eyebrow,
  eyebrowIcon,
  title,
  subtitle,
  actions,
}: PageHeaderProps) {
  return (
    <header className="ciq-page-header">
      <div>
        {eyebrow && (
          <div className="ciq-page-header__eyebrow">
            {eyebrowIcon}
            <span>{eyebrow}</span>
          </div>
        )}
        <h1 className="ciq-page-header__title">{title}</h1>
        {subtitle && <p className="ciq-page-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ciq-page-header__actions">{actions}</div>}
    </header>
  );
}
