import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { apiError, json, makePerson, mockApi, renderApp, signedInAs } from '../../../testUtils'

const GROUPS = 'GET /churches/church-1/home-groups'
const quiet = {
  'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
}
const as = (status: string) => ({
  ...quiet,
  'GET /me': () => json(200, makePerson({ status: status as 'admin' })),
  'GET /home-groups/g1/location': () => json(200, { location: null, can_edit: false }),
})
const row = (id: string, name: string, status: string, group = 'g1') => ({
  id,
  full_name: name,
  status,
  home_group: { id: group, name: 'Riverside' },
  status_set_by: null,
  flagged_for_recheck: false,
})
const TWO_GROUPS = () =>
  json(200, {
    items: [
      { id: 'g1', name: 'Riverside', leader_name: 'Lena Leader' },
      { id: 'g2', name: 'Harbour', leader_name: 'Hal Harbour' },
    ],
  })

describe('who sees the groups', () => {
  it.each(['admin', 'owner'])('shows the link and the page to an %s', async (status) => {
    signedInAs(undefined, { ...as(status), [GROUPS]: TWO_GROUPS })
    renderApp('/member/groups')
    expect(await screen.findByRole('button', { name: 'Riverside' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Harbour' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Add +' })).toHaveAttribute(
      'href',
      '/member/group-requests',
    )
    expect(screen.getByRole('link', { name: /^Admin/ })).toHaveAttribute('aria-current', 'page')
  })

  it('shows the members of the group chosen, the leader first and marked', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      'GET /verifier/members?limit=50&offset=0&home_group_id=g1': () =>
        json(200, {
          items: [row('p2', 'Sam Searcher', 'searcher'), row('p1', 'Lena Leader', 'verifier')],
          total: 2,
        }),
      'GET /home-groups/g1/location': () => json(200, { location: null, can_edit: true }),
    })
    renderApp('/member/groups')
    const riverside = await screen.findByRole('button', { name: 'Riverside' })
    expect(screen.queryByRole('list', { name: /^Members of/ })).toBeNull()
    await user.click(riverside)
    expect(riverside).toHaveAttribute('aria-pressed', 'true')
    const list = await screen.findByRole('list', { name: 'Members of Riverside' })
    await within(list).findByText('Sam Searcher')
    const rows = within(list).getAllByRole('listitem')
    expect(rows.map((r) => r.textContent)).toEqual(['Lena LeaderLeader', 'Sam Searcher'])
    expect(rows[0]).toHaveClass('member-leader')
    expect(screen.getByRole('heading', { name: 'Name: Riverside' })).toBeInTheDocument()
    const info = screen.getByRole('button', { name: 'Closing a home group' })
    expect(screen.getByText(/An admin cannot close a home group/)).not.toBeVisible()
    await user.click(info)
    expect(info).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/An admin cannot close a home group/)).toBeVisible()
    await user.click(riverside)
    expect(riverside).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('list', { name: 'Members of Riverside' })).toBeNull()
  })

  it.each(['verifier', 'provider'])('sends a %s home, and shows no link', async (status) => {
    const api = signedInAs(undefined, { ...as(status), [GROUPS]: TWO_GROUPS })
    renderApp('/member/groups')
    // The home page appears: the redirect happened, so nothing of the groups was asked for.
    expect(await screen.findByText(/^Welcome/)).toBeVisible()
    expect(screen.queryByText('Leader: Lena Leader')).toBeNull()
    expect(screen.queryByRole('link', { name: /^Home groups/i })).toBeNull()
    expect(api.count(GROUPS)).toBe(0)
  })
})

describe('signed out', () => {
  it('sends a visitor to log in without asking for the groups', async () => {
    const api = mockApi({ [GROUPS]: TWO_GROUPS })
    renderApp('/member/groups')
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeVisible()
    expect(api.count(GROUPS)).toBe(0)
  })
})

