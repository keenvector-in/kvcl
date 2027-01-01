# AuthLayout changelog

## 1.3.2 — 2027-01-01

- Spacing and text sizes follow the shared grid (steps of 4 px, 8 px for layout).

## 1.3.1 — 2026-12-20

- With `as="div"` (inside an app that has its own header) the brand panel is hidden below `lg`, so a
  storefront's login doesn't show the store name twice on a phone.

## 1.3.0 — 2026-12-20

- Restyle: the brand panel is a flat deep brand colour (no gradient, no glow), the console name is in
  sentence case beside the brand, and benefits are a ruled list with warm icons instead of icon tiles.
- `mark` is drawn as given, with no extra tile behind it.
- Phones: the panel is a one-line header (mark, brand, console name); the headline and benefits show
  from the `lg` breakpoint, so the form is on the first screen.
- Form column on the surface colour; larger title.

## 1.2.0 — 2026-09-30

- The page no longer scrolls sideways on a phone: the grid columns have a zero minimum, so one long label can't widen them.
- New `as` prop (`main` by default): pass `div` when the app already renders its own `<main>`, instead of nesting two.

## 1.1.0 — 2026-09-20

- Brand panel fades to the warm brand colour, as the prototype does (it faded to teal).

## 1.0.0 — 2026-09-20

- Ported from the KeenPlaza library (`plaza/packages`), re-styled with Tailwind utilities on kvcl's semantic tokens. Props unchanged.
