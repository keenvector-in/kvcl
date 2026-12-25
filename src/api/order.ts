import type { HttpClient } from './httpClient'

export type OrderStatus =
  | 'CREATED'
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'CONFIRMED'
  | 'PACKED'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'PAYMENT_FAILED'
  | 'CANCELLED'
  | 'RETURN_REQUESTED'
  | 'RETURNED'

/** What an admin may move an order to from each status (mirrors order's domain.NextStatuses). */
export const NEXT_ORDER_STATUSES: Partial<Record<OrderStatus, OrderStatus[]>> = {
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'OUT_FOR_DELIVERY', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  RETURN_REQUESTED: ['RETURNED', 'DELIVERED']
}

/** One row of the order's timeline. */
export interface OrderStatusChange {
  from: OrderStatus | ''
  to: OrderStatus
  actor: 'system' | 'admin' | 'customer'
  note?: string
  created_at: string
}

/** What the client needs to pay an online order. */
export interface OrderPayment {
  intent_id: string
  provider: 'dev' | 'razorpay'
  provider_ref: string
  key_id?: string
  /** hosted page (dev provider); empty for Checkout.js providers */
  checkout_url?: string
}

export type ShipmentStatus = 'created' | 'picked_up' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'failed' | 'returned' | 'cancelled'

export interface TrackingEvent {
  status: ShipmentStatus
  location?: string
  note?: string
  occurred_at: string
}

export interface Shipment {
  id: string
  order_id: string
  provider: string
  courier: string
  awb: string
  status: ShipmentStatus
  eta?: string
  events?: TrackingEvent[]
  created_at: string
  updated_at: string
}

export interface OrderOffer {
  id: string
  name: string
  discount_minor: number
}

export interface OrderLine {
  id: number
  kind: 'product'
  /** variant id */
  ref_id: string
  qty: number
  unit_price_minor: number
  subtotal_minor: number
  discount_minor: number
  tax_minor: number
  line_total_minor: number
  /** GST saved at checkout; '' and 0 on orders from before 24 Dec 2026. */
  hsn?: string
  tax_rate_bps?: number
  cgst_minor?: number
  sgst_minor?: number
  igst_minor?: number
  offers: OrderOffer[]
  /** Copied from the product when the order is delivered; before that, the defaults (returnable, 7 days). */
  returnable: boolean
  return_days: number
  warranty_months: number
  /** YYYY-MM-DD; absent without a warranty, before delivery, or once the line is returned. */
  warranty_expires_at?: string
  return_status: '' | 'requested' | 'returned'
}

/** Totals are pricing's at checkout, stored on the order — never recomputed in the client. */
export interface Order {
  id: string
  customer_id: string
  status: OrderStatus
  payment_method: 'cod' | 'online'
  /** set on online orders */
  payment?: OrderPayment
  delivery_method: string
  currency: string
  subtotal_minor: number
  offer_discount_minor: number
  coupon_discount_minor: number
  tax_minor: number
  cgst_minor?: number
  sgst_minor?: number
  igst_minor?: number
  /** GST state code of the delivery address, '' when unknown */
  place_of_supply?: string
  shipping_minor: number
  /** cash-on-delivery fee, already inside shipping_minor and total_minor */
  cod_fee_minor?: number
  /** the shopper's answer to "confirm your COD order"; absent = never asked */
  cod_confirm?: 'waiting' | 'confirmed' | 'cancelled'
  /** the courier brought this parcel back undelivered (RTO) */
  courier_returned?: boolean
  total_minor: number
  coupon_code?: string
  shipping_address: { name: string; phone: string; line1: string; line2: string; city: string; state: string; pincode: string }
  failure_reason?: string
  return_reason?: string
  refund_minor: number
  refund_ref?: string
  offers: OrderOffer[]
  lines: OrderLine[]
  /** timeline; present on single-order reads */
  history?: OrderStatusChange[]
  /** logistics' shipment with tracking; present on single-order reads once shipped */
  shipment?: Shipment
  created_at: string
  updated_at: string
}

/** When a store takes cash on delivery. All zero / empty = always, free, without asking. */
export interface CodRules {
  /** 0 = any amount */
  max_minor: number
  fee_minor: number
  blocked_pincodes: string[]
  /** refused parcels after which a shopper must pay online; 0 = never */
  max_refused: number
  /** ask the shopper to confirm each COD order by WhatsApp and e-mail */
  confirm: boolean
}

/** Can this cart be paid in cash, and how much with the fee. `reason` is worded for the shopper. */
export interface CodOffer {
  allowed: boolean
  reason?: string
  fee_minor: number
  total_minor: number
}

/** What the confirm link shows; closed = the store already moved the order on. */
export interface CodConfirmation {
  number: string
  state: 'waiting' | 'confirmed' | 'cancelled' | 'closed'
  items: number
  total_minor: number
  currency: string
}

