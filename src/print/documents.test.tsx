import { describe, expect, it } from 'vitest';
import type { Invoice } from '../api/order';
import { code128Svg, code128Widths } from './code128';
import { hasInvoice, invoiceHtml, invoicePage, labelHtml } from './documents';

const line = (over = {}) => ({
  id: 1, kind: 'product', ref_id: 'sku-1', qty: 1, unit_price_minor: 79900, subtotal_minor: 79900, discount_minor: 0, tax_minor: 14382,
  line_total_minor: 94282, offers: [], returnable: true, return_days: 7, warranty_months: 0, return_status: '',
  hsn: '4203', tax_rate_bps: 1800, cgst_minor: 7191, sgst_minor: 7191, igst_minor: 0, ...over,
});
const invoice = (order = {}, seller = {}) =>
  ({
    number: 'INV/26-27/00007', issued_at: '2026-12-25T00:00:00Z', titles: { 'sku-1': 'Braided Leather Belt' },
    seller: { name: 'Test Shop', legal_name: 'Test Traders', gst_status: 'registered', gstin: '24AAAAA0000A1Z5', state_code: '24', address: '1 Road\nDahod', phone: '1', email: '', ...seller },
    order: {
      id: 'ed5c7e6b-0000-0000-0000-000000000000', status: 'SHIPPED', currency: 'INR', created_at: '2026-12-24T00:00:00Z', payment_method: 'cod', place_of_supply: '24',
      shipping_address: { name: 'Asha', phone: '9000000000', line1: '2 Lane', line2: '', city: 'Surat', state: 'Gujarat', pincode: '395001' },
      lines: [line()], tax_minor: 14382, cgst_minor: 7191, sgst_minor: 7191, igst_minor: 0, shipping_minor: 0, total_minor: 94282, refund_minor: 0, ...order,
    },
  }) as unknown as Invoice;

describe('code128', () => {
  it('encodes the published example with its check symbol', () => {
    // "PJJ123C" in set B has check value 55 (Wikipedia, Code 128): start 104, 48 42 42 17 18 19 35, check, stop
    const w = code128Widths('PJJ123C').join('');
    expect(w.startsWith('211214')).toBe(true);
    expect(w.endsWith('2331112')).toBe(true);
    // 9 symbols of 11 modules, then the 13-module stop
    expect([...w].reduce((n, d) => n + Number(d), 0)).toBe(9 * 11 + 13);
  });
  it('drops what the symbology cannot hold instead of failing', () => {
    expect(code128Widths('A₹B')).toEqual(code128Widths('AB'));
    expect(code128Svg('AB')).toContain('<svg');
  });
});

describe('invoice', () => {
  it('shows the saved amounts and splits GST inside the state', () => {
    const h = invoiceHtml(invoice());
    for (const s of ['Tax invoice', 'INV/26-27/00007', '24AAAAA0000A1Z5', 'Braided Leather Belt', '4203', '18%', '₹799', '₹71.91', '₹942.82', 'Gujarat (24)', 'CGST', 'SGST'])
      expect(h).toContain(s);
    expect(h).not.toContain('IGST');
  });
  it('shows IGST to another state, and plain GST where no split was saved', () => {
    const igst = invoiceHtml(invoice({ lines: [line({ cgst_minor: 0, sgst_minor: 0, igst_minor: 14382 })], cgst_minor: 0, sgst_minor: 0, igst_minor: 14382 }));
    expect(igst).toContain('IGST');
    expect(igst).not.toContain('CGST');
    const old = invoiceHtml(invoice({ lines: [line({ hsn: '', tax_rate_bps: 0, cgst_minor: 0, sgst_minor: 0 })], cgst_minor: 0, sgst_minor: 0 }));
    expect(old).toContain('<th scope="row">GST</th><td>₹143.82</td>');
  });
  it('is not a tax invoice when no GST was charged', () => {
    const none = { lines: [line({ tax_minor: 0, line_total_minor: 79900 })], tax_minor: 0, total_minor: 79900 };
    expect(invoiceHtml(invoice(none, { gst_status: 'unregistered', gstin: '' }))).toContain('<h2>Invoice</h2>');
    expect(invoiceHtml(invoice(none, { gst_status: 'composition' }))).toContain('<h2>Bill of supply</h2>');
  });
  it('never runs what a shopper typed', () => {
    const evil = { shipping_address: { name: '<img src=x onerror=alert(1)>', phone: '"', line1: '<script>', line2: '', city: '', state: '', pincode: '' } };
    for (const h of [invoiceHtml(invoice(evil)), labelHtml(invoice(evil))]) expect(h).not.toMatch(/<img|<script/);
  });
  it('is offered from packed on', () => {
    expect(hasInvoice({ status: 'PACKED' })).toBe(true);
    expect(hasInvoice({ status: 'CONFIRMED' })).toBe(false);
    expect(hasInvoice({ status: 'CANCELLED' })).toBe(false);
  });
});

describe('label', () => {
  const ship = { shipment: { courier: 'Delhivery', awb: 'DL123456789', status: 'created' } };
  it('tells the courier what to collect and where to go', () => {
    const h = labelHtml(invoice(ship));
    for (const s of ['COLLECT CASH', '₹942.82', '395001', 'AWB DL123456789', 'ED5C7E6B', '1 × Braided Leather Belt']) expect(h).toContain(s);
    expect(h.match(/<svg/g)).toHaveLength(2);
  });
  it('asks for no money on a paid order, and has no courier code without a shipment', () => {
    const h = labelHtml(invoice({ payment_method: 'online' }));
    expect(h).toContain('PREPAID');
    expect(h).not.toContain('COLLECT');
    expect(h.match(/<svg/g)).toHaveLength(1);
  });
});

describe('invoicePage', () => {
  it('is a whole page with its styles, the title escaped, and no button', () => {
    const inv = invoice();
    inv.number = '<b>7';
    const html = invoicePage(inv);
    expect(html).toMatch(/^<!doctype html>.*@page\{size:A4/s);
    expect(html).toContain('<title>Invoice &#60;b&#62;7</title>');
    expect(html).toContain('Braided Leather Belt');
    expect(html).not.toContain('<button');
  });
});
