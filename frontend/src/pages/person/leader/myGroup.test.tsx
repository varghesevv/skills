import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { apiError, json, makePerson, mockApi, renderApp, signedInAs } from '../../../testUtils'

const GROUPS = 'GET /churches/church-1/home-groups'
const quiet = {
  'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
  'GET /step-down-requests/mine': () => json(200, { request: null }),
}
const TWO = () =>
  json(200, {
    items: [
      { id: 'group-1', name: 'Riverside', leader_name: 'Lena Leader' },
      { id: 'g2', name: 'Harbour', leader_name: 'Hal Harbour' },
    ],
  })
const lead = (
  status = 'verifier',
  me = () =>
    makePerson({
      status: status as 'verifier',
      full_name: 'Lena Leader',
      leader: { name: 'Lena Leader' },
    }),
) => ({
  ...quiet,
  'GET /me': () => json(200, me()),
  [GROUPS]: TWO,
  'GET /home-groups/group-1/location': () => json(200, { location: null, can_edit: true }),
})
const CLOSED = {
  closed_group: { id: 'group-1', name: 'Riverside' },
  joined_group: { id: 'g2', name: 'Harbour' },
  status: 'provider',
}

describe('close my group', () => {
  it('asks first, closes it, and shows the outcome on the home of the person they became', async () => {
    const user = userEvent.setup({ delay: null })
    let closed = false
    const api = signedInAs(undefined, {
      ...lead('verifier', () =>
        closed
          ? makePerson({ status: 'searcher', home_group: { id: 'g2', name: 'Harbour' } })
          : makePerson({
              status: 'verifier',
              full_name: 'Lena Leader',
              leader: { name: 'Lena Leader' },
            }),
      ),
      'POST /home-groups/group-1/close': () => {
        closed = true
        return json(200, CLOSED)
      },
    })
    renderApp('/member/group')
    await screen.findByRole('option', { name: 'Harbour' })
    expect(screen.queryByRole('option', { name: 'Riverside' })).toBeNull()
    const submit = screen.getByRole('button', { name: 'Close Riverside' })
    expect(submit).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('Join'), 'g2')
    await user.selectOptions(screen.getByLabelText('Afterwards I am'), 'searcher')
    await user.click(submit)
    expect(api.count('POST /home-groups/group-1/close')).toBe(0)
    expect(screen.getByText(/It cannot be undone/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Yes, close it' }))
    // Now a searcher: the leader page is no longer theirs, and the outcome is still read.
    expect(await screen.findByText('Riverside is closed. You joined Harbour.')).toBeVisible()
    expect(screen.getByText(/^Welcome/)).toBeVisible()
    expect(api.calls.find((c) => c.key === 'POST /home-groups/group-1/close')?.body).toEqual({
      move_to_group_id: 'g2',
      former_leader_status: 'searcher',
    })
  })

  it('moves focus into the question, and back to the button when it is dropped', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, lead())
    renderApp('/member/group')
    await screen.findByRole('option', { name: 'Harbour' })
    await user.selectOptions(screen.getByLabelText('Join'), 'g2')
    await user.click(screen.getByRole('button', { name: 'Close Riverside' }))
    expect(screen.getByText(/It cannot be undone/)).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Close Riverside' })).toHaveFocus()
  })

  it('can be cancelled at the question', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, lead())
    renderApp('/member/group')
    await screen.findByRole('option', { name: 'Harbour' })
    await user.selectOptions(screen.getByLabelText('Join'), 'g2')
    await user.click(screen.getByRole('button', { name: 'Close Riverside' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Close Riverside' })).toBeVisible()
    expect(api.count('POST /home-groups/group-1/close')).toBe(0)
  })

  it('keeps their status when they are an ADMIN, with no choice of what they become', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...lead('admin'),
      'POST /home-groups/group-1/close': () => json(200, { ...CLOSED, status: 'admin' }),
    })
    renderApp('/member/group')
    await screen.findByRole('option', { name: 'Harbour' })
    expect(screen.queryByLabelText('Afterwards I am')).toBeNull()
    await user.selectOptions(screen.getByLabelText('Join'), 'g2')
    await user.click(screen.getByRole('button', { name: 'Close Riverside' }))
    await user.click(screen.getByRole('button', { name: 'Yes, close it' }))
    await screen.findByText(/is closed/)
    expect(api.calls.find((c) => c.key === 'POST /home-groups/group-1/close')?.body).toEqual({
      move_to_group_id: 'g2',
      former_leader_status: 'keep',
    })
  })

  it.each([
    ['group_not_empty', 409, /Others are still in this/],
    ['invalid_choice', 422, /does not fit you/],
    ['state_changed', 409, /changed meanwhile/],
  ])('puts %s in words', async (code, status, words) => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...lead(),
      'POST /home-groups/group-1/close': () => apiError(status, code),
    })
    renderApp('/member/group')
    await screen.findByRole('option', { name: 'Harbour' })
    await user.selectOptions(screen.getByLabelText('Join'), 'g2')
    await user.click(screen.getByRole('button', { name: 'Close Riverside' }))
    await user.click(screen.getByRole('button', { name: 'Yes, close it' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(words)
  })

  it('says when there is no other group to join', async () => {
    signedInAs(undefined, {
      ...lead(),
      [GROUPS]: () =>
        json(200, { items: [{ id: 'group-1', name: 'Riverside', leader_name: 'L' }] }),
    })
    renderApp('/member/group')
    expect(await screen.findByText(/There is no other open .* to join/)).toBeVisible()
  })

  it('shows an error with a retry when the groups cannot be loaded', async () => {
    const user = userEvent.setup({ delay: null })
    let attempts = 0
    signedInAs(undefined, {
      ...lead(),
      [GROUPS]: () => (++attempts === 1 ? apiError(503, 'service_unavailable') : TWO()),
    })
    renderApp('/member/group')
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('option', { name: 'Harbour' })).toBeVisible()
  })

  it('sends a provider home and a visitor to log in, and the leader menu links to it', async () => {
    const api = signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, makePerson({ status: 'provider' })),
      [GROUPS]: TWO,
    })
    const { unmount } = renderApp('/member/group')
    expect(await screen.findByText(/^Welcome/)).toBeVisible()
    expect(api.count(GROUPS)).toBe(0)
    unmount()
    const out = mockApi({ [GROUPS]: TWO })
    const second = renderApp('/member/group')
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeVisible()
    expect(out.count(GROUPS)).toBe(0)
    second.unmount()
    signedInAs(undefined, lead())
    renderApp('/member/leader')
    expect(await screen.findByRole('button', { name: 'Members' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'My home group' })).toBeNull()
    // The house and the group's name in the toolbar open the page instead.
    expect(screen.getByRole('link', { name: 'My home group Riverside' })).toHaveAttribute(
      'href',
      '/member/group',
    )
  })

  it('tells an ADMIN who does not lead their group that they cannot close it', async () => {
    signedInAs(undefined, {
      ...quiet,
      'GET /me': () =>
        json(
          200,
          makePerson({
            status: 'admin',
            full_name: 'Ada Admin',
            leader: { name: 'Lena Leader' },
          }),
        ),
      [GROUPS]: TWO,
    })
    renderApp('/member/group')
    expect(await screen.findByText(/do not lead it/)).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Close / })).toBeNull()
  })
})

