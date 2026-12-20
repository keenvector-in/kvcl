/** A store's theme as saved by tenant storefront settings. */
export interface StoreTheme {
  primary: string
  secondary: string
  accent: string
  corners?: 'sharp' | 'default' | 'round'
  /** Heading face (P12). Absent = the template's own headings. */
  font?: StoreFont
}

export type StoreFont = 'inter' | 'grotesk' | 'serif' | 'rounded'

/**
 * The heading faces a store can pick (tenant service accepts exactly these ids). `family` is the
 * CSS stack for `--kv-font-display`; `href` is the Google Fonts stylesheet that loads it.
 */
export const STORE_FONTS: { id: StoreFont; name: string; family: string; href: string }[] = [
  { id: 'inter', name: 'Clean', family: '"Inter", ui-sans-serif, system-ui, sans-serif', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@600..800&display=swap' },
  { id: 'grotesk', name: 'Grotesk', family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif', href: 'https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600..700&display=swap' },
  { id: 'serif', name: 'Serif', family: '"Fraunces", Georgia, serif', href: 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600..800&display=swap' },
  { id: 'rounded', name: 'Rounded', family: '"Nunito", ui-rounded, system-ui, sans-serif', href: 'https://fonts.googleapis.com/css2?family=Nunito:wght@700..900&display=swap' }
]

/** The stylesheet a theme's heading font needs, or null for the template's own. */
export const storeFontHref = (theme?: StoreTheme | null) => STORE_FONTS.find((f) => f.id === theme?.font)?.href ?? null

// Store theme maths, ported from keenplaza-claude/prototype/js/theme.js. Lives in kvcl so the
// storefront (tenant-web-portal) and the admin preview (tenant-admin-portal) derive identical tokens.

export const THEME_PRESETS: { id: string; name: string; primary: string; secondary: string; accent: string }[] = [
  { id: 'indigo', name: 'Indigo', primary: '#5B3DF5', secondary: '#0FB5A6', accent: '#FF7A2F' },
  { id: 'emerald', name: 'Emerald', primary: '#0E9F6E', secondary: '#3B82F6', accent: '#F59E0B' },
  { id: 'royal', name: 'Royal', primary: '#2563EB', secondary: '#06B6D4', accent: '#F43F5E' },
  { id: 'crimson', name: 'Crimson', primary: '#DC2626', secondary: '#7C3AED', accent: '#F59E0B' },
  { id: 'sunset', name: 'Sunset', primary: '#EA580C', secondary: '#0EA5E9', accent: '#DB2777' },
  { id: 'plum', name: 'Plum', primary: '#9333EA', secondary: '#14B8A6', accent: '#FACC15' },
  { id: 'forest', name: 'Forest', primary: '#15803D', secondary: '#CA8A04', accent: '#EA580C' },
  { id: 'midnight', name: 'Midnight', primary: '#4F46E5', secondary: '#64748B', accent: '#22D3EE' }
]

export const DEFAULT_THEME: StoreTheme = { primary: '#5B3DF5', secondary: '#0FB5A6', accent: '#FF7A2F', corners: 'default' }

const RADII = {
  sharp: { xs: '2px', sm: '3px', md: '4px', lg: '6px', xl: '8px' },
  default: { xs: '6px', sm: '8px', md: '12px', lg: '16px', xl: '22px' },
  round: { xs: '10px', sm: '14px', md: '20px', lg: '26px', xl: '32px' }
}

const isHexColor = (c: unknown): c is string => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)

export function isValidTheme(t?: StoreTheme | null): t is StoreTheme {
  return !!t && isHexColor(t.primary) && isHexColor(t.secondary) && isHexColor(t.accent) && (!t.corners || t.corners in RADII) && (!t.font || STORE_FONTS.some((f) => f.id === t.font))
}

const hex2rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const rgb2hex = (rgb: number[]) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
const mix = (a: string, b: string, t: number) => {
  const A = hex2rgb(a)
  const B = hex2rgb(b)
  return rgb2hex(A.map((v, i) => v + (B[i] - v) * t))
}
const luminance = (c: string) => {
  const [r, g, b] = hex2rgb(c).map((v) => {
    v /= 255
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const INK = '#141428'
const WHITE = '#ffffff'
/** WCAG contrast ratio between two colours. */
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
/** White or ink, whichever reads better on c. */
const onColor = (c: string) => (contrast(c, WHITE) >= contrast(c, INK) ? WHITE : INK)
/** Push c away from the text colour until the text on it passes 4.5:1 (normal-size button text). */
function readableUnder(text: string, c: string) {
  const toward = text === WHITE ? '#000000' : WHITE
  for (let i = 0; i < 12 && contrast(text, c) < 4.5; i++) c = mix(c, toward, 0.1)
  return c
}

function ramp(base: string): Record<number, string> {
  return {
    50: mix(base, '#ffffff', 0.94),
    100: mix(base, '#ffffff', 0.88),
    200: mix(base, '#ffffff', 0.74),
    300: mix(base, '#ffffff', 0.55),
    400: mix(base, '#ffffff', 0.3),
    600: mix(base, '#000000', 0.14),
    700: mix(base, '#000000', 0.3),
    800: mix(base, '#000000', 0.46),
    900: mix(base, '#000000', 0.62)
  }
}

/**
 * The store's colours as kvcl theme variables (`--kv-*`), to put on the element
 * that scopes the store — every kvcl component reads the same tokens, so one
 * style object re-skins the whole storefront. Null when the theme is invalid.
 *
 * The brand ramp is derived here rather than by `color-mix` so a store's
 * lighter and darker steps stay the ones the prototype's theme.js produced.
 */
export function themeVariables(theme?: StoreTheme | null): Record<string, string> | null {
  if (!isValidTheme(theme)) return null
  const p = ramp(theme.primary)
  const [r, g, b] = hex2rgb(theme.primary)
  // Primary buttons put one text colour over the whole primary → accent gradient, so the text is
  // chosen from the primary and the gradient's later stops are shifted until that text still reads
  // (a yellow accent under white text was 1.5:1).
  const onBrand = onColor(theme.primary)
  const vars: Record<string, string> = {
    '--kv-brand': theme.primary,
    '--kv-accent': theme.secondary,
    '--kv-warm': theme.accent,
    '--kv-gradient-from': readableUnder(onBrand, theme.primary),
    '--kv-gradient-via': readableUnder(onBrand, mix(theme.primary, theme.accent, 0.5)),
    '--kv-gradient-to': readableUnder(onBrand, theme.accent),
    '--kv-on-brand': onBrand,
    '--kv-on-accent': onColor(theme.secondary),
    '--kv-on-warm': onColor(theme.accent),
    '--kv-brand-shadow': `0 8px 22px rgba(${r},${g},${b},0.28)`
  }
  Object.entries(p).forEach(([k, v]) => (vars[`--kv-brand-${k}`] = v))
  Object.entries(RADII[theme.corners ?? 'default']).forEach(([k, v]) => (vars[`--kv-radius-${k}`] = v))
  const font = STORE_FONTS.find((f) => f.id === theme.font)
  if (font) {
    // kvcl resolves --font-display once at the root, so the scope re-points it as well.
    vars['--kv-font-display'] = font.family
    vars['--font-display'] = font.family
  }
  return vars
}