export interface CheckoutInput {
  /** one per checkout attempt; retrying with the same key returns the same order */
  idempotency_key: string
  address_id: string
  /** defaults to the coupon applied on the cart */
  coupon_code?: string
  /** one of pricingApi.shippingMethods; default standard */
  delivery_method?: string
  /** default cod */
  payment_method?: 'cod' | 'online'
}

export function orderApi(http: HttpClient) {
  return {
    // Turns the caller's active cart into an order (cash on delivery).
    checkout: (tenantId: string, input: CheckoutInput) => http.request<Order>('/v1/orders/checkout', { method: 'POST', body: input, tenantId }),
    /** Ask before offering cash on delivery; checkout decides again (422 cod_not_available). */
    codOffer: (tenantId: string, addressId: string, totalMinor: number) =>
      http.request<CodOffer>(`/v1/orders/cod-offer?address_id=${encodeURIComponent(addressId)}&total_minor=${totalMinor}`, { tenantId }),
    /** The confirm link's page: no login, the token is the permission. 404 for a wrong link. */
    codConfirmation: (tenantId: string, token: string) => http.request<CodConfirmation>(`/v1/orders/${encodeURIComponent(token)}/cod-confirm`, { tenantId }),
    /** false cancels the order. 409 order_closed once the store has moved it on. */
    answerCod: (tenantId: string, token: string, confirm: boolean) =>
      http.request<CodConfirmation>(`/v1/orders/${encodeURIComponent(token)}/cod-confirm`, { method: 'POST', body: { confirm }, tenantId }),
    /** orders:view / orders:update */
    codRules: (tenantId: string) => http.request<CodRules>('/v1/store/orders/cod-rules', { tenantId }),
    saveCodRules: (tenantId: string, rules: CodRules) => http.request<CodRules>('/v1/store/orders/cod-rules', { method: 'PUT', body: rules, tenantId }),
    myOrders: (tenantId: string) => http.request<{ orders: Order[] }>('/v1/orders', { tenantId }),
    myOrder: (tenantId: string, id: string) => http.request<Order>(`/v1/orders/${id}`, { tenantId }),
    /** The shopper's invoice, from the moment the store packs the order; 409 invoice_not_ready before that. */
    myInvoice: (tenantId: string, id: string) => http.request<Invoice>(`/v1/orders/${id}/invoice`, { tenantId }),
    /** Shopper gives up on an unpaid online order: holds and coupon uses go back, order ends PAYMENT_FAILED. */
    cancelUnpaid: (tenantId: string, id: string) => http.request<Order>(`/v1/orders/${id}/cancel-unpaid`, { method: 'POST', tenantId }),
    /** DELIVERED orders only, within 7 days. 409 return_window_closed, 400 return_reason_required. */
    /** `lines` are line ids; empty = every line not yet returned. 409 not_returnable / return_window_closed per line. */
    requestReturn: (tenantId: string, id: string, reason: string, lines: number[] = []) =>
      http.request<Order>(`/v1/orders/${id}/return`, { method: 'POST', body: { reason, lines }, tenantId }),
    // backoffice, orders:view
    /** orders:view. `customerId` narrows it to one shopper's history (filtered in SQL, not here). */
    storeOrders: (tenantId: string, params: { customerId?: string } = {}) =>
      http.request<{ orders: Order[] }>(`/v1/store/orders${params.customerId ? `?customer_id=${encodeURIComponent(params.customerId)}` : ''}`, {
        tenantId
      }),
    storeOrder: (tenantId: string, id: string) => http.request<Order>(`/v1/store/orders/${id}`, { tenantId }),
    /** orders:view. Same as myInvoice, with the shipment for the parcel label. */
    storeInvoice: (tenantId: string, id: string) => http.request<Invoice>(`/v1/store/orders/${id}/invoice`, { tenantId }),
    /** analytics:view. Sales, what they cost and the profit for a month (YYYY-MM, India time). */
    profitReport: (tenantId: string, month: string) =>
      http.request<ProfitReport>(`/v1/store/orders/profit-report?month=${encodeURIComponent(month)}`, { tenantId }),
    /** analytics:view. One order's profit; all 0 for an order that never became a sale. */
    orderProfit: (tenantId: string, id: string) => http.request<Profit>(`/v1/store/orders/${id}/profit`, { tenantId }),
    /** orders:view. `month` is YYYY-MM (India time). Sales for the store's accountant; 400 invalid_month. */
    gstReport: (tenantId: string, month: string) =>
      http.request<GstReport>(`/v1/store/orders/gst-report?month=${encodeURIComponent(month)}`, { tenantId }),
    /** orders:update. Only NEXT_ORDER_STATUSES transitions; 409 invalid_transition otherwise. Cancel before shipment and RETURNED put stock back; RETURNED refunds online orders. RETURNED accepts the requested lines: the order ends RETURNED, or DELIVERED again when the shopper kept some. */
    updateStatus: (tenantId: string, id: string, status: OrderStatus, note?: string) =>
      http.request<Order>(`/v1/store/orders/${id}/status`, { method: 'PATCH', body: { status, note }, tenantId })
  }
}

