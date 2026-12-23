import type { HttpClient } from './httpClient'

export type TenantStatus = 'onboarding' | 'active' | 'suspended'
export type MembershipStatus = 'active' | 'invited' | 'removed'

export interface Tenant {
  id: string
  name: string
  slug: string
  plan: string
  status: TenantStatus
  created_at: string
}

export interface Store {
  id: string
  tenant_id: string
  name: string
  timezone: string
  default_currency: string
}

export interface Membership {
  id: string
  tenant_id: string
  user_id: string
  role_id: string
  status: MembershipStatus
  created_at: string
}

export interface FeatureFlag {
  id: string
  tenant_id?: string
  key: string
  enabled: boolean
  rollout_pct: number
}

/** One store the logged-in user belongs to, with their role in it. */
export interface MemberTenant {
  id: string
  name: string
  slug: string
  status: TenantStatus
  role_id: string
}

/** What the logged-in member's role allows in a tenant, as "module:action" (e.g. "offers:create"). */
export interface CallerPermissions {
  role_id: string
  permissions: string[]
}

/** HSN GST slice 3: the store's GST registration. A store that never set it is unregistered and charges no GST. */
export type GstStatus = 'unregistered' | 'registered' | 'composition'
export interface StoreGst {
  status: GstStatus
  gstin: string
  legal_name: string
  /** GST state code of the business address ('' = not given); the GSTIN's first two digits when registered. */
  state_code: string
  /** Aggregate turnover above ₹5 crore: HSN codes need 6 digits on returns instead of 4. */
  turnover_above_5cr: boolean
  updated_by?: string
  updated_at?: string
}
/** GST state codes and names, for a state picker. 97 is "Other territory". */
export const GST_STATES: { code: string; name: string }[] = [
  ['35', 'Andaman and Nicobar Islands'], ['37', 'Andhra Pradesh'], ['12', 'Arunachal Pradesh'], ['18', 'Assam'], ['10', 'Bihar'],
  ['04', 'Chandigarh'], ['22', 'Chhattisgarh'], ['26', 'Dadra and Nagar Haveli and Daman and Diu'], ['07', 'Delhi'], ['30', 'Goa'],
  ['24', 'Gujarat'], ['06', 'Haryana'], ['02', 'Himachal Pradesh'], ['01', 'Jammu and Kashmir'], ['20', 'Jharkhand'], ['29', 'Karnataka'],
  ['32', 'Kerala'], ['38', 'Ladakh'], ['31', 'Lakshadweep'], ['23', 'Madhya Pradesh'], ['27', 'Maharashtra'], ['14', 'Manipur'],
  ['17', 'Meghalaya'], ['15', 'Mizoram'], ['13', 'Nagaland'], ['21', 'Odisha'], ['34', 'Puducherry'], ['03', 'Punjab'], ['08', 'Rajasthan'],
  ['11', 'Sikkim'], ['33', 'Tamil Nadu'], ['36', 'Telangana'], ['16', 'Tripura'], ['09', 'Uttar Pradesh'], ['05', 'Uttarakhand'],
  ['19', 'West Bengal'], ['97', 'Other territory']
].map(([code, name]) => ({ code, name }))

export function tenantApi(http: HttpClient) {
  return {
    getGst: (tenantId: string) => http.request<StoreGst>(`/v1/tenants/${tenantId}/gst`),
    /** 400 invalid_gst with the reason (bad GSTIN check digit, unknown state). */
    setGst: (tenantId: string, g: Pick<StoreGst, 'status' | 'gstin' | 'legal_name' | 'state_code' | 'turnover_above_5cr'>) =>
      http.request<StoreGst>(`/v1/tenants/${tenantId}/gst`, { method: 'PUT', body: g }),
    // acceptTerms is the owner ticking "I agree" on the create-store form; the server refuses an
    // owner's store without it. Platform staff (super-admin) leave it out.
    onboard: (name: string, slug: string, plan?: string, acceptTerms?: boolean) =>
      http.request<{ tenant: Tenant; store: Store }>('/v1/tenants', { method: 'POST', body: { name, slug, plan, accept_terms: acceptTerms } }),

    get: (tenantId: string) => http.request<Tenant>(`/v1/tenants/${tenantId}`),

    // The stores the caller belongs to — the only tenant call that needs no tenant id, so an
    // admin UI can pick (or auto-select) a store right after login.
    mine: () => http.request<{ tenants: MemberTenant[] }>('/v1/tenants/mine'),

    listMemberships: (tenantId: string) =>
      http.request<{ memberships: Membership[] }>(`/v1/tenants/${tenantId}/memberships`, { tenantId }),

    // Use it to hide actions the role can't take; the services still enforce every check.
    myPermissions: (tenantId: string) =>
      http.request<CallerPermissions>(`/v1/tenants/${tenantId}/permissions`, { tenantId }),

    addMembership: (tenantId: string, userId: string, roleId: string) =>
      http.request<Membership>(`/v1/tenants/${tenantId}/memberships`, {
        method: 'POST',
        body: { user_id: userId, role_id: roleId },
        tenantId
      }),

    // Deliberately public (no auth needed) — see tenant.md's ListFeatureFlags comment.
    listFeatureFlags: (tenantId: string) =>
      http.request<{ feature_flags: FeatureFlag[] }>(`/v1/tenants/${tenantId}/feature-flags`, { auth: false, tenantId }),

    setFeatureFlag: (tenantId: string, key: string, enabled: boolean, rolloutPct = 100) =>
      http.request<FeatureFlag>(`/v1/tenants/${tenantId}/feature-flags/${key}`, {
        method: 'PUT',
        body: { enabled, rollout_pct: rolloutPct },
        tenantId
      })
  }
}
