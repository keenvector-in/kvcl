import { useRef, useState, type ElementType, type ReactNode } from 'react';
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
  /**
   * All photos, `image` first. With two or more, a touch screen can swipe through them on the card.
   * Leave out inside a rail that scrolls sideways itself. Nothing changes for a mouse.
   */
  images?: string[];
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
  images = [],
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
  const card = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  const name = <span className={`line-clamp-2 min-h-[2.6em] text-fg ${L.name}`}>{title}</span>;
  const Tag = as as ElementType | undefined;
  return (
    <article
      ref={card}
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
        {images.length > 1 ? (
          // Above the title's stretched link, or a swipe would never reach it; so a tap is handed to that link.
          <div className="absolute inset-0 z-[1] hidden [@media(hover:none)]:block" aria-hidden="true">
            <div
              data-photos
              tabIndex={-1}
              onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
              onClick={() => card.current?.querySelector<HTMLElement>('[data-open]')?.click()}
              className="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {images.map((src) => (
                <img key={src} src={src} alt="" loading="lazy" className="size-full flex-none snap-center snap-always object-cover" />
              ))}
            </div>
            <div className={`pointer-events-none absolute inset-x-0 flex justify-center ${action && !overlay ? 'bottom-[62px]' : 'bottom-2.5'}`}>
              <span className="flex gap-1 rounded-full bg-surface/85 px-2 py-1.5">
                {images.map((src, i) => (
                  <span key={src} data-dot={i === at ? 'on' : ''} className={`size-1.5 rounded-full ${i === at ? 'bg-fg' : 'bg-fg/25'}`} />
                ))}
              </span>
            </div>
          </div>
        ) : null}
        {badge ? <div className="absolute left-2.5 top-2.5 z-[2]">{badge}</div> : null}
        {ribbon ? <div className="absolute pointer-events-none inset-x-0 bottom-0 z-[2]">{ribbon}</div> : null}
        {overlay ? (
          <div className={`pointer-events-none absolute inset-0 z-[2] grid place-items-center bg-page/70 text-sm ${L.overlay} text-fg backdrop-blur-[1px]`}>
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
          <Tag {...linkProps} data-open className={`${STRETCH} hover:underline`}>
            {name}
          </Tag>
        ) : href ? (
          <a href={href} onClick={onClick} data-open className={`${STRETCH} hover:underline`}>
            {name}
          </a>
        ) : onClick ? (
          <button type="button" onClick={onClick} data-open className={`${STRETCH} text-left hover:underline`}>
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
