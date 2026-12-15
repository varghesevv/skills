import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { apiError, json, makePerson, renderApp, signedInAs } from '../../../testUtils'

// A made-up vouch link for the page to show.
const LINK = `tok-${Math.random().toString(36).slice(2)}`

const LIST = 'GET /placements?limit=50&offset=0'
const NOTES = 'GET /me/notifications?limit=50'
const quiet = { [NOTES]: () => json(200, { items: [], total: 0, unread_count: 0 }) }
const leader = () => makePerson({ status: 'verifier', full_name: 'Lena Leader' })

const WENDY = {
  id: 'p9',
  full_name: 'Wendy Waiting',
  area: 'Jumeirah 1, near Mercato',
  introduction: 'New in Dubai, at the church on Sundays.',
  requested_status: 'provider',
  created_at: '2026-12-10T08:00:00Z',
}

describe('people to place', () => {
  it('shows who waits, with their area and introduction, and takes them into my group', async () => {
    const user = userEvent.setup({ delay: null })
    let waiting = [WENDY]
    const api = signedInAs(leader(), {
      ...quiet,
      [LIST]: () => json(200, { items: waiting, total: waiting.length }),
      'POST /placements/p9/take': () => {
        waiting = []
        return json(200, { id: 'p9', home_group: 'group-1' })
      },
    })
    renderApp('/member/to-place')
    const row = (await screen.findByRole('heading', { name: 'Wendy Waiting' })).closest('li')!
    expect(within(row).getByText(/Lives in Jumeirah 1, near Mercato/)).toBeVisible()
    expect(
      within(row).getByRole('blockquote', { name: 'How Wendy Waiting introduced themselves' }),
    ).toHaveTextContent('New in Dubai')
    await user.click(
      within(row).getByRole('button', { name: 'Take Wendy Waiting into my home group' }),
    )
    expect(
      await screen.findByText('Wendy Waiting is now an applicant in your home group.'),
    ).toBeVisible()
    expect(api.count('POST /placements/p9/take')).toBe(1)
    expect(await screen.findByText('Nobody is waiting to be placed.')).toBeVisible()
  })

  it('says so when another leader took them first', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(leader(), {
      ...quiet,
      [LIST]: () => json(200, { items: [WENDY], total: 1 }),
      'POST /placements/p9/take': () => apiError(409, 'not_waiting'),
    })
    renderApp('/member/to-place')
    await user.click(
      await screen.findByRole('button', { name: 'Take Wendy Waiting into my home group' }),
    )
    expect(await screen.findByText(/Someone else placed this person a moment ago/)).toBeVisible()
  })

  it('is on the Leader tab of someone who leads a group', async () => {
    signedInAs(leader(), { ...quiet, [LIST]: () => json(200, { items: [], total: 0 }) })
    renderApp('/member/leader')
    expect(await screen.findByRole('button', { name: 'To place' })).toBeVisible()
  })
})

describe('an applicant waiting to be placed', () => {
  it('sees that the leaders will place them, and the area they gave', async () => {
    signedInAs(
      makePerson({ home_group: null, leader: null, placement_area: 'Jumeirah 1, near Mercato' }),
      {
        ...quiet,
        'GET /me/vouch-link': () => json(200, { token: LINK }),
        'GET /me/vouches': () => json(200, { items: [] }),
        'GET /churches': () => json(200, { items: [{ id: 'church-1', name: 'Grace Church' }] }),
        'GET /churches/church-1/home-groups': () => json(200, { items: [] }),
      },
    )
    renderApp('/member')
    expect(await screen.findByText(/You asked to be placed in a home group/)).toBeVisible()
    expect(screen.getByText(/\(Jumeirah 1, near Mercato\)/)).toBeVisible()
    renderApp('/member/account')
    expect(await screen.findByText('Waiting to be placed')).toBeVisible()
  })
})
