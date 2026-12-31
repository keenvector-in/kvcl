import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../Button/index';
import { InlineStatus } from '../InlineStatus/index';
import { TextField } from '../TextField/index';
import { setTokens } from '../../api/httpClient';
import type { ForgotPasswordResponse, Session, TokenPair } from '../../api/identity';

/**
 * The email + password half of the login screen, shared by every KeenPlaza frontend
 * (the consoles and each storefront). Phone OTP stays the default method; these forms
 * sit behind the second tab and on the /reset page the emailed link opens.
 *
 * Each form owns only its own fields and request state — the caller passes the matching
 * `identityApi` function and decides what happens after success.
 */

/** Identity's rule, mirrored here so the field can say so before the request goes out. */
export const MIN_PASSWORD_LENGTH = 8;

// What identity's error codes mean to the person at the form. Anything unmapped keeps the server's
// wording, with a capital letter — never a raw lowercase sentence.
const ERROR_COPY: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Check both, or reset your password.',
  weak_password: `Choose a longer password — at least ${MIN_PASSWORD_LENGTH} characters.`,
  email_taken: 'That email is already used by another account.',
  invalid_reset_token: 'This reset link has expired or was already used. Ask for a new one.',
  user_inactive: 'This account is switched off. Contact support.',
  too_many_requests: 'Too many tries. Wait a minute and try again.',
};

export function errorText(err: unknown, fallback = 'Something went wrong, try again.'): string {
  if (!(err instanceof Error)) return fallback;
  const code = (err as Error & { code?: string }).code;
  if (code && ERROR_COPY[code]) return ERROR_COPY[code];
  if (err.message === 'Failed to fetch') return 'Can’t reach the server. Check your connection and try again.';
  return err.message ? err.message.charAt(0).toUpperCase() + err.message.slice(1) : fallback;
}

function useSubmit<T>(run: () => Promise<T>, onDone: (result: T) => void) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    run().then(
      (result) => {
        setPending(false);
        onDone(result);
      },
      (err: unknown) => {
        setPending(false);
        setError(errorText(err));
      },
    );
  };
  return { pending, error, submit };
}

export interface PasswordLoginFormProps {
  /** `identity.login` */
  login: (email: string, password: string) => Promise<TokenPair>;
  /** Called after the tokens are stored. */
  onLoggedIn: () => void;
  onForgotPassword: () => void;
  /** Extra content under the button (e.g. a link to sign up). */
  footer?: ReactNode;
  submitLabel?: string;
}

export function PasswordLoginForm({
  login,
  onLoggedIn,
  onForgotPassword,
  footer,
  submitLabel = 'Log in',
}: PasswordLoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { pending, error, submit } = useSubmit(
    () => login(email.trim(), password),
    (tokens: TokenPair) => {
      setTokens(tokens.access_token, tokens.refresh_token);
      onLoggedIn();
    },
  );

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.in"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <Button type="submit" block loading={pending} disabled={!email.trim() || !password}>
        {submitLabel}
      </Button>
      {error ? <InlineStatus kind="error">{error}</InlineStatus> : null}
      <button
        type="button"
        onClick={onForgotPassword}
        className="self-center text-[13px] font-semibold text-brand-600 underline-offset-2 hover:underline"
      >
        Forgot password?
      </button>
      {footer}
    </form>
  );
}

export interface RegisterFormProps {
  /** `identity.register` */
  register: (email: string, password: string) => Promise<TokenPair>;
  /** Called after the tokens are stored: the new account is logged in. */
  onRegistered: () => void;
  /** Extra content under the button (e.g. "Already have an account? Log in"). */
  footer?: ReactNode;
  submitLabel?: string;
}

/** Email sign-up: email, password, the password again. Success logs the new account in. */
export function RegisterForm({ register, onRegistered, footer, submitLabel = 'Create account' }: RegisterFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const { pending, error, submit } = useSubmit(
    () => register(email.trim(), password),
    (tokens: TokenPair) => {
      setTokens(tokens.access_token, tokens.refresh_token);
      onRegistered();
    },
  );
  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const mismatch = again.length > 0 && again !== password;

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.in"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        error={tooShort ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <TextField
        label="Password again"
        type="password"
        autoComplete="new-password"
        value={again}
        onChange={(e) => setAgain(e.target.value)}
        error={mismatch ? "The two passwords don't match." : undefined}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <Button
        type="submit"
        block
        loading={pending}
        disabled={!email.trim() || password.length < MIN_PASSWORD_LENGTH || again !== password}
      >
        {submitLabel}
      </Button>
      {error ? <InlineStatus kind="error">{error}</InlineStatus> : null}
      {footer}
    </form>
  );
}

export interface ForgotPasswordFormProps {
  /** `identity.forgotPassword` */
  forgotPassword: (email: string) => Promise<ForgotPasswordResponse>;
  onBack: () => void;
  /** Prefill when the user already typed an address on the login tab. */
  defaultEmail?: string;
}

