import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FacebookButton, GoogleButton, GoogleReturn, googleErrorText, safeNext } from './index';

describe('Continue with Google', () => {
  it('safeNext refuses other sites', () => {
    expect(safeNext('/checkout')).toBe('/checkout');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext(null)).toBe('/');
  });

  it('maps callback error codes', () => {
    expect(googleErrorText('google_cancelled')).toMatch(/cancelled/);
    expect(googleErrorText('nope')).toBeUndefined();
    expect(googleErrorText('facebook_email_has_account')).toMatch(/already has an account/);
  });

  it('button remembers next; return trades the code and hands it back', async () => {
    render(<GoogleButton startUrl="#start" next="/checkout" />);
    await userEvent.click(screen.getByRole('link', { name: /Continue with Google/ }));

    window.history.replaceState({}, '', '/auth/google#code=abc');
    const exchange = vi.fn().mockResolvedValue({ access_token: 'a', refresh_token: 'r', expires_in: 900 });
    const onSignedIn = vi.fn();
    render(<GoogleReturn exchange={exchange} onSignedIn={onSignedIn} onBack={() => {}} />);

    await waitFor(() => expect(onSignedIn).toHaveBeenCalledWith('/checkout'));
    expect(exchange).toHaveBeenCalledWith('abc');
    expect(window.location.hash).toBe('');
  });

  it('Facebook button links to its start URL and remembers next the same way', async () => {
    render(<FacebookButton startUrl="#fb-start" next="/orders" />);
    const link = screen.getByRole('link', { name: /Continue with Facebook/ });
    expect(link.getAttribute('href')).toBe('#fb-start');
    await userEvent.click(link);
    expect(sessionStorage.getItem('kvcl.google.next')).toBe('/orders');
  });

  it('shows the error when the code is refused', async () => {
    window.history.replaceState({}, '', '/auth/google#code=used');
    const exchange = vi.fn().mockRejectedValue(new Error('google handoff invalid'));
    render(<GoogleReturn exchange={exchange} onSignedIn={() => {}} onBack={() => {}} />);
    expect(await screen.findByText(/Google handoff invalid/)).toBeTruthy();
  });
});
