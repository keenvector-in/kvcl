import type { Invoice, Order } from '../api/order';
import { GST_STATES } from '../api/tenant';
import { formatMinor } from '../lib/money';
import { code128Svg } from './code128';

// Printable invoice and parcel label, written into a tab of their own so that "Print" and "Save as
// PDF" are the browser's. Everything a shopper typed (name, address) goes through esc().

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const lines = (...parts: (string | undefined)[]) => parts.filter(Boolean).map((p) => esc(p).replace(/\n/g, '<br>')).join('<br>');
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const stateName = (code?: string) => GST_STATES.find((s) => s.code === code)?.name;
/** The order number people see everywhere: the first 8 characters. */
export const orderNumber = (id: string) => id.slice(0, 8).toUpperCase();

/** From "packed" on: the statuses order issues an invoice for. */
export const hasInvoice = (o: Pick<Order, 'status'>) =>
  ['PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED'].includes(o.status);

const address = (o: Order) => {
  const a = o.shipping_address;
  return lines(a.line1, a.line2, `${a.city}, ${a.state} ${a.pincode}`);
};

export function invoiceHtml(inv: Invoice): string {
  const { order: o, seller: s } = inv;
  const money = (n: number) => esc(formatMinor(n, o.currency));
  const taxed = o.tax_minor > 0;
  const split = o.lines.some((l) => l.cgst_minor || l.sgst_minor || l.igst_minor);
  const inter = o.lines.some((l) => l.igst_minor);
  const title = taxed && s.gstin ? 'Tax invoice' : s.gst_status === 'composition' ? 'Bill of supply' : 'Invoice';
  const taxHeads = !taxed ? [] : !split ? ['GST'] : inter ? ['IGST'] : ['CGST', 'SGST'];
  const taxOf = (l: { tax_minor: number; cgst_minor?: number; sgst_minor?: number; igst_minor?: number }) =>
    !taxed ? [] : !split ? [l.tax_minor] : inter ? [l.igst_minor ?? 0] : [l.cgst_minor ?? 0, l.sgst_minor ?? 0];
  const taxable = o.lines.reduce((n, l) => n + l.subtotal_minor - l.discount_minor, 0);
  const row = (label: string, value: string, cls = '') => `<tr class="${cls}"><th scope="row">${label}</th><td>${value}</td></tr>`;
  const orderTax = taxOf({ tax_minor: o.tax_minor, cgst_minor: o.cgst_minor, sgst_minor: o.sgst_minor, igst_minor: o.igst_minor });

  return `<main class="invoice">
  <header><div><h1>${esc(s.name)}</h1><p>${lines(s.legal_name && s.legal_name !== s.name ? s.legal_name : '', s.address, s.phone, s.email)}</p>${
    s.gstin ? `<p><b>GSTIN</b> ${esc(s.gstin)}</p>` : ''
  }</div>
  <div class="meta"><h2>${title}</h2><table>${row('Invoice no.', esc(inv.number))}${row('Invoice date', day(inv.issued_at))}${row('Order no.', `#${orderNumber(o.id)}`)}${row(
    'Order date',
    day(o.created_at)
  )}${row('Payment', o.payment_method === 'cod' ? 'Cash on delivery' : 'Paid online')}</table></div></header>
  <section class="to"><h3>Bill to and ship to</h3><p><b>${esc(o.shipping_address.name)}</b><br>${address(o)}<br>${esc(o.shipping_address.phone)}</p>${
    taxed && o.place_of_supply ? `<p><b>Place of supply</b> ${esc([stateName(o.place_of_supply), `(${o.place_of_supply})`].filter(Boolean).join(' '))}</p>` : ''
  }</section>
  <div class="scroll"><table class="items"><thead><tr><th>#</th><th>Item</th>${taxed ? '<th>HSN</th>' : ''}<th class="n">Qty</th><th class="n">Price</th><th class="n">Discount</th>${
    taxed ? `<th class="n">Taxable value</th><th class="n">GST rate</th>${taxHeads.map((h) => `<th class="n">${h}</th>`).join('')}` : ''
  }<th class="n">Total</th></tr></thead><tbody>${o.lines
    .map(
      (l, i) =>
        `<tr><td>${i + 1}</td><td>${esc(inv.titles[l.ref_id] || 'Item')}${l.return_status === 'returned' ? ' <i>(returned)</i>' : ''}</td>${
          taxed ? `<td>${esc(l.hsn || '—')}</td>` : ''
        }<td class="n">${l.qty}</td><td class="n">${money(l.unit_price_minor)}</td><td class="n">${l.discount_minor ? money(l.discount_minor) : '—'}</td>${
          taxed
            ? `<td class="n">${money(l.subtotal_minor - l.discount_minor)}</td><td class="n">${l.tax_rate_bps ? `${l.tax_rate_bps / 100}%` : '—'}</td>${taxOf(l)
                .map((t) => `<td class="n">${money(t)}</td>`)
                .join('')}`
            : ''
        }<td class="n">${money(l.line_total_minor)}</td></tr>`
    )
    .join('')}</tbody></table></div>
  <table class="totals">${row(taxed ? 'Taxable value' : 'Items', money(taxable))}${taxHeads.map((h, i) => row(h, money(orderTax[i]))).join('')}${row(
    o.cod_fee_minor ? `Delivery (${money(o.cod_fee_minor)} cash on delivery fee included)` : 'Delivery',
    o.shipping_minor ? money(o.shipping_minor) : 'Free'
  )}${row('Total', money(o.total_minor), 'grand')}${o.refund_minor ? row('Refunded', money(o.refund_minor)) : ''}</table>
  <footer>${s.gst_status === 'composition' ? '<p>Composition taxable person, not eligible to collect tax on supplies.</p>' : ''}<div class="sign">For ${esc(
    s.legal_name || s.name
  )}<span>Authorised signatory</span></div></footer></main>`;
}

/** 4 × 6 inch parcel label: where it goes, what to collect, and barcodes for the courier and the store. */
export function labelHtml(inv: Invoice): string {
  const { order: o, seller: s } = inv;
  const a = o.shipping_address;
  const ship = o.shipment && o.shipment.status !== 'cancelled' ? o.shipment : undefined;
  const cod = o.payment_method === 'cod';
  const units = o.lines.reduce((n, l) => n + l.qty, 0);
  const shown = o.lines.slice(0, 4);
  return `<main class="label">
  <section class="to"><h3>Ship to</h3><p class="name">${esc(a.name)}</p><p>${lines(a.line1, a.line2, `${a.city}, ${a.state}`)}</p><p class="pin">${esc(a.pincode)}</p><p>Phone ${esc(a.phone)}</p></section>
  <section class="pay ${cod ? 'cod' : ''}">${cod ? `<b>COLLECT CASH</b><b>${esc(formatMinor(o.total_minor, o.currency))}</b>` : '<b>PREPAID</b><span>Do not collect money</span>'}</section>
  ${ship ? `<section class="code"><p><b>${esc(ship.courier)}</b> · AWB ${esc(ship.awb)}</p>${code128Svg(ship.awb)}</section>` : ''}
  <section class="code small"><p>Order #${orderNumber(o.id)} · ${day(o.created_at)}</p>${code128Svg(orderNumber(o.id))}<p>Invoice ${esc(inv.number)}</p></section>
  <section><p>${shown.map((l) => `${l.qty} × ${esc(inv.titles[l.ref_id] || 'Item')}`).join('<br>')}${
    o.lines.length > shown.length ? `<br>and ${o.lines.length - shown.length} more` : ''
  }</p><p><b>${units} item${units === 1 ? '' : 's'} in total</b></p></section>
  <section class="from"><h3>From (if undelivered, return to)</h3><p><b>${esc(s.name)}</b><br>${lines(s.address, s.phone)}${s.gstin ? `<br>GSTIN ${esc(s.gstin)}` : ''}</p></section>
