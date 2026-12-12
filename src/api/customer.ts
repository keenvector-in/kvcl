import type { HttpClient } from './httpClient'

export interface CustomerProfile {
  id: string
  tenant_id: string
  user_id: string
  display_name: string
  order_count: number
  total_spent_minor: number
  first_order_at?: string
  last_order_at?: string
  consent: Consent
  /** Yearly dates the shopper chose to share with this store (no year). Only they can set them. */
  occasions: Occasions
  created_at: string
}

/** A yearly date: month 1–12, day 1–31 (29 February allowed). */
export interface DayMonth {
  month: number
  day: number
}

/** Birthday and anniversary, for greetings sent only with the shopper's e-mail consent. */
export interface Occasions {
  birthday?: DayMonth | null
  anniversary?: DayMonth | null
}

/**
 * What the shopper agreed to be sent, per channel. Off until they say otherwise, and only they can
 * change it — staff never can. Order updates are not covered here: they belong to the order.
 */
export interface Consent {
  email: boolean
  whatsapp: boolean
  sms: boolean
  updated_at?: string
}

/** One row of the backoffice customer list: the profile plus how to reach them (identity owns those). */
export interface Customer extends CustomerProfile {
  phone?: string
  email?: string
  segment_ids: string[]
}

/** One shopper for support: the list row plus where they ship. Their orders come from the order API. */
export interface CustomerDetail extends Customer {
  addresses: Address[]
}

/** How the backoffice list is ordered; the default is whoever bought most recently. */
export type CustomerSort = 'last_order' | 'spend' | 'orders' | 'newest'

export interface Address {
  id: string
  label: string
  name: string
  phone: string
  line1: string
  line2: string
  city: string
  state: string
  /** 6-digit Indian PIN code */
  pincode: string
  is_default: boolean
  created_at: string
}
export type AddressInput = Omit<Address, 'id' | 'is_default' | 'created_at'>

/** Every set field must hold; at least one is required. Money in paise. */
export interface SegmentFilter {
  min_orders?: number
  max_orders?: number
  min_spent_minor?: number
  /** last order no more than N days ago */
  ordered_within_days?: number
  /** has ordered, but not in the last N days */
  not_ordered_for_days?: number
}

export interface Segment {
  id: string
  tenant_id: string
  name: string
  filter: SegmentFilter
  customer_count: number
  created_at: string
}

// Shopper routes (/v1/customers/me) act on the caller's own profile in the store they name; segments
// are backoffice (the customers permission).
export function customerApi(http: HttpClient) {
  return {
    me: (tenantId: string) => http.request<CustomerProfile>('/v1/customers/me', { tenantId }),
    updateMe: (tenantId: string, displayName: string) =>
      http.request<CustomerProfile>('/v1/customers/me', { method: 'PUT', body: { display_name: displayName }, tenantId }),

    addresses: (tenantId: string) => http.request<{ addresses: Address[] }>('/v1/customers/me/addresses', { tenantId }),
    addAddress: (tenantId: string, input: AddressInput) =>
      http.request<Address>('/v1/customers/me/addresses', { method: 'POST', body: input, tenantId }),
    deleteAddress: (tenantId: string, id: string) => http.request<void>(`/v1/customers/me/addresses/${id}`, { method: 'DELETE', tenantId }),
    setDefaultAddress: (tenantId: string, id: string) =>
      http.request<void>(`/v1/customers/me/addresses/${id}/default`, { method: 'POST', tenantId }),

    /** The shopper's own marketing choices; every channel is sent, so omitting one withdraws it. */
    setMyConsent: (tenantId: string, consent: { email: boolean; whatsapp: boolean; sms: boolean }) =>
      http.request<CustomerProfile>('/v1/customers/me/consent', { method: 'PUT', body: consent, tenantId }),
    /** The shopper's own birthday and anniversary; both sent every time, null clears one. 400 for a day the month lacks. */
    setMyOccasions: (tenantId: string, occasions: Occasions) =>
      http.request<CustomerProfile>('/v1/customers/me/occasions', { method: 'PUT', body: occasions, tenantId }),

    // Backoffice (customers:view). The list carries phone and e-mail, which identity owns — if identity
    // is unreachable the rows still come back, just without contact details.
    listCustomers: (tenantId: string, params: { q?: string; segment?: string; sort?: CustomerSort; limit?: number } = {}) => {
      const search = new URLSearchParams()
      for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') search.set(k, String(v))
      const qs = search.toString()
      return http.request<{ customers: Customer[] }>(`/v1/customers${qs ? `?${qs}` : ''}`, { tenantId })
    },
    getCustomer: (tenantId: string, userId: string) => http.request<CustomerDetail>(`/v1/customers/${userId}`, { tenantId }),

    listSegments: (tenantId: string) => http.request<{ segments: Segment[] }>('/v1/segments', { tenantId }),
    createSegment: (tenantId: string, name: string, filter: SegmentFilter) =>
      http.request<Segment>('/v1/segments', { method: 'POST', body: { name, filter }, tenantId }),
    updateSegment: (tenantId: string, id: string, name: string, filter: SegmentFilter) =>
      http.request<Segment>(`/v1/segments/${id}`, { method: 'PUT', body: { name, filter }, tenantId }),
    deleteSegment: (tenantId: string, id: string) => http.request<void>(`/v1/segments/${id}`, { method: 'DELETE', tenantId })
  }
}