describe('where my group meets', () => {
  it('lets the leader set it and shows its small map', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...lead(),
      'PUT /home-groups/group-1/location': () =>
        json(200, { location: 'Al Rigga Road, Deira', can_edit: true }),
    })
    renderApp('/member/group')
    expect(await screen.findByText('No location yet.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Set the location' }))
    await user.type(
      screen.getByLabelText(/Address, place or Google Maps link/),
      'Al Rigga Road, Deira',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByTitle('Map of Riverside')).toHaveAttribute(
      'src',
      'https://maps.google.com/maps?q=Al%20Rigga%20Road%2C%20Deira&z=15&output=embed',
    )
    expect(api.calls.find((c) => c.key === 'PUT /home-groups/group-1/location')?.body).toEqual({
      location: 'Al Rigga Road, Deira',
    })
  })
})

describe('the area of my group', () => {
  it('lets the leader set the public area people choosing a group see', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...lead(),
      'GET /home-groups/group-1/location': () =>
        json(200, {
          location: null,
          area: null,
          can_edit: true,
          capacity: null,
          places_left: null,
        }),
      'PUT /home-groups/group-1/area': () =>
        json(200, {
          location: null,
          area: 'Al Barsha, Thursday evenings',
          can_edit: true,
          capacity: null,
          places_left: null,
        }),
    })
    renderApp('/member/group')
    expect(await screen.findByText(/advertises its area, but yours has none yet/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Set area' }))
    await user.type(
      screen.getByLabelText(/The area your group meets in/),
      'Al Barsha, Thursday evenings',
    )
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Al Barsha, Thursday evenings')).toBeVisible()
    expect(api.last('PUT /home-groups/group-1/area')?.body).toEqual({
      area: 'Al Barsha, Thursday evenings',
    })
  })
})