</main>`;
}

const BASE = `*{box-sizing:border-box}body{margin:0;background:#eef0f3;color:#111;font:13px/1.45 system-ui,"Segoe UI",Roboto,sans-serif}
h1,h2,h3,p{margin:0}table{border-collapse:collapse}th{text-align:left;font-weight:600}.n{text-align:right;font-variant-numeric:tabular-nums}
.bar{position:sticky;top:0;display:flex;gap:10px;align-items:center;justify-content:center;padding:12px;background:#fff;border-bottom:1px solid #d9dde3}
.bar button{font:600 15px system-ui,sans-serif;min-height:44px;padding:0 22px;border:0;border-radius:8px;background:#111;color:#fff;cursor:pointer}
.bar button:focus-visible{outline:3px solid #7aa7ff;outline-offset:2px}.msg{padding:48px 20px;text-align:center}
main{background:#fff;margin:20px auto}@media print{.bar{display:none}body{background:#fff}main{margin:0 auto}}`;
const INVOICE_CSS = `@page{size:A4;margin:12mm}.invoice{max-width:800px;padding:32px}.invoice header{display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px;padding-bottom:18px;border-bottom:2px solid #111}
h1{font-size:22px}h2{font-size:18px;margin-bottom:6px}h3{font-size:12px;color:#555;margin-bottom:4px}.meta th{padding-right:16px;color:#555;font-weight:500}.to{padding:18px 0}.to p+p{margin-top:6px}
.items{width:100%}.items th{border-bottom:1px solid #111;padding:7px 6px;font-size:12px;vertical-align:bottom}.items td{border-bottom:1px solid #ddd;padding:8px 6px;vertical-align:top}.items tr{break-inside:avoid}
.totals{margin:16px 0 0 auto;min-width:260px}.totals th{font-weight:500;padding:4px 24px 4px 6px}.totals td{text-align:right;font-variant-numeric:tabular-nums;padding:4px 6px}.grand th,.grand td{border-top:2px solid #111;font-weight:700;font-size:16px}
footer{margin-top:36px}.sign{margin-top:12px;margin-left:auto;width:240px;text-align:center}.sign span{display:block;margin-top:46px;border-top:1px solid #111;padding-top:4px}
@media screen{.scroll{overflow-x:auto}}@media screen and (max-width:600px){.invoice{margin:0;padding:18px}}@media print{.invoice{padding:0;max-width:none}}`;
const LABEL_CSS = `@page{size:4in 6in;margin:0}.label{width:4in;min-height:6in;padding:.12in;font-size:11px;line-height:1.35}.label section{border:1px solid #111;border-bottom:0;padding:.07in .1in}.label section:last-child{border-bottom:1px solid #111}
h3{font-size:10px;font-weight:600}.name{font-size:15px;font-weight:700}.pin{font-size:20px;font-weight:800;letter-spacing:1px}.pay{display:flex;justify-content:space-between;align-items:center;font-size:15px}.pay.cod{background:#111;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.code{text-align:center}.code svg{display:block;width:100%;height:.62in;margin:3px 0}.code.small svg{width:70%;margin:3px auto;height:.36in}`;

const pageHtml = (kind: 'invoice' | 'label', title: string, body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${BASE}${
    kind === 'label' ? LABEL_CSS : INVOICE_CSS
  }</style></head><body>${body}</body></html>`;

/** The invoice as a whole page without buttons, for a print screen that isn't the browser's (the store app). */
export const invoicePage = (inv: Invoice) => pageHtml('invoice', `Invoice ${inv.number}`, invoiceHtml(inv));

/**
 * Opens the document in a new tab with a Print button. Call it straight from the click: the tab must
 * open before the invoice is fetched, or the browser blocks it as a pop-up. Rejects when it can't.
 */
export async function openDocument(kind: 'invoice' | 'label', load: () => Promise<Invoice>): Promise<void> {
  const w = window.open('', '_blank');
  if (!w) throw new Error('Your browser blocked the new tab. Allow pop-ups for this site and try again.');
  const page = (title: string, body: string) => {
    w.document.open();
    w.document.write(pageHtml(kind, title, body));
    w.document.close();
  };
  page('Loading…', '<p class="msg" role="status">Loading…</p>');
  try {
    const inv = await load();
    const name = kind === 'label' ? `Label ${orderNumber(inv.order.id)}` : `Invoice ${inv.number}`;
    page(name, `<div class="bar"><button type="button">${kind === 'label' ? 'Print label' : 'Print or save as PDF'}</button></div>${kind === 'label' ? labelHtml(inv) : invoiceHtml(inv)}`);
    w.document.querySelector('button')?.addEventListener('click', () => w.print());
  } catch (err) {
    w.close();
    throw err;
  }
}
