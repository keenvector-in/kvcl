# Card changelog

## 1.3.1 — 2027-01-01

- 24 px padding, 16 px title; always solid (no background blur).

## 1.3.0 — 2026-12-19

- Corner radius and shadow read `--kv-card-radius` and `--kv-card-shadow` (defaults unchanged).

## 1.2.0 — 2026-09-20

- Merged with KeenPlaza's card: optional `title` + `actions` header row and `padded` (default true). A card without a title renders exactly as before.

## 1.1.0 — 2026-09-15

- Styled with semantic tokens (`fg`, `surface`, `line`) so it renders on light pages (`data-kv-mode="light"`) and follows a tenant `ThemeProvider`.

## 1.0.0

- Initial release.