describe('change the leader of a group', () => {
  const MEMBERS = 'GET /verifier/members?limit=50&offset=0&home_group_id=g1'

  it('chooses a member (not the leader) and says what the old leader becomes', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      [MEMBERS]: () =>
        json(200, {
          items: [
            row('p1', 'Lena Leader', 'verifier'),
            row('p2', 'Sam Searcher', 'searcher'),
            row('p3', 'Pia Provider', 'provider'),
          ],
          total: 3,
        }),
      'PUT /home-groups/g1/leader': () =>
        json(200, {
          group: { id: 'g1', name: 'Riverside' },
          leader: { id: 'p3', name: 'Pia Provider' },
        }),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    await user.click(await screen.findByRole('button', { name: 'Change leader' }))
    await screen.findByRole('option', { name: /Pia Provider/ })
    expect(screen.queryByRole('option', { name: /Lena Leader/ })).toBeNull()
    const submit = screen.getByRole('button', { name: 'Change the leader' })
    expect(submit).toBeDisabled()
    await user.selectOptions(screen.getByLabelText('New leader'), 'p3')
    await user.selectOptions(screen.getByLabelText(/steps down becomes/), 'searcher')
    await user.click(submit)
    expect(await screen.findByText('Pia Provider leads Riverside from now on.')).toBeVisible()
    expect(api.calls.find((c) => c.key === 'PUT /home-groups/g1/leader')?.body).toEqual({
      successor_id: 'p3',
      former_leader_status: 'searcher',
    })
  })

  it('offers a member who has the leader’s name, but not the leader', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      [MEMBERS]: () =>
        json(200, {
          items: [row('p1', 'Lena Leader', 'verifier'), row('p5', 'Lena Leader', 'searcher')],
          total: 2,
        }),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    await user.click(await screen.findByRole('button', { name: 'Change leader' }))
    const options = await screen.findAllByRole('option', { name: /Lena Leader/ })
    expect(options).toHaveLength(1)
    expect(options[0]).toHaveValue('p5')
  })

  it('tells the ADMIN when only the first page of members is shown', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      [MEMBERS]: () => json(200, { items: [row('p2', 'Sam Searcher', 'searcher')], total: 120 }),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    await user.click(await screen.findByRole('button', { name: 'Change leader' }))
    expect(await screen.findByText('Only the first 1 of 120 members are shown.')).toBeVisible()
  })

  it('offers a retry when the members cannot be loaded', async () => {
    const user = userEvent.setup({ delay: null })
    let attempts = 0
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      [MEMBERS]: () =>
        ++attempts === 1
          ? apiError(503, 'service_unavailable')
          : json(200, { items: [row('p2', 'Sam Searcher', 'searcher')], total: 1 }),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    await user.click(await screen.findByRole('button', { name: 'Change leader' }))
    await user.click((await screen.findAllByRole('button', { name: 'Try again' }))[0])
    expect(await screen.findByRole('option', { name: /Sam Searcher/ })).toBeVisible()
  })

  it.each([
    ['verifier', ['freelancer', 'work host']],
    ['admin', ['No change: they keep their status']],
  ])('offers a %s leader only what fits them', async (status, labels) => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('owner'),
      [GROUPS]: TWO_GROUPS,
      [MEMBERS]: () =>
        json(200, {
          items: [row('p1', 'Lena Leader', status), row('p2', 'Sam Searcher', 'searcher')],
          total: 2,
        }),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    await user.click(await screen.findByRole('button', { name: 'Change leader' }))
    await screen.findByRole('option', { name: /Sam Searcher/ })
    const select = screen.getByLabelText(/steps down becomes/)
    const shown = Array.from(select.querySelectorAll('option')).map((o) => o.textContent)
    expect(shown.map((t) => t?.replace(/^An? /, ''))).toEqual(
      labels.map((t) => t.replace(/^An? /, '')),
    )
  })

  it('says so when nobody else is in the group', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      [MEMBERS]: () => json(200, { items: [row('p1', 'Lena Leader', 'verifier')], total: 1 }),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    await user.click(await screen.findByRole('button', { name: 'Change leader' }))
    expect(await screen.findByText(/Nobody else is in this .* yet/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Change the leader' })).toBeNull()
  })

  it.each([
    ['successor_not_member', 422, /Choose a member of this/],
    ['invalid_choice', 422, /does not fit this leader/],
    ['status_not_allowed', 403, /A leader above you decided this/],
  ])('puts %s in words', async (code, status, words) => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      [MEMBERS]: () => json(200, { items: [row('p2', 'Sam Searcher', 'searcher')], total: 1 }),
      'PUT /home-groups/g1/leader': () => apiError(status, code),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    await user.click(await screen.findByRole('button', { name: 'Change leader' }))
    await user.selectOptions(await screen.findByLabelText('New leader'), 'p2')
    await user.click(screen.getByRole('button', { name: 'Change the leader' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(words)
  })
})

describe('move a member', () => {
  const DETAIL = {
    id: 'p2',
    full_name: 'Sam Searcher',
    mobile_number: '+971500000002',
    status: 'searcher',
    requested_status: null,
    church: { id: 'church-1', name: 'Grace Church' },
    home_group: { id: 'g1', name: 'Riverside' },
    status_set_by: null,
    flagged_for_recheck: false,
    applied_at: '2026-11-10T08:00:00Z',
    history: [],
    chain_of_trust: [],
    vouches: [],
    can_admit_as_provider: false,
  }
  const routes = (status: string, detail = DETAIL, extra = {}) => ({
    ...as(status),
    [GROUPS]: TWO_GROUPS,
    'GET /verifier/people/p2': () => json(200, detail),
    ...extra,
  })

  it('moves to another group of the church and shows the new group', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      routes('admin', DETAIL, {
        'POST /verifier/people/p2/move': () =>
          json(200, {
            person: { id: 'p2', name: 'Sam Searcher' },
            home_group: { id: 'g2', name: 'Harbour' },
          }),
      }),
    )
    renderApp('/member/people/p2')
    await screen.findByRole('option', { name: 'Harbour' })
    expect(screen.queryByRole('option', { name: 'Riverside' })).toBeNull()
    await user.selectOptions(screen.getByLabelText('Move to'), 'g2')
    await user.click(screen.getByRole('button', { name: 'Move Sam Searcher' }))
    expect(await screen.findByText('Sam Searcher moved to Harbour.')).toBeVisible()
    expect(api.calls.find((c) => c.key === 'POST /verifier/people/p2/move')?.body).toEqual({
      home_group_id: 'g2',
    })
    expect(document.querySelector('dl.facts')).toHaveTextContent('Harbour')
    expect(api.count('GET /verifier/people/p2')).toBe(1)
  })

  it('is not offered to a VERIFIER, nor for a leader, an applicant or a revoked person', async () => {
    for (const [actor, status] of [
      ['verifier', 'searcher'],
      ['admin', 'verifier'],
      ['admin', 'pending'],
      ['admin', 'revoked'],
    ]) {
      signedInAs(undefined, routes(actor, { ...DETAIL, status }))
      const { unmount } = renderApp('/member/people/p2')
      await screen.findByRole('heading', { name: 'Sam Searcher' })
      expect(screen.queryByRole('button', { name: /^Move Sam/ })).toBeNull()
      unmount()
    }
  })

  it('shows an error with a retry when the groups cannot be loaded', async () => {
    const user = userEvent.setup({ delay: null })
    let attempts = 0
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: () => (++attempts === 1 ? apiError(503, 'service_unavailable') : TWO_GROUPS()),
      'GET /verifier/people/p2': () => json(200, DETAIL),
    })
    renderApp('/member/people/p2')
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('option', { name: 'Harbour' })).toBeVisible()
  })

  it('says why a leader cannot be moved', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(
      undefined,
      routes('admin', DETAIL, {
        'POST /verifier/people/p2/move': () => apiError(409, 'leads_a_group'),
      }),
    )
    renderApp('/member/people/p2')
    await screen.findByRole('option', { name: 'Harbour' })
    await user.selectOptions(screen.getByLabelText('Move to'), 'g2')
    await user.click(screen.getByRole('button', { name: 'Move Sam Searcher' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Change the leader first/)
  })
})