export function ForgotPasswordForm({ forgotPassword, onBack, defaultEmail = '' }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [sent, setSent] = useState<ForgotPasswordResponse | null>(null);
  const { pending, error, submit } = useSubmit(() => forgotPassword(email.trim()), setSent);

  if (sent) {
    return (
      <div className="flex flex-col gap-4">
        <InlineStatus kind="success">{sent.message}</InlineStatus>
        {sent.dev_reset_link ? (
          // Dev only: identity has no SMTP host configured, so it hands the link back instead.
          <p className="break-all rounded-lg border border-line bg-sunken p-3 text-xs">
            Dev mode — open{' '}
            <a className="font-semibold text-brand-600 underline" href={sent.dev_reset_link}>
              {sent.dev_reset_link}
            </a>
          </p>
        ) : null}
        <Button type="button" variant="ghost" block onClick={onBack}>
          Back to login
        </Button>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <p className="text-[13px] text-fg-muted">
        We'll email you a link to set a new password. It works once and expires shortly.
      </p>
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.in"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <Button type="submit" block loading={pending} disabled={!email.trim()}>
        Send reset link
      </Button>
      {error ? <InlineStatus kind="error">{error}</InlineStatus> : null}
      <Button type="button" variant="ghost" block onClick={onBack}>
        Back to login
      </Button>
    </form>
  );
}

export interface ResetPasswordFormProps {
  /** `identity.resetPassword` */
  resetPassword: (token: string, password: string) => Promise<unknown>;
  /** The `token` query parameter from the emailed link. */
  token: string;
  /** Called once the password is set — the old sessions are gone, so send them to login. */
  onDone: () => void;
}

export function ResetPasswordForm({ resetPassword, token, onDone }: ResetPasswordFormProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const mismatch = confirm !== '' && confirm !== password;
  const { pending, error, submit } = useSubmit(() => resetPassword(token, password), onDone);

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <p className="text-[13px] text-fg-muted">Choose something you haven't used before.</p>
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <TextField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={mismatch ? 'Both passwords must match.' : undefined}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <Button
        type="submit"
        block
        loading={pending}
        disabled={password.length < MIN_PASSWORD_LENGTH || mismatch || confirm === ''}
      >
        Set new password
      </Button>
      {error ? <InlineStatus kind="error">{error}</InlineStatus> : null}
    </form>
  );
}

export interface SessionsListProps {
  /** `identity.sessions` */
  sessions: () => Promise<Session[]>;
  /** `identity.revokeSession` */
  revokeSession: (id: string) => Promise<unknown>;
  /** `identity.revokeOtherSessions` */
  revokeOtherSessions: () => Promise<unknown>;
}

const whenLabel = (iso: string) => {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
};

/**
 * "Where you're signed in": the account's live sessions, with a way to end one or all the
 * others. Ending a session takes effect at once — the gateway stops accepting its access token.
 */
export function SessionsList({ sessions, revokeSession, revokeOtherSessions }: SessionsListProps) {
  const [rows, setRows] = useState<Session[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => {
    sessions().then(
      (list) => {
        setRows(list);
        setError(null);
      },
      (err: unknown) => setError(err instanceof Error ? err.message : 'Could not load your sessions.'),
    );
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    action().then(
      () => {
        setBusy(null);
        load();
      },
      (err: unknown) => {
        setBusy(null);
        setError(err instanceof Error ? err.message : 'Could not end that session.');
      },
    );
  };

  if (error && rows === null) return <InlineStatus kind="error">{error}</InlineStatus>;
  if (rows === null) return <InlineStatus kind="loading">Loading your sessions…</InlineStatus>;

  const others = rows.filter((s) => !s.current);

  return (
    <div className="flex flex-col gap-3">
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rows.map((s) => (
          <li
            key={s.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2"
          >
            <span className="min-w-0">
              <b className="block truncate text-[13px]">
                {s.device_info || 'Unknown device'}
                {s.current ? <span className="ml-2 text-xs font-semibold text-success">this device</span> : null}
              </b>
              <small className="text-xs text-fg-subtle">Last used {whenLabel(s.last_used_at)}</small>
            </span>
            {s.current ? null : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={busy === s.id}
                onClick={() => run(s.id, () => revokeSession(s.id))}
              >
                Sign out
              </Button>
            )}
          </li>
        ))}
      </ul>
      {others.length > 0 ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          loading={busy === 'others'}
          onClick={() => run('others', revokeOtherSessions)}
        >
          Sign out everywhere else
        </Button>
      ) : null}
      {error ? <InlineStatus kind="error">{error}</InlineStatus> : null}
    </div>
  );
}

