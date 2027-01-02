import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearTokens, createHttpClient } from './httpClient'
import { isTestPayment, paymentApi } from './payment'

describe('paymentApi', () => {
  let calls: { url: string; init: RequestInit }[] = []
  const api = () => paymentApi(createHttpClient('http://gw'))
  const header = (i: number, name: string) => (calls[i].init.headers as Record<string, string>)[name]

  beforeEach(() => {
    calls = []
    sessionStorage.setItem('keenplaza.refresh_token', 'r1') // logged in
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      if (url.endsWith('/v1/auth/refresh')) return new Response(JSON.stringify({ access_token: 'a2', refresh_token: 'r2' }))
      calls.push({ url, init })
      return new Response(JSON.stringify({ test: true }))
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    clearTokens()
  })

  it('switches mode', async () => {
    await api().switchMode('t1', 'live')
    expect(calls[0].url).toBe('http://gw/v1/tenants/t1/payment-accounts/razorpay/mode')
    expect(calls[0].init.method).toBe('PUT')
    expect(calls[0].init.body).toBe('{"mode":"live"}')
    expect(header(0, 'Authorization')).toBe('Bearer a2')
  })

  it('names the mode only when given one', async () => {
    const a = api()
    for (const call of [a.disconnectRazorpay, a.rotateWebhookSecret, a.getWebhookSecret]) {
      await call('t1', 'live')
      await call('t1')
    }
    const base = 'http://gw/v1/tenants/t1/payment-accounts/razorpay'
    expect(calls.map((c) => `${c.init.method} ${c.url}`)).toEqual([
      `DELETE ${base}?mode=live`,
      `DELETE ${base}`,
      `POST ${base}/rotate-webhook-secret?mode=live`,
      `POST ${base}/rotate-webhook-secret`,
      `GET ${base}/webhook-secret?mode=live`,
      `GET ${base}/webhook-secret`
    ])
  })

  it('reads the store mode without login', async () => {
    const a = api()
    await a.listAccounts('t1') // proves this browser is logged in
    await expect(a.storeMode('t1')).resolves.toEqual({ test: true })
    expect(calls[1].url).toBe('http://gw/v1/pay/mode')
    expect(header(0, 'Authorization')).toBe('Bearer a2')
    expect(header(1, 'X-Tenant-ID')).toBe('t1')
    expect(header(1, 'Authorization')).toBeUndefined()
  })
})

it('isTestPayment goes by the key the order was paid with', () => {
  expect(isTestPayment({ key_id: 'rzp_test_A' })).toBe(true)
  expect(isTestPayment({ key_id: 'rzp_live_A' })).toBe(false)
  expect(isTestPayment({ key_id: 'dev' })).toBe(false)
  expect(isTestPayment({})).toBe(false)
  expect(isTestPayment(undefined)).toBe(false)
  expect(isTestPayment(null)).toBe(false)
})
