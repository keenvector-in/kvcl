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

/** One version of a store's own Android app. */
export interface MobileBuild {
  id: string
  version_name: string
  version_code: number
  status: 'queued' | 'building' | 'ready' | 'failed'
  /** why it failed, in words for the store */
  reason: string
  requested_at: string
  finished_at: string | null
  /** the app software it was made from; 0 = before releases were counted */
  release: number
}

/** The store's app misses a newer release of the app software. */
export interface MobileAppUpdate {
  level: 'normal' | 'important' | 'required'
  /** what changed, in words for the store; may be empty */
  note: string
}

/** A store's own Android app. Not `saved` yet: name, id and colour are suggestions. */
export interface MobileApp {
  saved: boolean
  app_name: string
  package_id: string
  splash_color: string
  has_icon: boolean
  /** the app ID is permanent from the first build that is running or finished */
  package_locked: boolean
  /** SHA-256 (64 hex digits) of the key Google Play signs the app with; '' until the store enters it */
  play_cert: string
  /** newest first, at most 20 */
  builds: MobileBuild[]
  /** the version the store marked as live on Google Play; 0 = none */
  live_version_code: number
  /** null = the newest finished version is up to date, or there is none */
  update: MobileAppUpdate | null
}

export function tenantApi(http: HttpClient) {
  return {
    /** 503 mobile_app_unavailable where app building isn't switched on. */
    getMobileApp: (tenantId: string) => http.request<MobileApp>(`/v1/tenants/${tenantId}/mobile-app`),
    /** 400 invalid_mobile_app with the reason, 409 package_taken or package_locked. */
    saveMobileApp: (tenantId: string, a: Pick<MobileApp, 'app_name' | 'package_id' | 'splash_color'>) =>
      http.request<MobileApp>(`/v1/tenants/${tenantId}/mobile-app`, { method: 'PUT', body: a }),
    /** The SHA-256 fingerprint from Play Console, so links open the app from Google Play; '' forgets it. 400 invalid_mobile_app. */
    saveMobilePlayCert: (tenantId: string, fingerprint: string) =>
      http.request<MobileApp>(`/v1/tenants/${tenantId}/mobile-app/play-cert`, { method: 'PUT', body: { fingerprint } }),
    /** Marks a finished version as published on Google Play; installed older ones then ask to update. 404 build_not_found, 409 older_version. */
    setMobileLiveVersion: (tenantId: string, versionCode: number) =>
      http.request<MobileApp>(`/v1/tenants/${tenantId}/mobile-app/live`, { method: 'PUT', body: { version_code: versionCode } }),
    /** The icon as a data URL, '' when there is none. */
    getMobileAppIcon: (tenantId: string) => http.request<{ data_url: string }>(`/v1/tenants/${tenantId}/mobile-app/icon`),
    /** A PNG of 1024 x 1024 pixels, at most 2 MB. */
    setMobileAppIcon: (tenantId: string, png: Blob) => {
      const body = new FormData()
      body.set('file', png, 'icon.png')
      return http.request<void>(`/v1/tenants/${tenantId}/mobile-app/icon`, { method: 'PUT', body })
    },
    /** Builds the next version. 409 build_running or app_not_ready, 429 daily_limit or builds_paused. */
    buildMobileApp: (tenantId: string) => http.request<MobileBuild>(`/v1/tenants/${tenantId}/mobile-app/builds`, { method: 'POST' }),
    /** A link that works for 15 minutes: ask again for every download. */
    mobileAppDownload: (tenantId: string, buildId: string, file: 'apk' | 'aab') =>
      http.request<{ url: string }>(`/v1/tenants/${tenantId}/mobile-app/builds/${buildId}/download?file=${file}`),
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