export interface LoginDetailsPanelProps {
  /** What `identity.me` returned. */
  me: { phone: string; email?: string; has_password?: boolean };
  /** `identity.setEmail` */
  setEmail: (email: string) => Promise<unknown>;
  /** `identity.changePassword` */
  changePassword: (currentPassword: string, newPassword: string) => Promise<unknown>;
  /** Called after the email or the password changed, to refetch `me`. */
  onUpdated?: () => void;
  /** Pass `identity.sessions/revokeSession/revokeOtherSessions` to add "where you're signed in". */
  sessions?: SessionsListProps;
}

/**
 * The account screen's login section: the email on file plus the password.
 * An account is created from a phone number alone, so without an email here its owner can
 * never receive a reset link — which is how a first password gets set.
 */
export function LoginDetailsPanel({ me, setEmail, changePassword, onUpdated, sessions }: LoginDetailsPanelProps) {
  const [email, setEmailValue] = useState('');
  const [saved, setSaved] = useState(false);
  const { pending, error, submit } = useSubmit(
    () => setEmail(email.trim()),
    () => {
      setEmailValue('');
      setSaved(true);
      onUpdated?.();
    },
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        {/* an account made with email alone has no phone: say nothing rather than a blank */}
        {me.phone ? (
          <p className="mb-1 text-[13px] text-fg-muted">
            Mobile number <b className="text-fg">{me.phone}</b>
          </p>
        ) : null}
        <p className="text-[13px] text-fg-muted">
          Email {me.email ? <b className="text-fg">{me.email}</b> : <span className="text-fg-subtle">not set yet</span>}
        </p>
        <form className="mt-3 flex flex-col gap-3" onSubmit={submit} noValidate>
          <TextField
            label={me.email ? 'Change email' : 'Add an email'}
            type="email"
            autoComplete="email"
            placeholder="you@example.in"
            value={email}
            onChange={(e) => setEmailValue(e.target.value)}
            hint="Used to log in with a password and to send a reset link."
            required
            disabled={pending}
            style={{ marginBottom: 0 }}
          />
          <Button type="submit" loading={pending} disabled={!email.trim()}>
            Save email
          </Button>
          {error ? <InlineStatus kind="error">{error}</InlineStatus> : null}
          {saved && !error ? <InlineStatus kind="success">Email saved.</InlineStatus> : null}
        </form>
      </div>

      <div className="border-t border-line pt-4">
        <h3 className="mb-3 text-sm font-bold">{me.has_password ? 'Change password' : 'Set a password'}</h3>
        <ChangePasswordForm changePassword={changePassword} hasPassword={me.has_password} onDone={onUpdated} />
      </div>

      {sessions ? (
        <div className="border-t border-line pt-4">
          <h3 className="mb-3 text-sm font-bold">Where you're signed in</h3>
          <SessionsList {...sessions} />
        </div>
      ) : null}
    </div>
  );
}

export interface ChangePasswordFormProps {
  /** `identity.changePassword` */
  changePassword: (currentPassword: string, newPassword: string) => Promise<unknown>;
  /** False for an account that has never had a password (it logs in with OTP). */
  hasPassword?: boolean;
  onDone?: () => void;
}

/** The logged-in change, for an account screen. */
export function ChangePasswordForm({ changePassword, hasPassword = true, onDone }: ChangePasswordFormProps) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [done, setDone] = useState(false);
  const { pending, error, submit } = useSubmit(
    () => changePassword(current, next),
    () => {
      setCurrent('');
      setNext('');
      setDone(true);
      onDone?.();
    },
  );

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      {hasPassword ? (
        <TextField
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          required
          disabled={pending}
          style={{ marginBottom: 0 }}
        />
      ) : null}
      <TextField
        label={hasPassword ? 'New password' : 'Password'}
        type="password"
        autoComplete="new-password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        required
        disabled={pending}
        style={{ marginBottom: 0 }}
      />
      <Button type="submit" loading={pending} disabled={next.length < MIN_PASSWORD_LENGTH || (hasPassword && !current)}>
        {hasPassword ? 'Change password' : 'Set password'}
      </Button>
      {error ? <InlineStatus kind="error">{error}</InlineStatus> : null}
      {done && !error ? <InlineStatus kind="success">Password updated.</InlineStatus> : null}
    </form>
  );
}

// ── "Continue with Google" ──────────────────────────────────────────────────────────────────
// The whole browser side of identity's Google sign-in, for every KeenPlaza portal:
//   GoogleButton → identity /v1/auth/google/start → Google → identity callback →
//   <portal>/auth/google#code=…  → GoogleReturn (identityApi.googleExchange) → signed in.
// A failure comes back as <portal>/login?error=google_*, which googleErrorText turns into a sentence.
// The portal only routes /auth/google to GoogleReturn and decides whether to show the button.

