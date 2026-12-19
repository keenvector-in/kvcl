import type { ReactNode } from 'react';

export interface PageHeaderProps {
  title: string;
  description?: string;
  /** Right-aligned controls, e.g. a primary Button. */
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({ title, description, actions, className = '' }: PageHeaderProps) {
  return (
    <div className={`mb-6 flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div>
        <h1 className="font-display text-[length:var(--kv-page-title-size,1.25rem)] font-[var(--kv-page-title-weight,600)] leading-tight tracking-[var(--kv-page-title-tracking,0)] text-fg">{title}</h1>
        {description ? <p className="mt-1 max-w-[62ch] text-[length:var(--kv-page-description-size,0.875rem)] text-fg-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
