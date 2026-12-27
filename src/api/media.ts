import type { HttpClient } from './httpClient'

// Media (media service, phase 5). The bytes live in object storage and are fetched straight from it by
// the browser — this API only ever deals in metadata and URLs.

/** What a picture is a picture of. */
export type MediaOwnerType = 'product' | 'category' | 'brand' | 'store'

/** The renditions every upload produces: 200px, 600px and 1600px on the longest edge. */
export type MediaSize = 'thumb' | 'card' | 'full'

export interface MediaAsset {
  id: string
  tenant_id: string
  owner_type: MediaOwnerType
  owner_id: string
  /** URL per size; use `srcset` rather than guessing which one a layout needs. */
  urls: Record<MediaSize, string>
  /** The card size — what to use when the layout has no opinion. */
  url: string
  /** Dimensions of the original, for an aspect ratio that stops the grid jumping. */
  width: number
  height: number
  bytes: number
  alt: string
  sort_order: number
  created_at: string
  /** Product pictures only (P12): shown when this option value is picked; absent = shown for every option. */
  option_attribute_id?: string
  option_value?: string
}

/**
 * `srcset` across the three sizes, so a phone doesn't download the 1600px copy. Renditions are sized on
 * the longest edge, so a portrait photo's are narrower than their name: claiming 600w for a 340px-wide
 * file made browsers pick it and stretch it.
 */
export const mediaSrcSet = (a: MediaAsset) => {
  const long = Math.max(a.width, a.height)
  const w = (edge: number) => (long > 0 ? Math.max(1, Math.round((a.width * Math.min(edge, long)) / long)) : edge)
  // thumb and card of a tiny original can come out equally wide; a repeated width is simply ignored
  return `${a.urls.thumb} ${w(200)}w, ${a.urls.card} ${w(600)}w, ${a.urls.full} ${w(1600)}w`
}

/** The main image of a thing: the first by sort order, or nothing if it has none. */
export const mainImage = (assets?: MediaAsset[]) => (assets && assets.length ? assets[0] : undefined)

/** Edit with AI: whether a store has connected its Google Gemini key, and how many edits it used this month. */
export interface PhotoAIStatus {
  /** False when the platform has not switched the feature on: show nothing. */
  available: boolean
  connected: boolean
  /** The key's last four characters; the key itself is never sent back. */
  last4: string
  used: number
}

export function mediaApi(http: HttpClient) {
  return {
    /**
     * Uploads one image. Needs the permission of whatever owns it (`products:update`, or
     * `settings:update` for a store logo). 415 `not_an_image`, 413 `image_too_large` (5 MB / 8000px),
     * 409 `too_many_images` past 8 per owner.
     */
    upload: (tenantId: string, input: { file: File; ownerType: MediaOwnerType; ownerId: string; alt?: string }) => {
      const body = new FormData()
      body.set('file', input.file)
      body.set('owner_type', input.ownerType)
      body.set('owner_id', input.ownerId)
      if (input.alt) body.set('alt', input.alt)
      return http.request<MediaAsset>('/v1/media', { method: 'POST', body, tenantId })
    },
    /** Show a product picture only for one option value (Colour = Red); attributeId '' clears it. */
    setOption: (tenantId: string, id: string, attributeId: string, value: string) =>
      http.request<MediaAsset>(`/v1/media/${id}/option`, { method: 'PUT', body: { attribute_id: attributeId, value }, tenantId }),
    /** One thing's images, in display order. */
    forOwner: (tenantId: string, ownerType: MediaOwnerType, ownerId: string) =>
      http.request<{ assets: MediaAsset[] }>(`/v1/media?owner_type=${ownerType}&owner_id=${ownerId}`, { tenantId }),
    /**
     * Images for a page of things, in one call — a grid must never fetch per row. Public: a shopper
     * browsing a storefront has no token.
     */
    forOwners: (tenantId: string, ownerType: MediaOwnerType, ownerIds: string[]) =>
      http.request<{ by_owner: Record<string, MediaAsset[]> }>(
        `/v1/public/media?owner_type=${ownerType}&owner_ids=${ownerIds.join(',')}`,
        { tenantId, auth: false }
      ),
    /** Sets display order; the first id becomes the main image. */
    reorder: (tenantId: string, ownerType: MediaOwnerType, ownerId: string, ids: string[]) =>
      http.request<{ assets: MediaAsset[] }>('/v1/media/order', {
        method: 'PUT',
        body: { owner_type: ownerType, owner_id: ownerId, ids },
        tenantId
      }),
    setAlt: (tenantId: string, id: string, alt: string) =>
      http.request<MediaAsset>(`/v1/media/${id}/alt`, { method: 'PUT', body: { alt }, tenantId }),
    remove: (tenantId: string, id: string) => http.request<void>(`/v1/media/${id}`, { method: 'DELETE', tenantId }),
    aiStatus: (tenantId: string) => http.request<PhotoAIStatus>('/v1/media/ai', { tenantId }),
    /** Needs `settings:update`. The key is checked with Google first: 422 `bad_ai_key`. */
    saveAIKey: (tenantId: string, key: string) => http.request<PhotoAIStatus>('/v1/media/ai/key', { method: 'PUT', body: { key }, tenantId }),
    deleteAIKey: (tenantId: string) => http.request<void>('/v1/media/ai/key', { method: 'DELETE', tenantId }),
    /**
     * Changes a product photo as `prompt` says and returns a preview (base64 JPEG) that is not stored: send it
     * through `upload` to keep it. `color` recolours the product, for another colour it is sold in, and then
     * `prompt` may be empty. Takes up to 75 seconds. 422 `edit_refused`, 409 `no_ai_key` / `ai_billing`,
     * 429 `edit_limit` (10 a minute), 502 `edit_failed`.
     */
    editPhoto: (tenantId: string, photo: File | string, prompt: string, color?: string) => {
      const body = new FormData()
      if (typeof photo === 'string') body.set('asset_id', photo)
      else body.set('file', photo)
      body.set('prompt', prompt)
      if (color) body.set('color', color)
      return http.request<{ image: string }>('/v1/media/ai/edit', { method: 'POST', body, tenantId })
    }
  }
}