describe('when my group meets', () => {
  it('lets the leader set the day and times people choosing a group see', async () => {
    const user = userEvent.setup({ delay: null })
    const none = {
      location: null,
      area: null,
      meeting: null,
      can_edit: true,
      capacity: null,
      places_left: null,
    }
    const api = signedInAs(undefined, {
      ...lead(),
      'GET /home-groups/group-1/location': () => json(200, none),
      'PUT /home-groups/group-1/meeting': () =>
        json(200, { ...none, meeting: { day: 'thursday', starts: '19:30:00', ends: '21:30:00' } }),
    })
    renderApp('/member/group')
    expect(
      await screen.findByText('Not set yet, so people choosing a group do not know when it meets.'),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Set when it meets' }))
    await user.selectOptions(screen.getByLabelText('Day'), 'thursday')
    await user.type(screen.getByLabelText('Starts'), '19:30')
    await user.type(screen.getByLabelText('Finishes'), '21:30')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Thursdays, 19:30 to 21:30')).toBeVisible()
    expect(api.last('PUT /home-groups/group-1/meeting')?.body).toEqual({
      day: 'thursday',
      starts: '19:30',
      ends: '21:30',
    })
  })
})

describe('the capacity of my group', () => {
  it('lets the leader set it and shows the places left', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...lead(),
      'GET /home-groups/group-1/location': () =>
        json(200, { location: null, can_edit: true, capacity: null, places_left: null }),
      'PUT /home-groups/group-1/capacity': () =>
        json(200, { location: null, can_edit: true, capacity: 12, places_left: 9 }),
    })
    renderApp('/member/group')
    expect(await screen.findByText('No capacity is set, so there is no limit.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Set capacity' }))
    await user.type(screen.getByLabelText(/How many people it holds/), '12')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('9 places left')).toBeVisible()
    expect(api.last('PUT /home-groups/group-1/capacity')?.body).toEqual({ capacity: 12 })
  })

  it('cannot close into a full group', async () => {
    signedInAs(undefined, {
      ...lead(),
      [GROUPS]: () =>
        json(200, {
          items: [
            { id: 'group-1', name: 'Riverside', leader_name: 'Lena Leader', places_left: 2 },
            { id: 'g2', name: 'Harbour', leader_name: 'Hal Harbour', places_left: 0 },
          ],
        }),
    })
    renderApp('/member/group')
    expect(await screen.findByRole('option', { name: 'Harbour · 0 places left' })).toBeDisabled()
  })
})

describe('the pin of my group', () => {
  const at = (pin: { lat: number; lng: number } | null, community: string | null) => () =>
    json(200, { location: 'Al Rigga Road', pin, community, area: 'Deira', can_edit: true })

  it('shows the leader its pin and community, and removes the pin', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...lead(),
      'GET /home-groups/group-1/location': at({ lat: 25.27, lng: 55.31 }, 'Naif'),
      'PUT /home-groups/group-1/pin': at(null, null),
    })
    renderApp('/member/group')
    expect(
      await screen.findByRole('application', { name: 'Where it meets, on the map' }),
    ).toBeInTheDocument()
    expect(screen.getByText('In Naif')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Remove the pin' }))
    expect(api.last('PUT /home-groups/group-1/pin')?.body).toEqual({ pin: null })
    expect(await screen.findByText('The pin was saved.')).toBeVisible()
  })

  it('shows a member the pin on My account, but no way to move it', async () => {
    signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, makePerson({ status: 'searcher' })),
      [GROUPS]: TWO,
      'GET /home-groups/group-1/location': () =>
        json(200, {
          location: 'Al Rigga Road',
          pin: { lat: 25.27, lng: 55.31 },
          community: 'Naif',
          can_edit: false,
        }),
    })
    renderApp('/member/account')
    expect(await screen.findByText('In Naif')).toBeVisible()
    expect(screen.getByRole('img', { name: 'Where it meets, on the map' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove the pin' })).toBeNull()
  })
})
