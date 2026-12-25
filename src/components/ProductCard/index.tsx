import type { ElementType, ReactNode } from 'react';
import { placeholderImage } from '../../tokens/brand';

export interface ProductCardProps {
  /** Product id; seeds the placeholder art when there is no image. */
  id: string;
  title: string;
  /** Image URL. Default: deterministic placeholder art. */
  image?: string;
  /**
   * What the photo shows, for screen readers and for a failed load. Empty is right for the generated
   * placeholder — it carries no information the title doesn't already give — and wrong for a real
   * photo, so pass the merchant's alt text (or the product title) whenever `image` is a real one.
   */
  imageAlt?: string;
  /** Renditions for `srcset`, so a phone doesn't download the full-size copy. */
  imageSrcSet?: string;
  /** Emoji for the placeholder art. */
  emoji?: string;
  /** Small line above the title, usually the brand. */
  eyebrow?: ReactNode;
  /** Overlay in the image corner, e.g. a discount badge. */
  badge?: ReactNode;
  /** Strip along the bottom of the image, e.g. a live offer. */
  ribbon?: ReactNode;
  /** Covers the image when the product cannot be bought ("Out of stock"). */
  overlay?: ReactNode;
  /** Under the title: price, stock, actions. */
  footer?: ReactNode;
  /**
   * Quick action (usually "Add"). On a pointer device it slides up over the image on hover or
   * keyboard focus; on touch it is always visible, where there is no hover to discover it with.
   */
  action?: ReactNode;
  /** Makes the whole card a link. Use `onClick` instead for client-side routing without a real href. */
  href?: string;
  onClick?: () => void;
  /** Render the title link as a router `Link` (pass the component, then its props via `linkProps`). */
  as?: ElementType;
  linkProps?: Record<string, unknown>;
  className?: string;
  /**
   * `boxed` (default): bordered card with a square photo. `open`: no box, a tall 4:5 photo with the
   * text set under it on the page, sentence-case brand line (storefront redesign).
   */
  look?: 'boxed' | 'open';
}

const LOOKS = {
  boxed: {
    card: 'overflow-hidden rounded-2xl border border-line bg-surface shadow-soft transition duration-200 hover:-translate-y-1 hover:border-brand-400/60 hover:shadow-card motion-reduce:hover:translate-y-0',
    media: 'aspect-square bg-sunken',
    body: 'gap-2 px-4 pb-4 pt-3',
    eyebrow: 'text-xs font-semibold uppercase tracking-wider text-fg-subtle',
    name: 'font-semibold',
    overlay: 'font-bold uppercase tracking-wide',
  },
  open: {
    card: '',
    media: 'aspect-[4/5] rounded-[var(--kv-card-radius,0.75rem)] bg-sunken',
    body: 'gap-1 pt-3',
    eyebrow: 'text-[13px] text-fg-subtle',
    name: 'font-medium text-[15.5px]',
    overlay: 'font-semibold',
  },
};

// The title's link covers the whole card, so the photo and price open the product too while screen
// readers still hear one link. `action` sits above it (z-10) and keeps its own clicks.
const STRETCH = "after:absolute after:inset-0 after:content-['']";

/** Product tile for grids and rails. The title is the accessible name of the link/button. */
export function ProductCard({
  id,
  title,
  image,
  imageAlt,
  imageSrcSet,
  emoji,
  eyebrow,
  badge,
  ribbon,
  overlay,
  footer,
  action,
  href,
  onClick,
  as,
  linkProps,
  className = '',
  look = 'boxed',
}: ProductCardProps) {
  const L = LOOKS[look];
  const name = <span className={`line-clamp-2 min-h-[2.6em] text-fg ${L.name}`}>{title}</span>;
  const Tag = as as ElementType | undefined;
  return (
    <article
      className={`group/card relative isolate flex flex-col text-fg ${L.card} ${className}`}
    >
      <div className={`relative overflow-hidden ${L.media}`}>
        <img
          src={image ?? placeholderImage(id, emoji)}
          srcSet={imageSrcSet}
          sizes={imageSrcSet ? '(max-width: 640px) 45vw, 300px' : undefined}
          alt={imageAlt ?? ''}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover/card:scale-105 motion-reduce:transition-none motion-reduce:group-hover/card:scale-100"
        />
        {badge ? <div className="absolute left-2.5 top-2.5">{badge}</div> : null}
        {ribbon ? <div className="absolute inset-x-0 bottom-0">{ribbon}</div> : null}
        {overlay ? (
          <div className={`absolute inset-0 grid place-items-center bg-page/70 text-sm ${L.overlay} text-fg backdrop-blur-[1px]`}>
            {overlay}
          </div>
        ) : null}
        {action && !overlay ? (
          <div className="absolute inset-x-2.5 bottom-2.5 z-10 translate-y-2 opacity-0 transition duration-200 group-hover/card:translate-y-0 group-hover/card:opacity-100 group-focus-within/card:translate-y-0 group-focus-within/card:opacity-100 group-focus-within/card:duration-0 motion-reduce:transition-none [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100">
            {action}
          </div>
        ) : null}
      </div>
      <div className={`flex flex-1 flex-col ${L.body}`}>
        {eyebrow ? (
          <span className={L.eyebrow}>{eyebrow}</span>
        ) : null}
        {Tag ? (
          <Tag {...linkProps} className={`${STRETCH} hover:underline`}>
            {name}
          </Tag>
        ) : href ? (
          <a href={href} onClick={onClick} className={`${STRETCH} hover:underline`}>
            {name}
          </a>
        ) : onClick ? (
          <button type="button" onClick={onClick} className={`${STRETCH} text-left hover:underline`}>
            {name}
          </button>
        ) : (
          name
        )}
        {footer ? <div className="mt-auto">{footer}</div> : null}
      </div>
    </article>
  );
}
