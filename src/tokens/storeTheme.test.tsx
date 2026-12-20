import { describe, expect, it } from 'vitest'
import { THEME_PRESETS, contrast, isValidTheme, storeFontHref, themeVariables } from './storeTheme'

describe('themeVariables', () => {
  it('keeps button text readable over every stop of every preset gradient', () => {
    for (const p of THEME_PRESETS) {
      const v = themeVariables({ primary: p.primary, secondary: p.secondary, accent: p.accent })!
      for (const stop of ['--kv-gradient-from', '--kv-gradient-via', '--kv-gradient-to']) {
        expect(contrast(v['--kv-on-brand'], v[stop]), `${p.name} ${stop}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('puts dark text on a yellow accent', () => {
    const v = themeVariables({ primary: '#9333EA', secondary: '#14B8A6', accent: '#FACC15' })!
    expect(v['--kv-on-warm']).toBe('#141428')
    expect(v['--kv-on-brand']).toBe('#ffffff')
    expect(contrast(v['--kv-on-warm'], '#FACC15')).toBeGreaterThanOrEqual(4.5)
  })
})

describe('heading font (P12)', () => {
  const base = { primary: '#5B3DF5', secondary: '#0FB5A6', accent: '#FF7A2F' }
  it('re-points the display font for a known face and loads its stylesheet', () => {
    const vars = themeVariables({ ...base, font: 'serif' })!
    expect(vars['--kv-font-display']).toContain('Fraunces')
    expect(vars['--font-display']).toBe(vars['--kv-font-display'])
    expect(storeFontHref({ ...base, font: 'serif' })).toContain('Fraunces')
  })
  it('leaves the template font alone when none is picked', () => {
    expect(themeVariables(base)!['--kv-font-display']).toBeUndefined()
    expect(storeFontHref(base)).toBeNull()
  })
  it('rejects an unknown face', () => {
    expect(isValidTheme({ ...base, font: 'comic' as never })).toBe(false)
  })
})
