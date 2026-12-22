import type { ReactNode } from 'react';
import { Icon, type IconName } from '../Icon/index';

export interface AuthBenefit {
  icon: IconName;
  text: ReactNode;
}

export interface AuthLayoutProps {
  /** The form column's element: `main` for a standalone login page, `div` inside an app that already has its own `<main>` (and header: the brand panel then shows only from `lg`). */
  as?: 'main' | 'div';
  /** Product or store name shown in the brand panel and above the form. */
  brand: ReactNode;
  /** Square mark content, usually the first letter. */
  mark?: ReactNode;
  /** Line under the brand: "Admin console", "Platform console", the store's tagline. */
  subtitle?: ReactNode;
  /** Headline in the brand panel. */
  headline: ReactNode;
  /** Three short reasons, each with an icon. */
  benefits?: AuthBenefit[];
  /** Form column title. Default "Log in". */
  title?: ReactNode;
  children: ReactNode;
  /** Under the form: legal line, help link. */
  footer?: ReactNode;
  className?: string;
}

/**
 * Split login page: a flat brand panel on the left, the form on the right. On phones the panel shrinks
 * to a header with the mark and console name, so the form is on the first screen.
 */
export function AuthLayout({
  brand,
  mark,
  subtitle,
  headline,
  benefits = [],
  title = 'Log in',
  children,
  footer,
  className = '',
  as: Column = 'main',
}: AuthLayoutProps) {
  return (
    <div
      className={`grid min-h-screen grid-cols-[minmax(0,1fr)] content-start bg-surface text-fg lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:content-stretch ${className}`}
    >
      {/* Inside an app (as="div") the page already has a header with the brand: the panel waits for lg. */}
      <aside className={`flex flex-col gap-10 bg-brand-950 px-5 py-4 text-white lg:px-14 lg:py-14 ${Column === 'div' ? 'max-lg:hidden' : ''}`}>
        <div className="flex items-center gap-3">
          {mark ? (
            <span className="flex-none" aria-hidden="true">
              {mark}
            </span>
          ) : null}
          <div className="flex min-w-0 items-baseline gap-x-3 gap-y-0.5 max-lg:flex-wrap">
            <b className="text-lg leading-tight">{brand}</b>
            {subtitle ? <small className="text-sm text-white/65">{subtitle}</small> : null}
          </div>
        </div>
        <div className="hidden max-w-[30rem] lg:mt-auto lg:block">
          <h2 className="text-pretty text-5xl font-extrabold leading-[1.02] tracking-tight">{headline}</h2>
          {benefits.length ? (
            <ul className="mt-10 grid list-none gap-0 p-0">
              {benefits.map((b, i) => (
                <li key={i} className="flex items-start gap-3 border-t border-white/15 py-3.5 text-[15px] text-white/85">
                  <span className="mt-0.5 flex-none text-warm-500">
                    <Icon name={b.icon} size={18} />
                  </span>
                  <span>{b.text}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </aside>
      {/* minmax(0,…) so one long label or code can never widen the page past a phone screen */}
      <Column className="grid grid-cols-[minmax(0,1fr)] px-5 py-8 lg:place-items-center lg:py-12">
        <div className="flex w-full min-w-0 max-w-100 flex-col gap-4 justify-self-center">
          <h1 className="mb-1 text-3xl font-extrabold tracking-tight">{title}</h1>
          {children}
          {footer ? <div className="mt-2 text-sm text-fg-muted">{footer}</div> : null}
        </div>
      </Column>
    </div>
  );
}
