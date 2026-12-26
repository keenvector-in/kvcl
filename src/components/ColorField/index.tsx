import { useId, useState } from 'react';
import { isHexColor } from '../ThemeProvider/index';
import { Icon } from '../Icon/index';

/** Ready colours, one tap each. White text reads on most of them. */
const READY: [name: string, hex: string][] = [
  ['Red', '#DC2626'], ['Maroon', '#7F1D1D'], ['Orange', '#EA580C'], ['Amber', '#D97706'], ['Yellow', '#FACC15'], ['Cream', '#FEF3C7'],
  ['Lime', '#65A30D'], ['Green', '#15803D'], ['Dark green', '#14532D'], ['Teal', '#0F766E'], ['Cyan', '#0891B2'], ['Sky', '#38BDF8'],
  ['Blue', '#2563EB'], ['Navy', '#1E3A8A'], ['Indigo', '#4F46E5'], ['Purple', '#9333EA'], ['Magenta', '#C026D3'], ['Pink', '#EC4899'],
  ['Rose', '#E11D48'], ['Brown', '#78350F'], ['Beige', '#D6C3A5'], ['Grey', '#6B7280'], ['Black', '#111111'], ['White', '#FFFFFF'],
];

export interface ColorFieldProps {
  /** Id of the code box, for a form that jumps to it. */
  id?: string;
  label: string;
  /** One short line under the label. */
  hint?: string;
  /** `#RRGGBB`, or whatever is being typed; the form decides if it is valid. Empty = no colour. */
  value: string;
  /** A picked colour comes as `#RRGGBB` in capitals, typed text as it is. */
  onChange: (value: string) => void;
  /** The code box lost focus, or Enter was pressed in it. */
  onCommit?: () => void;
  error?: string;
  disabled?: boolean;
  /** Square and name only, for a list of many colours. */
  compact?: boolean;
  /** Shows "Clear" while there is a colour. */
  onClear?: () => void;
  className?: string;
}

/** A colour: a square that opens ready colours and the browser's own picker, and a box for the code. */
export function ColorField({ id: codeId, label, hint, value, onChange, onCommit, error, disabled, compact, onClear, className = '' }: ColorFieldProps) {
  const id = useId();
  const boxId = codeId ?? `${id}-code`;
  const [open, setOpen] = useState(false);
  const current = value.trim().toUpperCase();
  const color = isHexColor(current) ? current : undefined;
  const shown = open && !disabled;
  const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400';
  return (
    <div className={className}>
      <div className={`flex items-center ${compact ? 'gap-2' : 'gap-3'}`}>
        <button
          type="button"
          aria-label={`Pick a colour for ${label}`}
          aria-expanded={shown}
          aria-controls={shown ? `${id}-panel` : undefined}
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          className={`relative flex-none cursor-pointer rounded-lg border border-line-strong disabled:cursor-not-allowed disabled:opacity-60 ${compact ? 'size-9' : 'size-11'} ${color ? '' : 'border-dashed bg-surface'} ${ring}`}
          style={color ? { background: color } : undefined}
        >
          <span aria-hidden className="absolute -right-1.5 -bottom-1.5 grid size-5 place-items-center rounded-full border border-line-strong bg-surface text-fg">
            <Icon name="palette" size={12} />
          </span>
        </button>
        <label htmlFor={compact ? undefined : boxId} className={`min-w-0 flex-1 leading-tight ${compact ? 'ml-1 truncate text-sm text-fg' : ''}`}>
          {compact ? label : <b className="text-[0.92rem] font-semibold text-fg">{label}</b>}
        </label>
        {onClear && value ? (
          <button type="button" disabled={disabled} onClick={onClear} aria-label={`Clear colour for ${label}`} className={`cursor-pointer rounded text-xs text-fg-subtle underline ${ring}`}>
            Clear
          </button>
        ) : null}
        {compact ? null : (
          <input
            id={boxId}
            className={`h-[38px] w-[92px] flex-none rounded-lg border bg-surface px-2 text-center font-mono text-[0.82rem] font-semibold uppercase text-fg disabled:opacity-60 ${error ? 'border-danger' : 'border-line-strong'} ${ring}`}
            value={value}
            maxLength={7}
            disabled={disabled}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={[hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onCommit}
            onKeyDown={(e) => e.key === 'Enter' && onCommit?.()}
          />
        )}
      </div>
      {hint ? <p id={`${id}-hint`} className="m-0 mt-1.5 text-[0.82rem] text-fg-subtle">{hint}</p> : null}
      {error ? <p id={`${id}-error`} role="alert" className="m-0 mt-1 text-right text-xs text-danger">{error}</p> : null}
      {shown ? (
        <div id={`${id}-panel`} role="group" aria-label={`Colours for ${label}`} className="mt-3 rounded-lg border border-line bg-surface-2 p-3">
          <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(32px,1fr))]">
            {READY.map(([name, hex]) => (
              <button
                key={hex}
                type="button"
                title={name}
                aria-label={name}
                aria-pressed={color === hex}
                onClick={() => onChange(hex)}
                className={`h-8 cursor-pointer rounded-md border border-line-strong ${color === hex ? 'ring-2 ring-brand-500 ring-offset-2' : ''} ${ring}`}
                style={{ background: hex }}
              />
            ))}
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm font-semibold text-fg">
            <input
              type="color"
              value={(color ?? '#CCCCCC').toLowerCase()}
              onChange={(e) => onChange(e.target.value.toUpperCase())}
              className={`h-9 w-14 cursor-pointer rounded-md border border-line-strong bg-surface p-1 ${ring}`}
            />
            Any colour
          </label>
        </div>
      ) : null}
    </div>
  );
}
