import { afterEach, describe, expect, it, vi } from 'vitest'

import { coordinatesOf, geocode } from './geocode'

afterEach(() => vi.unstubAllGlobals())

describe('placing a group on the map', () => {
  it('reads coordinates from the text or a Maps link', () => {
    expect(coordinatesOf('25.27, 55.31')).toEqual({ lat: 25.27, lng: 55.31 })
    expect(coordinatesOf('https://www.google.com/maps/place/Deira/@25.2711,55.3075,14z')).toEqual({
      lat: 25.2711,
      lng: 55.3075,
    })
    expect(coordinatesOf('Peninsula One, Business Bay')).toBeNull()
    expect(coordinatesOf('99,200')).toBeNull()
  })

  it('looks a place up on OpenStreetMap', async () => {
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify([{ lat: '25.18', lon: '55.27' }])),
    )
    vi.stubGlobal('fetch', fetchMock)
    expect(await geocode('https://www.google.com/maps/place/Peninsula+One,+Business+Bay')).toEqual({
      lat: 25.18,
      lng: 55.27,
    })
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe(
      'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=Peninsula%20One%2C%20Business%20Bay',
    )
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('[]')),
    )
    expect(await geocode('Nowhere at all')).toBeNull()
  })
})
