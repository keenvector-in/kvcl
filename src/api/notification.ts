import type { HttpClient } from './httpClient'

// Notification (notification service, phase 5): what a store sends when something happens to an order,
// and whether it arrived. Templates and the on/off switches are data, so adding a message is an edit,
// never a deployment.

export type NotifyChannel = 'whatsapp' | 'email'

/** The order events a shopper is told about. Internal steps (PACKED) are deliberately absent. */
export type NotifyEvent =
  | 'OrderConfirmed'
  | 'OrderShipped'
  | 'OrderOutForDelivery'
  | 'OrderDelivered'
  | 'OrderCancelled'
  | 'ReviewPosted'
  | 'WarrantyReminder'
  | 'WarrantyOffer'
  | 'Birthday'
  | 'Anniversary'

export interface NotifyTemplate {
  id: string
  tenant_id: string
  event: NotifyEvent
  channel: NotifyChannel
  /** E-mail only; WhatsApp is a single body. */
  subject: string
  body: string
  enabled: boolean
  updated_at: string
}

/** `sent` reached the provider; `failed` it refused; `skipped` means we never tried, and `detail` says why. */
export type DeliveryStatus = 'pending' | 'sent' | 'failed' | 'skipped'

export interface NotifyDelivery {
  id: string
  event: NotifyEvent
  event_id: string
  channel: NotifyChannel
  recipient: string
  subject?: string
  body: string
  status: DeliveryStatus
  detail?: string
  order_id?: string
  created_at: string
}

/** What each event means, for the admin screen. `to: 'store'` goes to the store itself, not a shopper. */
export const NOTIFY_EVENTS: { value: NotifyEvent; label: string; when: string; to?: 'store' }[] = [
  { value: 'OrderConfirmed', label: 'Order confirmed', when: 'as soon as an order is placed and paid for' },
  { value: 'OrderShipped', label: 'Order shipped', when: 'when the parcel leaves the shop' },
  { value: 'OrderOutForDelivery', label: 'Out for delivery', when: 'on the morning it arrives' },
  { value: 'OrderDelivered', label: 'Delivered', when: 'once the courier marks it delivered' },
  { value: 'OrderCancelled', label: 'Cancelled', when: 'when an order is cancelled, with the refund position' },
  {
    value: 'ReviewPosted',
    label: 'New product review (to you)',
    when: 'to your own support phone and e-mail (Online store → Home page → Your shop) when a shopper reviews a product',
    to: 'store'
  },
  {
    value: 'WarrantyReminder',
    label: 'Warranty ending',
    when: 'by e-mail, the set number of days before a product’s warranty ends, through KeenVector'
  },
  {
    value: 'WarrantyOffer',
    label: 'Warranty offer',
    when: 'with the warranty reminder, only to shoppers who agreed to marketing e-mail'
  },
  {
    value: 'Birthday',
    label: 'Birthday',
    when: 'by e-mail on the day, only to shoppers who shared their birthday and agreed to marketing e-mail'
  },
  {
    value: 'Anniversary',
    label: 'Anniversary',
    when: 'by e-mail on the day, only to shoppers who shared their anniversary and agreed to marketing e-mail'
  }
]

/** Placeholders the birthday and anniversary e-mails may use. */
export const GREETING_PLACEHOLDERS = ['store_name', 'customer_name'] as const

/** Placeholders the warranty e-mails may use. */
export const WARRANTY_PLACEHOLDERS = ['store_name', 'customer_name', 'product_title', 'expires_on', 'order_number'] as const

/** Placeholders the new-review message may use. */
export const REVIEW_PLACEHOLDERS = ['store_name', 'customer_name', 'product_title', 'rating', 'review_text', 'verified_line'] as const

/** Placeholders an order template may use; anything else renders empty. */
export const NOTIFY_PLACEHOLDERS = [
  'store_name',
  'customer_name',
  'order_number',
  'total',
  'payment_method',
  'courier_line',
  'refund_line'
] as const

/** A flat send to a segment. Draft until sent; `sending` while it runs, so one click means one send. */
export type CampaignStatus = 'draft' | 'sending' | 'sent' | 'failed'

