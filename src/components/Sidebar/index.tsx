import type { ReactNode } from 'react';

export interface SidebarItem<K extends string = string> {
  key: K;
  label: ReactNode;
  icon?: ReactNode;
  /** Attention count (orders to ship, low-stock items). Hidden when 0. */
  count?: number;
}

export interface SidebarGroup<K extends string = string> {
  /** Small uppercase group heading. Omit for an ungrouped block. */
  label?: string;
  items: SidebarItem<K>[];
}

export interface SidebarProps<K extends string = string> {
  /** Product or store name. */
  brand: ReactNode;
  /** Line under the brand, e.g. "Admin console". */
  subtitle?: ReactNode;
  /** Content of the square brand mark, usually the first letter. */
  mark?: ReactNode;
  groups: SidebarGroup<K>[];
  activeKey: K;
  onSelect: (key: K) => void;
  /** Bottom area: signed-in user, logout. */
  footer?: ReactNode;
  /** Accessible name of the navigation. Default "Main". */
  label?: string;
  /**
   * `rail` (default): the dark ink column. `light`: a white column on the page's line colour,
   * plain group names, the current page in bold with a brand bar (the 2026-12 console redesign).
   * The brand mark tile is the same in both.
   */
  tone?: 'rail' | 'light';
  className?: string;
}

const TONES = {
  rail: {
    aside: 'w-64 border-rail-line bg-rail text-rail-fg',
    head: 'border-b border-rail-line py-4',
    brand: 'text-lg font-semibold tracking-tight text-white',
    subtitle: 'text-[9px] font-semibold uppercase tracking-[0.14em] text-rail-fg/80',
    group: 'pt-4 text-[10px] font-extrabold uppercase tracking-[0.14em] text-rail-fg/80',
    link: 'w-full border-l-[3px] px-5 py-2.5 font-semibold',
    on: 'border-brand-400 bg-gradient-to-r from-brand-500/30 to-transparent text-white',
    off: 'border-transparent text-rail-fg hover:bg-white/5 hover:text-white',
    count: 'rounded-full bg-warm-500 px-[7px] py-px text-[10px] font-extrabold text-white',
    footer: 'border-rail-line',
  },
  light: {
    aside: 'w-64 border-line bg-surface text-fg-muted',
    head: 'pb-2 pt-5',
    brand: 'text-[21px] font-bold leading-tight text-fg',
    subtitle: 'text-sm text-fg-subtle',
    group: 'pt-5 text-[13.5px] font-semibold text-fg-subtle',
    link: 'relative mx-2.5 w-[calc(100%-1.25rem)] rounded-md px-3 py-[7px] text-[15.5px] before:absolute before:inset-y-[7px] before:left-0 before:w-[3px] before:rounded-sm',
    on: 'bg-surface-2 font-bold text-fg before:bg-brand-500',
    off: 'font-medium hover:bg-surface-2 hover:text-fg',
    count: 'text-[13.5px] font-bold text-warning',
    footer: 'border-line',
  },
} as const;

const linkBase =
  'flex items-center gap-2.5 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-400';

/** Admin navigation column: brand head, grouped links, footer slot. Place it in `AppShell`. */
export function Sidebar<K extends string>({
  brand,
  subtitle,
  mark,
  groups,
  activeKey,
  onSelect,
  footer,
  label = 'Main',
  tone = 'rail',
  className = '',
}: SidebarProps<K>) {
  const t = TONES[tone];
  return (
    <aside
      className={`sticky top-0 flex h-screen shrink-0 flex-col overflow-hidden border-r ${t.aside} ${className}`}
    >
      <div className={`flex items-center gap-2.5 px-5 ${t.head}`}>
        {mark ? (
          <span
            className="grid size-8 place-items-center rounded-[9px] bg-gradient-to-br from-logo-from via-logo-via to-logo-to font-extrabold text-white"
            aria-hidden="true"
          >
            {mark}
          </span>
        ) : null}
        <div className="min-w-0">
          <b className={`block truncate ${t.brand}`}>{brand}</b>
          {subtitle ? (
            <small className={`block ${t.subtitle}`}>
              {subtitle}
            </small>
          ) : null}
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto pb-8 pt-3" aria-label={label}>
        {groups.map((g, gi) => (
          <div key={g.label ?? gi}>
            {g.label ? (
              <div className={`px-5 pb-1.5 ${t.group}`}>
                {g.label}
              </div>
            ) : null}
            {g.items.map((it) => {
              const active = it.key === activeKey;
              return (
                <button
                  key={it.key}
                  type="button"
                  className={`${linkBase} ${t.link} ${active ? t.on : t.off}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onSelect(it.key)}
                >
                  {it.icon ? (
                    <span className="flex-none opacity-85" aria-hidden="true">
                      {it.icon}
                    </span>
                  ) : null}
                  <span className="truncate">{it.label}</span>
                  {it.count ? (
                    <span className={`ml-auto ${t.count}`}>
                      {it.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      {footer ? <div className={`border-t p-4 ${t.footer}`}>{footer}</div> : null}
    </aside>
  );
}
