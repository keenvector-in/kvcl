import type { HTMLAttributes, ReactNode } from 'react';

export interface PaneProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title: ReactNode;
  /** Right side of the header: buttons, filters. */
  actions?: ReactNode;
  /** No body padding, for tables and lists that run edge to edge. */
  flush?: boolean;
}

/** Titled content section with an action header. */
export function Pane({ title, actions, flush, className = '', children, ...rest }: PaneProps) {
  return (
    <section
      className={`flex min-w-0 flex-col rounded-xl border border-line bg-surface text-fg ${className}`}
      {...rest}
    >
      {/* wraps rather than squeezing: on a phone the actions drop below a title they would cut to "Razor…" */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line px-6 py-4">
        <h2 className="min-w-[8rem] flex-1 truncate text-xl leading-7 font-semibold">{title}</h2>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className={flush ? 'min-w-0 flex-1' : 'min-w-0 flex-1 p-6'}>{children}</div>
    </section>
  );
}
