import type { HttpClient } from './httpClient'

export type PaymentMode = 'test' | 'live'

// A tenant's linked payment provider account, one per mode. The API never returns key secrets; the key id is masked.
export interface PaymentAccount {
  provider: 'razorpay'
  mode: PaymentMode
  active?: boolean // the mode new payments use; absent from a payment service that keeps only one account
  // On the active test account of a store that was live: when it goes back to live by itself.
  return_to_live_at?: string
  // Why the last try to go back failed; return_to_live_at is then the next try.
  return_error?: 'invalid_keys' | 'unavailable'
  key_id_masked: string
  webhook_url: string // this tenant's own webhook URL, to paste into Razorpay
  webhook_events: string[]
  verified_at: string
  updated_at: string
}

// The last switch between test and live: who (user id; empty for the automatic return to live) and when.
export interface PaymentModeChange {
  from: PaymentMode
  to: PaymentMode
  changed_by: string
  changed_at: string
}

// The last failed attempt on a payment that is still open. shop: the store's account is the problem, so
// trying again will not help; reason is then absent.
export interface FailedPayment {
  payment_id: string
  shop: boolean
  reason?: string
}

/** Whether an order's payment was made with Razorpay test keys, so no real money moved. */
export const isTestPayment = (payment?: { key_id?: string } | null): boolean => !!payment?.key_id?.startsWith('rzp_test_')

// Every store member can list accounts; only the owner can connect, switch, rotate, reveal the webhook
// secret or disconnect (403 otherwise).
export function paymentApi(http: HttpClient) {
  const base = (tenantId: string) => `/v1/tenants/${tenantId}/payment-accounts`
  const query = (mode?: PaymentMode) => (mode ? `?mode=${mode}` : '') // none = the active mode
  return {
    listAccounts: (tenantId: string) => 
      http.request<{ accounts: PaymentAccount[]; last_mode_change?: PaymentModeChange | null }>(base(tenantId), { tenantId }),

    // Razorpay checks the keys before anything is saved (422 invalid_keys when it rejects them).
    connectRazorpay: (tenantId: string, mode: PaymentMode, keyId: string, keySecret: string) =>
      http.request<PaymentAccount>(`${base(tenantId)}/razorpay`, { method: 'PUT', body: { mode, key_id: keyId, key_secret: keySecret }, tenantId }),

    // New payments use the saved keys of this mode from now on. Razorpay checks them again first (422
    // invalid_keys); 409 mode_not_set_up when the mode has no keys.
    switchMode: (tenantId: string, mode: PaymentMode) =>
      http.request<PaymentAccount>(`${base(tenantId)}/razorpay/mode`, { method: 'PUT', body: { mode }, tenantId }),

    // 409 active_mode while the other mode's keys are saved: switch to those first.
    disconnectRazorpay: (tenantId: string, mode?: PaymentMode) => http.request<void>(`${base(tenantId)}/razorpay${query(mode)}`, { method: 'DELETE', tenantId }),

    rotateWebhookSecret: (tenantId: string, mode?: PaymentMode) =>
      http.request<PaymentAccount>(`${base(tenantId)}/razorpay/rotate-webhook-secret${query(mode)}`, { method: 'POST', tenantId }),

    // Storefront: what Checkout.js hands back after a Razorpay payment. Public; the signature is the
    // auth (422 bad_signature). The order flips to PAID/CONFIRMED right after, no webhook wait.
    confirmRazorpay: (tenantId: string, intentId: string, result: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
      http.request<void>(`/v1/pay/razorpay/${intentId}/confirm`, { method: 'POST', body: result, tenantId, auth: false }),

    getWebhookSecret: (tenantId: string, mode?: PaymentMode) =>
      http.request<{ webhook_secret: string }>(`${base(tenantId)}/razorpay/webhook-secret${query(mode)}`, { tenantId }),

    // Storefront: why the last attempt failed, null while there is none or once it is paid. Public, like confirmRazorpay.
    lastFailure: (tenantId: string, intentId: string) => http.request<{ failure: FailedPayment | null }>(`/v1/pay/razorpay/${intentId}/failure`, { tenantId, auth: false }),

    // Storefront: whether paying online now is only a test. Public, like confirmRazorpay.
    storeMode: (tenantId: string) => http.request<{ test: boolean }>('/v1/pay/mode', { tenantId, auth: false })
  }
}