/** One order's invoice. `titles` are the product names on the day of issue, by SKU. */
export interface Invoice {
  number: string
  issued_at: string
  seller: {
    name: string
    legal_name: string
    gst_status: 'unregistered' | 'registered' | 'composition'
    gstin: string
    state_code: string
    address: string
    phone: string
    email: string
  }
  titles: Record<string, string>
  order: Order
}

/** Sales after discounts, before GST, less product cost. Lines with no cost are only in no_cost_sales_minor; returned goods are nowhere. */
export interface Profit {
  sales_minor: number
  cost_minor: number
  profit_minor: number
  no_cost_sales_minor: number
}
export interface ProfitReport {
  month: string
  orders: (Profit & { order_id: string; date: string; status: OrderStatus })[]
  by_product: (Profit & { ref_id: string; qty: number })[]
  total: Profit
}

/** CGST + SGST inside the store's state, IGST to another. All 0 on orders placed before the split was saved. */
export interface GstSplit {
  cgst_minor: number
  sgst_minor: number
  igst_minor: number
}
/** One sale in a GST report month: taxable = lines after discounts (pricing adds no tax to delivery). */
export interface GstReportRow extends GstSplit {
  order_id: string
  date: string
  customer: string
  state: string
  pincode: string
  payment_method: string
  status: OrderStatus
  taxable_minor: number
  tax_minor: number
  shipping_minor: number
  total_minor: number
  /** lines of this order taken back, whenever that happened */
  returned_taxable_minor: number
  returned_tax_minor: number
  refund_minor: number
}
export interface GstStateTotal extends GstSplit {
  state: string
  orders: number
  taxable_minor: number
  tax_minor: number
  shipping_minor: number
  returned_taxable_minor: number
  returned_tax_minor: number
}
/** Lines sold under one HSN code at one rate; `hsn` is '' when no code was saved at checkout. */
export interface GstHsnTotal extends GstSplit {
  hsn: string
  tax_rate_bps: number
  qty: number
  taxable_minor: number
  tax_minor: number
  returned_taxable_minor: number
  returned_tax_minor: number
}
/** Totals for the store's accountant; not a GSTR-1 file. */
export interface GstReport {
  month: string
  rows: GstReportRow[]
  by_state: GstStateTotal[]
  by_hsn: GstHsnTotal[]
  total: GstStateTotal
}

/** What a shipment may move to from each status (mirrors logistics' domain). */
export const NEXT_SHIPMENT_STATUSES: Partial<Record<ShipmentStatus, ShipmentStatus[]>> = {
  created: ['picked_up', 'in_transit', 'failed'],
  picked_up: ['in_transit', 'out_for_delivery', 'failed'],
  in_transit: ['out_for_delivery', 'delivered', 'failed'],
  out_for_delivery: ['delivered', 'failed'],
  failed: ['in_transit', 'out_for_delivery', 'returned']
}

/** A store's courier API account, masked (Settings → Shipping providers). */
export interface CourierAccount {
  provider: 'bluedart' | 'shiprocket'
  login_id: string
  license_key_masked: string
  customer_code: string
  origin_area: string
  pickup: { name: string; address: string; city: string; pincode: string; phone: string }
  enabled: boolean
  base_url: string
  verified_at?: string
  updated_at: string
  /** empty when the store rides on the platform's developer app */
  api_key?: string
}

export interface BlueDartInput {
  login_id: string
  /** omit to keep the stored key */
  license_key?: string
  /** the store's own developer app; omit to use the platform's */
  api_key?: string
  /** omit to keep the stored secret */
  api_secret?: string
  customer_code?: string
  origin_area?: string
  pickup: CourierAccount['pickup']
  enabled?: boolean
  base_url?: string
}

/** A pickup address saved in the store's Shiprocket account; nickname names it there. */
export interface PickupLocation {
  nickname: string
  name: string
  address: string
  city: string
  pincode: string
  phone: string
}

/** One courier's live price for one order. */
export interface CourierOption {
  courier_id: number
  name: string
  /** everything the courier charges the store, the cash-on-delivery fee included */
  rate_minor: number
  cod_fee_minor: number
  /** charged as well if the parcel comes back; 0 = the courier did not say */
  rto_minor: number
  etd: string
  days: number
  rating: number
  surface: boolean
  recommended: boolean
}

