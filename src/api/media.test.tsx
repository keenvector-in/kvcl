import { expect, test } from 'vitest'
import { mediaSrcSet, type MediaAsset } from './media'

const asset = (width: number, height: number) => ({ width, height, urls: { thumb: 't', card: 'c', full: 'f' } }) as MediaAsset

test('srcset states each rendition’s real width', () => {
  expect(mediaSrcSet(asset(1600, 1200))).toBe('t 200w, c 600w, f 1600w')
  expect(mediaSrcSet(asset(2000, 4000))).toBe('t 100w, c 300w, f 800w') // the longest edge is the height
  expect(mediaSrcSet(asset(400, 800))).toBe('t 100w, c 300w, f 400w') // never larger than the original
  expect(mediaSrcSet(asset(0, 0))).toBe('t 200w, c 600w, f 1600w') // size unknown
})