const GOOGLE_ERRORS: Record<string, string> = {
  google_cancelled: 'Google sign-in was cancelled.',
  google_failed: 'Google sign-in didn’t finish. Try again.',
  google_email_unverified: 'Google hasn’t verified this account’s email address. Verify it with Google, or log in another way.',
  google_email_unclaimed: 'An account already uses this email but never confirmed it. Use “Forgot password” to confirm it, then try Google again.',
  // identity refuses Google for platform admins; a shopper's page must not talk about that.
  google_not_allowed: 'This account can’t sign in with Google. Log in with your email and password instead.',
  facebook_cancelled: 'Facebook sign-in was cancelled.',
  facebook_failed: 'Facebook sign-in didn’t finish. Try again.',
  facebook_no_email: 'Facebook didn’t share your email address. Allow email when Facebook asks, or log in another way.',
  facebook_email_has_account: 'This email already has an account. Log in with your password or Google.',
  facebook_not_allowed: 'This account can’t sign in with Facebook. Log in with your email and password instead.',
};

/** The sentence for a `?error=google_*` or `facebook_*` code on the login page, or undefined. */
export const googleErrorText = (code: string | null | undefined) => (code ? GOOGLE_ERRORS[code] : undefined);

/** Only a same-site path may be a post-login destination (no open redirect); anything else is "/". */
export const safeNext = (next: string | null | undefined) =>
  next && next.startsWith('/') && !next.startsWith('//') ? next : '/';

// Google returns to /auth/google, not to the page the login started from; that page waits here.
const GOOGLE_NEXT_KEY = 'kvcl.google.next';

/** Google's "G" mark, in Google's own colours as its branding rules require. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export interface GoogleButtonProps {
  /** `identityApi(http).googleStartUrl()` */
  startUrl: string;
  /** where to land after signing in (a same-site path); GoogleReturn hands it back */
  next?: string | null;
}

/** "Continue with Google": a full navigation to identity, which redirects to Google. */
export function GoogleButton({ startUrl, next }: GoogleButtonProps) {
  return (
    <Button
      as="a"
      href={startUrl}
      onClick={() => sessionStorage.setItem(GOOGLE_NEXT_KEY, safeNext(next))}
      variant="outline"
      block
      icon={<GoogleMark />}
    >
      Continue with Google
    </Button>
  );
}

/** Facebook's "f" mark in Facebook blue, as Meta's brand rules ask. */
function FacebookMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="#0866FF" d="M24 12.07C24 5.41 18.63 0 12 0S0 5.41 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.23 2.68.23v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07z" />
    </svg>
  );
}

/**
 * "Continue with Facebook": the same full navigation as GoogleButton, to a sign-in service that
 * redirects to Facebook (KeenVector: edge-gateway /api/auth/facebook/start). It remembers `next`
 * under the same key, so a return page reading it works for either provider.
 */
export function FacebookButton({ startUrl, next }: GoogleButtonProps) {
  return (
    <Button
      as="a"
      href={startUrl}
      onClick={() => sessionStorage.setItem(GOOGLE_NEXT_KEY, safeNext(next))}
      variant="outline"
      block
      icon={<FacebookMark />}
    >
      Continue with Facebook
    </Button>
  );
}

/** The line between the Google button and the other ways to log in. */
export function OrDivider() {
  return (
    <div className="flex items-center gap-3 text-xs text-fg-subtle" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      or
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

export interface GoogleReturnProps {
  /** `identityApi(http).googleExchange` */
  exchange: (code: string) => Promise<TokenPair>;
  /** signed in; `next` is the safe path GoogleButton remembered, "/" if none */
  onSignedIn: (next: string) => void;
  /** "Back to log in" after a failure */
  onBack: () => void;
}

/** The page at /auth/google#code=…: trades identity's one-time code for a session. */
export function GoogleReturn({ exchange, onSignedIn, onBack }: GoogleReturnProps) {
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false); // StrictMode runs effects twice; the code works once
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = new URLSearchParams(window.location.hash.slice(1)).get('code') ?? '';
    const next = safeNext(sessionStorage.getItem(GOOGLE_NEXT_KEY));
    sessionStorage.removeItem(GOOGLE_NEXT_KEY);
    window.history.replaceState({}, '', next); // the code leaves the address bar and history
    exchange(code)
      .then((t) => {
        setTokens(t.access_token, t.refresh_token);
        onSignedIn(next);
      })
      .catch((e) => setError(errorText(e, 'Google sign-in didn’t finish. Try again.')));
  }, [exchange, onSignedIn]);
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 px-4 py-16">
      {error ? (
        <>
          <InlineStatus kind="error">{error}</InlineStatus>
          <Button variant="outline" onClick={onBack}>
            Back to log in
          </Button>
        </>
      ) : (
        <p className="m-0 text-center text-fg-muted">Signing you in…</p>
      )}
    </div>
  );
}