describe('where a group meets', () => {
  it('shows the admin its place and small map, with no way to change it', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      'GET /verifier/members?limit=50&offset=0&home_group_id=g1': () =>
        json(200, { items: [row('p1', 'Lena Leader', 'verifier')], total: 1 }),
      'GET /home-groups/g1/location': () =>
        json(200, { location: 'Al Rigga Road, Deira', can_edit: false }),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    expect(await screen.findByTitle('Map of Riverside')).toHaveAttribute(
      'src',
      'https://maps.google.com/maps?q=Al%20Rigga%20Road%2C%20Deira&z=15&output=embed',
    )
    const place = screen.getByText('Location:').closest('p') as HTMLElement
    expect(within(place).getByRole('link', { name: 'Al Rigga Road, Deira' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Al%20Rigga%20Road%2C%20Deira',
    )
    expect(screen.queryByRole('button', { name: /location/ })).toBeNull()
  })

  it('offers no change to someone who may only see it', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      'GET /verifier/members?limit=50&offset=0&home_group_id=g1': () =>
        json(200, { items: [], total: 0 }),
      'GET /home-groups/g1/location': () => json(200, { location: 'Deira', can_edit: false }),
    })
    renderApp('/member/groups')
    await user.click(await screen.findByRole('button', { name: 'Riverside' }))
    expect(await screen.findByTitle('Map of Riverside')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /location/ })).toBeNull()
  })
})

describe('the map of every group', () => {
  it('opens from the Map button above the list, and choosing a group closes it', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [GROUPS]: TWO_GROUPS,
      'GET /home-groups/g1/location': () =>
        json(200, { location: 'https://www.google.com/maps/@25.27,55.31,15z', can_edit: false }),
      'GET /home-groups/g2/location': () => json(200, { location: null, can_edit: false }),
      'GET /verifier/members?limit=50&offset=0&home_group_id=g1': () =>
        json(200, { items: [], total: 0 }),
    })
    renderApp('/member/groups')
    const button = await screen.findByRole('button', { name: 'Map' })
    await user.click(button)
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('region', { name: 'Map of every home group' })).toBeInTheDocument()
    const pins = await screen.findByRole('list', { name: 'Home groups on the map' })
    expect(await within(pins).findByText('Riverside')).toBeInTheDocument()
    expect(
      await screen.findByText(/Not on the map \(no location, or it could not be found\): Harbour/),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Riverside' }))
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('region', { name: 'Map of every home group' })).toBeNull()
  })
})