export interface Campaign {
  id: string
  name: string
  segment_id?: string
  channel: NotifyChannel
  subject?: string
  body: string
  status: CampaignStatus
  /** How many consented shoppers it was aimed at, and what happened. */
  audience: number
  sent_count: number
  failed_count: number
  skipped_count: number
  created_at: string
  sent_at?: string
}

/** Who sends a linked store's order messages: its own templates, or its KeenVector journeys. */
export type OrderMessagesVia = 'store' | 'keenvector'
export interface NotifySettings {
  order_messages_via: OrderMessagesVia
  /** The daily warranty reminder, sent as a KeenVector e-mail campaign. Needs a linked store. */
  warranty_reminders: boolean
  /** Days before a warranty ends that the reminder goes (1–90, default 30). */
  warranty_days: number
  /** The last run, once there has been one. */
  warranty_run?: { at: string; through?: string; sent: number; error?: string }
  /** Birthday and anniversary greetings, on the day. Needs a linked store. */
  greetings: boolean
  greetings_run?: { at: string; through?: string; sent: number; error?: string }
  keenvector_linked: boolean
}

export function notificationApi(http: HttpClient) {
  return {
    /** settings:view. */
    settings: (tenantId: string) => http.request<NotifySettings>('/v1/notifications/settings', { tenantId }),
    /** settings:update. 400 when journeys are chosen for a store not linked to KeenVector. */
    saveSettings: (tenantId: string, via: OrderMessagesVia) =>
      http.request<NotifySettings>('/v1/notifications/settings', { method: 'PUT', body: { order_messages_via: via }, tenantId }),
    /** settings:update. Partial: only what is passed changes. 400 when turned on for a store not linked to KeenVector. */
    saveWarranty: (tenantId: string, input: { warranty_reminders: boolean; warranty_days: number }) =>
      http.request<NotifySettings>('/v1/notifications/settings', { method: 'PUT', body: input, tenantId }),
    /** settings:update. Partial. 400 when turned on for a store not linked to KeenVector. */
    saveGreetings: (tenantId: string, greetings: boolean) =>
      http.request<NotifySettings>('/v1/notifications/settings', { method: 'PUT', body: { greetings }, tenantId }),
    /** settings:view. Seeded with sensible defaults the first time a store looks. */
    templates: (tenantId: string) => http.request<{ templates: NotifyTemplate[] }>('/v1/notifications/templates', { tenantId }),
    /** settings:update. Editing the wording, or turning one message off. */
    saveTemplate: (tenantId: string, id: string, input: { subject: string; body: string; enabled: boolean }) =>
      http.request<NotifyTemplate>(`/v1/notifications/templates/${id}`, { method: 'PUT', body: input, tenantId }),
    /** settings:view. Every attempt, newest first. */
    deliveries: (tenantId: string, limit = 100) =>
      http.request<{ deliveries: NotifyDelivery[] }>(`/v1/notifications?limit=${limit}`, { tenantId }),
    /** settings:update. Sends one message to an address you name, with example values. */
    sendTest: (tenantId: string, input: { event: NotifyEvent; channel: NotifyChannel; recipient: string }) =>
      http.request<NotifyDelivery>('/v1/notifications/test', { method: 'POST', body: input, tenantId }),

    // Campaigns (settings:*). Only shoppers who opted in to that channel are ever counted or written
    // to — consent is enforced in the customer service, not here.
    campaigns: (tenantId: string) => http.request<{ campaigns: Campaign[] }>('/v1/notifications/campaigns', { tenantId }),
    /** How many shoppers a campaign would reach, before anyone commits to sending it. */
    audience: (tenantId: string, channel: NotifyChannel, segmentId?: string) =>
      http.request<{ audience: number }>(
        `/v1/notifications/audience?channel=${channel}${segmentId ? `&segment=${segmentId}` : ''}`,
        { tenantId }
      ),
    createCampaign: (tenantId: string, input: { name: string; channel: NotifyChannel; body: string; subject?: string; segment_id?: string }) =>
      http.request<Campaign>('/v1/notifications/campaigns', { method: 'POST', body: input, tenantId }),
    /** 409 `already_sent` if it ran, 409 `no_audience` if nobody consented. */
    sendCampaign: (tenantId: string, id: string) =>
      http.request<Campaign>(`/v1/notifications/campaigns/${id}/send`, { method: 'POST', tenantId })
  }
}
