import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { json, makePerson, renderApp, signedInAs } from '../../testUtils'

// stories/s116-first-login-hints.md: a card of hints on Home, once for each status.

const base = {
  'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
  'GET /home-groups/group-1/location': () => json(200, { location: null, can_edit: false }),
}

function as(status: 'searcher' | 'verifier' | 'admin' | 'owner') {
  signedInAs(undefined, {
    ...base,
    'GET /me': () => json(200, makePerson({ status, requested_status: null })),
  })
}

afterEach(() => localStorage.clear())

describe('first-login hints', () => {
  it('shows the hints of the person’s status, and hides them for good when asked', async () => {
    const user = userEvent.setup({ delay: null })
    as('searcher')
    const view = renderApp('/member')
    expect(await screen.findByRole('heading', { name: /Getting started as a/ })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Got it, hide these hints' }))
    expect(screen.queryByRole('heading', { name: /Getting started/ })).toBeNull()
    view.unmount()
    as('searcher')
    renderApp('/member')
    expect(await screen.findByRole('heading', { name: /Welcome/ })).toBeVisible()
    expect(screen.queryByRole('heading', { name: /Getting started/ })).toBeNull()
  })

  it('shows them again for a new status', async () => {
    const user = userEvent.setup({ delay: null })
    as('searcher')
    const view = renderApp('/member')
    await user.click(await screen.findByRole('button', { name: 'Got it, hide these hints' }))
    view.unmount()
    as('verifier')
    renderApp('/member')
    const card = (await screen.findByRole('heading', { name: /Getting started as/ })).closest(
      'section',
    )!
    expect(card).toHaveTextContent('Join requests')
    expect(card).toHaveTextContent('Invite to my')
  })

  it('points the owner at their own tab and the admin tab', async () => {
    as('owner')
    renderApp('/member')
    const card = (
      await screen.findByRole('heading', { name: /Getting started as an Owner/ })
    ).closest('section')!
    expect(card).toHaveTextContent('Missing skills labels')
    expect(card).toHaveTextContent('you are also the')
  })
})
