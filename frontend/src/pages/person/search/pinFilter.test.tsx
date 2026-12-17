import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { json, makePerson as makeMeAsPerson, renderApp, signedInAs } from '../../../testUtils'
import { ALL_LABELS } from '../provider/testData'
import { makeResult, page } from './testData'

// Story S112: a pin and a radius on Find freelancers. The real map needs a browser, so it is
// replaced by a button that drops the pin where a click on the map would (to more than 6
// decimal places, which the search rounds away).
vi.mock('../../../shared/PinMap', () => ({
  PinMap: ({
    onChange,
    label,
  }: {
    onChange?: (pin: { lat: number; lng: number }) => void
    label: string
  }) => (
    <button type="button" onClick={() => onChange?.({ lat: 25.0805004, lng: 55.1403004 })}>
      {label}
    </button>
  ),
}))

const ME_ID = '99999999-9999-9999-9999-999999999999'
const BASE = 'GET /search/freelancers?page=1&page_size=12'
const PIN = 'near_lat=25.0805&near_lng=55.1403'
const NEAR = `GET /search/freelancers?${PIN}&radius_km=10&sort=distance&page=1&page_size=12`
const NEAR_25 = `GET /search/freelancers?${PIN}&radius_km=25&sort=distance&page=1&page_size=12`
const ui = () => userEvent.setup({ delay: null })

function desktop() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

function asMember(routes: Parameters<typeof signedInAs>[1]) {
  return signedInAs(undefined, {
    'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
    'GET /me': () => json(200, makeMeAsPerson({ status: 'searcher', id: ME_ID })),
    'GET /labels': () => json(200, ALL_LABELS),
    'GET /churches': () => json(200, { items: [] }),
    ...routes,
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('a pin on Find freelancers', () => {
  it('searches nearest first within 10 km once dropped, and shows how far each provider is', async () => {
    desktop()
    const user = ui()
    const api = asMember({
      [BASE]: () => json(200, page([makeResult()])),
      [NEAR]: () => json(200, page([makeResult({ distance_km: 3 })])),
    })
    renderApp('/member/search')
    await screen.findByText('1 freelancer(s) found')
    expect(screen.queryByText(/km away/)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Map. Click or tap to place the pin.' }))

    await waitFor(() => expect(api.count(NEAR)).toBe(1))
    expect(await screen.findByText('About 3 km away')).toBeInTheDocument()
    expect(screen.getByText('Within 10 km of the pin')).toBeInTheDocument()
    expect(screen.getByLabelText('Within')).toHaveAttribute('aria-valuetext', '10 km')
  })

  it('searches again when the slider moves to another distance', async () => {
    desktop()
    const user = ui()
    const api = asMember({
      [BASE]: () => json(200, page([])),
      [NEAR]: () => json(200, page([])),
      [NEAR_25]: () => json(200, page([])),
    })
    renderApp('/member/search')
    await user.click(
      await screen.findByRole('button', { name: 'Map. Click or tap to place the pin.' }),
    )
    await waitFor(() => expect(api.count(NEAR)).toBe(1))

    // Story S115: a slider that stops at 5, 10, 25, 50 and 100 km.
    const radius = screen.getByLabelText('Within')
    expect(radius).toHaveAttribute('type', 'range')
    expect(radius).toHaveAttribute('aria-valuetext', '10 km')
    fireEvent.change(radius, { target: { value: '2' } })
    expect(radius).toHaveAttribute('aria-valuetext', '25 km')
    await waitFor(() => expect(api.count(NEAR_25)).toBe(1))
  })

  it('goes back to newest first, with no distance, once the pin is removed', async () => {
    desktop()
    const user = ui()
    const api = asMember({
      [BASE]: () => json(200, page([makeResult()])),
      [NEAR]: () => json(200, page([makeResult({ distance_km: 3 })])),
    })
    renderApp(`/member/search?${PIN}&radius_km=10&sort=distance`)
    expect(await screen.findByText('About 3 km away')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove pin' }))

    await waitFor(() => expect(api.count(BASE)).toBe(1))
    await waitFor(() => expect(screen.queryByText(/km away/)).toBeNull())
    expect(screen.queryByText('Within 10 km of the pin')).toBeNull()
    expect(screen.queryByLabelText('Within')).toBeNull()
  })
})
