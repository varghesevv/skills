import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { json, mockApi } from '../../testUtils'
import { useAreaFromPin } from './Volunteer'

const AT = 'GET /communities/at?lat=25.22&lng=55.42'

describe('the area from a dropped pin', () => {
  it('fills an empty area with the community the pin falls in', async () => {
    mockApi({ [AT]: () => json(200, { community: 'Mirdif' }) })
    const fill = vi.fn()
    const { result } = renderHook(() => useAreaFromPin())
    result.current({ lat: 25.22, lng: 55.42 }, '', '', fill)
    await waitFor(() => expect(fill).toHaveBeenCalledWith('Mirdif'))
  })

  it('replaces an area the last pin filled in', async () => {
    mockApi({ [AT]: () => json(200, { community: 'Mirdif' }) })
    const fill = vi.fn()
    const { result } = renderHook(() => useAreaFromPin())
    result.current({ lat: 25.22, lng: 55.42 }, 'Naif', 'Naif', fill)
    await waitFor(() => expect(fill).toHaveBeenCalledWith('Mirdif'))
  })

  it('keeps an area the person typed, and asks nothing', () => {
    const api = mockApi({})
    const fill = vi.fn()
    const { result } = renderHook(() => useAreaFromPin())
    result.current({ lat: 25.22, lng: 55.42 }, 'Near the park', 'Naif', fill)
    expect(api.calls).toHaveLength(0)
    expect(fill).not.toHaveBeenCalled()
  })

  it('leaves the area alone where the pin is in no known community', async () => {
    const api = mockApi({ [AT]: () => json(200, { community: null }) })
    const fill = vi.fn()
    const { result } = renderHook(() => useAreaFromPin())
    result.current({ lat: 25.22, lng: 55.42 }, '', '', fill)
    await waitFor(() => expect(api.calls).toHaveLength(1))
    expect(fill).not.toHaveBeenCalled()
  })
})