/** One of the store's warehouses an order can leave from. */
export interface WarehouseQuote {
  id: string
  name: string
  /** the order's items are set aside here */
  holds: boolean
  /** items it has too few of; empty = it can send the whole order */
  missing: { title: string; need: number; available: number }[]
  /** its pickup address in Shiprocket; '' = none has its name or PIN code */
  pickup: string
  /** why this warehouse has no prices */
  error?: string
  /** cheapest first */
  options: CourierOption[]
}

export interface ShippingQuote {
  /** 0 = no weight known: ask for it, options is then empty */
  weight_grams: number
  weight_known: boolean
  box_known: boolean
  cod: boolean
  /** the pickup address's nickname */
  from: string
  /** cheapest first */
  options: CourierOption[]
  /** prices and stock per warehouse; absent when the store has no warehouse */
  warehouses?: WarehouseQuote[]
}

// Shipments (logistics service, shipping:* permissions). Creating one moves the order to SHIPPED;
// scans move it to OUT_FOR_DELIVERY / DELIVERED — the storefront order page shows them.
export function logisticsApi(http: HttpClient) {
  return {
    list: (tenantId: string) => http.request<{ shipments: Shipment[] }>('/v1/store/shipments', { tenantId }),
    get: (tenantId: string, id: string) => http.request<Shipment>(`/v1/store/shipments/${id}`, { tenantId }),
    /** Order must be CONFIRMED or PACKED. 409 duplicate_shipment if it already has one. eta is YYYY-MM-DD. */
    create: (tenantId: string, input: { order_id: string; courier: string; awb: string; eta?: string }) =>
      http.request<Shipment>('/v1/store/shipments', { method: 'POST', body: input, tenantId }),
    /** Live courier prices for an order from the store's Shiprocket account. Books nothing. 404 when not connected. */
    quote: (tenantId: string, orderId: string, weightGrams?: number) =>
      http.request<ShippingQuote>(`/v1/store/shipments/quote?order_id=${orderId}${weightGrams ? `&weight_grams=${weightGrams}` : ''}`, { tenantId }),
    /** Books the chosen courier: this charges the store's Shiprocket wallet. warehouse_id also sets the order's stock aside there. `warning` = booked, but something is left to do. */
    book: (tenantId: string, input: { order_id: string; courier_id: number; weight_grams: number; warehouse_id?: string }) =>
      http.request<Shipment & { warning?: string }>('/v1/store/shipments', { method: 'POST', body: input, tenantId }),
    /** Answers a failed delivery (Shiprocket shipments): another attempt on a day, or bring the parcel back. */
    redeliver: (tenantId: string, id: string, answer: { date: string; phone?: string } | { return: true }) =>
      http.request<void>(`/v1/store/shipments/${id}/redeliver`, { method: 'POST', body: answer, tenantId }),
    /**
     * Voids the waybill with the courier and cancels the shipment; the order goes back to PACKED so it
     * can be booked again. Only before pickup: 409 invalid_transition afterwards, 422 courier_rejected
     * when the courier refuses.
     */
    cancel: (tenantId: string, id: string, reason?: string) =>
      http.request<Shipment>(`/v1/store/shipments/${id}/cancel`, { method: 'POST', body: { reason }, tenantId }),
    /** Records a scan; only NEXT_SHIPMENT_STATUSES transitions. */
    track: (tenantId: string, id: string, status: ShipmentStatus, location?: string, note?: string) =>
      http.request<Shipment>(`/v1/store/shipments/${id}/status`, { method: 'PATCH', body: { status, location, note }, tenantId }),

    // Courier accounts (shipping:view / shipping:update). Saving Blue Dart logs in with the credentials
    // first: 422 courier_rejected when they're wrong, 502 courier_unavailable when it can't be reached.
    courierAccounts: (tenantId: string) => http.request<{ providers: CourierAccount[] }>(`/v1/tenants/${tenantId}/shipping-providers`, { tenantId }),
    saveBlueDart: (tenantId: string, input: BlueDartInput) =>
      http.request<CourierAccount>(`/v1/tenants/${tenantId}/shipping-providers/bluedart`, { method: 'PUT', body: input, tenantId }),
    /** Signs in to Shiprocket first: 422 courier_rejected when it refuses. Blank password keeps the stored one. */
    saveShiprocket: (tenantId: string, input: { email?: string; password?: string; pickup?: string; enabled?: boolean }) =>
      http.request<{ account: CourierAccount; pickups: PickupLocation[] }>(`/v1/tenants/${tenantId}/shipping-providers/shiprocket`, { method: 'PUT', body: input, tenantId }),
    deleteShiprocket: (tenantId: string) => http.request<void>(`/v1/tenants/${tenantId}/shipping-providers/shiprocket`, { method: 'DELETE', tenantId }),
    deleteBlueDart: (tenantId: string) => http.request<void>(`/v1/tenants/${tenantId}/shipping-providers/bluedart`, { method: 'DELETE', tenantId })
  }
}
