import { describe, expect, it } from 'vitest'
import { hsnRatesOn, type HsnCode, type HsnRate } from './pricing'

const r = (id: string, rate_bps: number, effective_from: string, band: Partial<HsnRate> = {}): HsnRate =>
  ({ id, code: '6109', rate_bps, effective_from, notification: '', created_by: '', created_at: '', ...band })

describe('hsnRatesOn', () => {
  const code: HsnCode = {
    code: '6109', kind: 'goods', description: '', uqc: 'NOS', updated_at: '',
    rates: [r('old', 1200, '2017-07-01'), r('lo', 500, '2025-09-22', { max_unit_price_minor: 250000 }), r('hi', 1800, '2025-09-22', { min_unit_price_minor: 250000 }), r('lo2', 600, '2025-09-22', { max_unit_price_minor: 250000 }), r('future', 2800, '2030-01-01')]
  }
  it('takes every band of the latest date, newest row per band', () => {
    expect(hsnRatesOn(code, '2026-12-23').map((x) => x.id).sort()).toEqual(['hi', 'lo2'])
  })
  it('older day sees the old rate; before any rate, nothing', () => {
    expect(hsnRatesOn(code, '2020-01-01').map((x) => x.id)).toEqual(['old'])
    expect(hsnRatesOn(code, '2010-01-01')).toEqual([])
  })
})
