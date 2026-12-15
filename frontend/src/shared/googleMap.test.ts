import { describe, expect, it } from 'vitest'

import { mapEmbedUrl, mapLink, mapQuery, placeName } from './googleMap'

describe('the small Google map of a group', () => {
  it('looks up an address as it is written', () => {
    expect(mapQuery('  Al Rigga Road, Deira ')).toBe('Al Rigga Road, Deira')
    expect(mapEmbedUrl('Deira, Dubai')).toBe(
      'https://maps.google.com/maps?q=Deira%2C%20Dubai&z=15&output=embed',
    )
  })

  it('takes the coordinates, the search or the place out of a Maps link', () => {
    expect(mapQuery('https://www.google.com/maps/place/Deira/@25.27,55.31,15z')).toBe('25.27,55.31')
    expect(mapQuery('https://www.google.com/maps/search/?api=1&query=Gold+Souk')).toBe('Gold Souk')
    expect(mapQuery('https://www.google.com/maps/place/Gold+Souk/data=x')).toBe('Gold Souk')
  })

  it('opens a Maps link as given, and anything else as a search', () => {
    expect(mapLink('https://maps.app.goo.gl/abc123')).toBe('https://maps.app.goo.gl/abc123')
    expect(mapLink('Deira')).toBe('https://www.google.com/maps/search/?api=1&query=Deira')
    expect(mapLink('https://evil.example/maps')).toBe(
      'https://www.google.com/maps/search/?api=1&query=https%3A%2F%2Fevil.example%2Fmaps',
    )
  })
  it('names the place when it can', () => {
    expect(placeName('https://www.google.com/maps/place/Deira,+Dubai/@25.27,55.30,14z')).toBe(
      'Deira, Dubai',
    )
    expect(placeName('https://www.google.com/maps/@25.27,55.30,14z')).toBeNull()
    expect(placeName('https://www.google.com/maps/place/Deira,+Dubai/data=x')).toBe('Deira, Dubai')
    expect(placeName('Al Rigga Road, Deira')).toBe('Al Rigga Road, Deira')
    expect(placeName('https://maps.app.goo.gl/abc123')).toBeNull()
  })
})
