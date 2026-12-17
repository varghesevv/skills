import { describe, expect, it } from 'vitest'

import {
  EMPTY_FILTERS,
  activeFilterCount,
  apiQuery,
  pageFromParams,
  paramsFromValues,
  validateFilters,
  valuesFromParams,
} from './searchParams'

describe('search parameters', () => {
  it('writes only what differs from the defaults', () => {
    expect(paramsFromValues(EMPTY_FILTERS).toString()).toBe('')
    const params = paramsFromValues({
      ...EMPTY_FILTERS,
      skills: ['plumbing', 'carpentry'],
      skillMatch: 'all',
      skillLevel: 'High',
      maxRate: '60',
      currency: 'aed',
      negotiable: true,
      minRating: '7',
      sort: 'rate',
    })
    expect(params.getAll('skill')).toEqual(['plumbing', 'carpentry'])
    expect(params.get('skill_match')).toBe('all')
    expect(params.get('skill_level')).toBe('High')
    expect(params.get('currency')).toBe('AED')
    expect(params.get('negotiable')).toBe('true')
    expect(params.get('sort')).toBe('rate')
  })

  it('does not send skill_match=all for a single skill', () => {
    const params = paramsFromValues({ ...EMPTY_FILTERS, skills: ['plumbing'], skillMatch: 'all' })
    expect(params.has('skill_match')).toBe(false)
  })

  it('round-trips through the address bar, including dates', () => {
    const values = {
      ...EMPTY_FILTERS,
      languages: ['English'],
      timings: ['weekends'],
      availableFrom: '2026-12-01T09:00',
      availableTo: '2026-12-03T18:00',
    }
    const again = valuesFromParams(new URLSearchParams(paramsFromValues(values).toString()))
    expect(again).toEqual(values)
  })

  it('sends a pin with its radius, and round-trips it', () => {
    const values = { ...EMPTY_FILTERS, nearLat: '25.08', nearLng: '55.14', radiusKm: '15' }
    const params = paramsFromValues({ ...values, sort: 'distance' })
    expect(params.toString()).toBe('near_lat=25.08&near_lng=55.14&radius_km=15&sort=distance')
    expect(valuesFromParams(params)).toEqual({ ...values, sort: 'distance' })
    expect(activeFilterCount(values)).toBe(1)
  })

  it('drops nearest first without a pin, and a pin it cannot read', () => {
    expect(paramsFromValues({ ...EMPTY_FILTERS, sort: 'distance' }).toString()).toBe('')
    const bad = valuesFromParams(new URLSearchParams('near_lat=abc&near_lng=55&radius_km=5'))
    expect([bad.nearLat, bad.nearLng]).toEqual(['', ''])
  })

  it('wants a radius from 1 to 500 km once there is a pin', () => {
    const pin = { ...EMPTY_FILTERS, nearLat: '25', nearLng: '55' }
    expect(validateFilters({ ...pin, radiusKm: '0' })).toHaveProperty('radiusKm')
    expect(validateFilters({ ...pin, radiusKm: '501' })).toHaveProperty('radiusKm')
    expect(validateFilters({ ...pin, radiusKm: 'far' })).toHaveProperty('radiusKm')
    expect(validateFilters({ ...pin, radiusKm: '25' })).toEqual({})
    expect(validateFilters({ ...EMPTY_FILTERS, radiusKm: 'far' })).toEqual({})
  })

  it('ignores a sort it does not know', () => {
    expect(valuesFromParams(new URLSearchParams('sort=oldest')).sort).toBe('newest')
  })

  it('checks the same rules as the API', () => {
    // A highest rate needs no currency: every price is in the currency of Skills.
    expect(validateFilters({ ...EMPTY_FILTERS, maxRate: '50' })).toEqual({})
    expect(validateFilters({ ...EMPTY_FILTERS, maxRate: 'abc' })).toHaveProperty('maxRate')
    const onlyFrom = validateFilters({ ...EMPTY_FILTERS, availableFrom: '2026-12-01T09:00' })
    expect(onlyFrom).toHaveProperty('availableTo')
    const backwards = validateFilters({
      ...EMPTY_FILTERS,
      availableFrom: '2026-12-03T09:00',
      availableTo: '2026-12-01T09:00',
    })
    expect(backwards).toHaveProperty('availableTo')
  })

  it('adds paging and counts active filters', () => {
    const query = new URLSearchParams(apiQuery(new URLSearchParams('skill=x'), 3, 12))
    expect(query.get('page')).toBe('3')
    expect(query.get('page_size')).toBe('12')
    expect(query.get('skill')).toBe('x')
    expect(pageFromParams(new URLSearchParams('page=0'))).toBe(1)
    expect(pageFromParams(new URLSearchParams('page=4'))).toBe(4)
    expect(activeFilterCount({ ...EMPTY_FILTERS, skills: ['a', 'b'], negotiable: true })).toBe(1)
  })
})
