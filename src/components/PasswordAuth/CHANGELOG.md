# PasswordAuth changelog

## 1.5.1 — 2027-01-01

- Spacing and text sizes follow the shared grid (steps of 4 px, 8 px for layout).

## 1.5.0 — 2026-12-13

- New `FacebookButton` (`startUrl`, `next`, same props as `GoogleButton`): "Continue with Facebook" with Facebook's
  "f" mark. A full navigation to the sign-in service's Facebook start URL; remembers `next` like `GoogleButton`.
- `googleErrorText` also knows identity's `facebook_*` codes (cancelled, failed, no_email, email_has_account,
  not_allowed). `identityApi.facebookStartUrl(returnTo)`; the Facebook round trip returns to `/auth/google`, so
  `GoogleReturn` finishes it.

## 1.4.1 — 2026-12-13

- `googleErrorText('google_not_allowed')` no longer mentions platform admins, which showed on storefront
  login pages: "This account can’t sign in with Google. Log in with your email and password instead."

## 1.4.0 — 2026-12-13

- "Continue with Google", the whole browser side of identity's `/v1/auth/google/*`: `GoogleButton`
  (remembers where to land), `GoogleReturn` (the `/auth/google#code=` page: trades the code, stores
  the tokens, hands back the destination), `OrDivider`, `googleErrorText` for `?error=google_*`, and
  `safeNext`. Moved here from tenant-admin-portal so the storefront login offers Google too.
- `identityApi` gains `googleStartUrl` and `googleExchange`; `createHttpClient` exposes `baseUrl`.

## 1.3.0 — 2026-09-30

- Identity's error codes read as sentences (`invalid_credentials` → "That email and password don’t match…"); anything unmapped gets a capital letter; a network failure says so. Exported as `authErrorText`.
- `LoginDetailsPanel` leaves out the "Mobile number" line for an account made with e-mail alone, instead of printing a blank.

## 1.2.0 — 2026-09-22

- New `RegisterForm`: email sign-up (email, password, password again) for accounts that don't start
  from a phone number, so nobody depends on WhatsApp OTP to get in. Pairs with `identity.register`.

## 1.1.0 — 2026-09-20

- New `SessionsList`: the account's live sessions with "sign out" per device and "sign out
  everywhere else". `LoginDetailsPanel` shows it when passed a `sessions` prop.

## 1.0.0 — 2026-09-20

- New: `PasswordLoginForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `ChangePasswordForm` and `LoginDetailsPanel` —
  the email + password half of the login screen, shared by the two consoles and the storefront
  (prototype `#/login`, `#/forgot`, `#/reset`, `#/account`).
