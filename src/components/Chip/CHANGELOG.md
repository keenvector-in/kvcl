# Chip changelog

## 1.3.1 — 2027-01-01

- Spacing and text sizes follow the shared grid (steps of 4 px, 8 px for layout).

## 1.3.0 — 2026-09-30

- A long label truncates inside the chip (`max-w-full`, truncating label) instead of widening the page on a phone.

## 1.2.0 — 2026-09-30

- The count no longer fades to 70% opacity — it failed 4.5:1 contrast on the unselected chip (axe).

## 1.1.0 — 2026-09-20

- A removable chip is now two real buttons, so the × is keyboard reachable; `removeLabel` names it.

## 1.0.0 — 2026-09-20

- Initial release: selectable filter/category pill with optional icon, count and remove.
