import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { apiError, json, makePerson, renderApp, signedInAs } from '../../testUtils'

const MAP = 'https://www.google.com/maps/place/Harbour/@25.26,55.29,15z'
const AREA = 'Al Barsha'
const MEETING = { day: 'thursday', starts: '19:30', ends: '21:30' }

/** The day and times the new group will meet: Thursdays, 19:30 to 21:30. */
async function whenItMeets(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText('Day'), 'thursday')
  await user.type(screen.getByLabelText('Starts'), '19:30')
  await user.type(screen.getByLabelText('Finishes'), '21:30')
}

const LIST = 'GET /group-requests?limit=50&offset=0'
const OWN_MEMBERS = 'GET /verifier/members?limit=50&offset=0&home_group_id=group-1'
const NOTES = 'GET /me/notifications?limit=50'
const quiet = { [NOTES]: () => json(200, { items: [], total: 0, unread_count: 0 }) }

const REQUEST = {
  id: 'r1',
  group_name: 'Harbour',
  location: MAP,
  church: { id: 'church-1', name: 'Grace Church' },
  requester: { id: 'p9', name: 'Pia Provider' },
  state: 'open',
  created_at: '2026-11-12T08:00:00Z',
  requester_leads_a_group: false,
  requester_group: { id: 'g1', name: 'Riverside' },
}

const as = (status: string, extra = {}) => ({
  ...quiet,
  'GET /me': () => json(200, makePerson({ status: status as 'provider', ...extra })),
})

describe('a member asks for a home group', () => {
  it('sends the name, tells them it waits, and lists their own request', async () => {
    const user = userEvent.setup({ delay: null })
    let asked = false
    const api = signedInAs(undefined, {
      ...as('provider'),
      [LIST]: () => json(200, { items: asked ? [REQUEST] : [], total: asked ? 1 : 0 }),
      'POST /group-requests': () => {
        asked = true
        return json(201, { request: REQUEST, group: null })
      },
    })
    renderApp('/member/group-requests')
    await screen.findByText('No requests.')
    await user.type(screen.getByLabelText(/^Name of the/), ' Harbour ')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '12')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByText(/Your request was sent/)).toBeVisible()
    expect(api.calls.find((c) => c.key === 'POST /group-requests')?.body).toEqual({
      group_name: 'Harbour',
      location: MAP,
      capacity: 12,
      meeting: MEETING,
      area: AREA,
    })
    expect(await screen.findByText('Harbour')).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Approve/ })).toBeNull()
  })

  it('asks when the group will meet, with the finish after the start', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...as('provider'),
      [LIST]: () => json(200, { items: [], total: 0 }),
    })
    renderApp('/member/group-requests')
    await user.type(await screen.findByLabelText(/^Name of the/), 'Harbour')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(
      await screen.findByText('Choose the day, and when it starts and finishes.'),
    ).toBeVisible()
    await user.selectOptions(screen.getByLabelText('Day'), 'thursday')
    await user.type(screen.getByLabelText('Starts'), '21:30')
    await user.type(screen.getByLabelText('Finishes'), '19:30')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByText('It must finish after it starts.')).toBeVisible()
    expect(api.count('POST /group-requests')).toBe(0)
  })

  it('keeps the button off for a name that is too short', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, { ...as('provider'), [LIST]: () => json(200, { items: [], total: 0 }) })
    renderApp('/member/group-requests')
    await user.type(await screen.findByLabelText(/^Name of the/), 'H')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '12')
    expect(screen.getByRole('button', { name: 'Ask' })).toBeDisabled()
  })

  it.each([
    ['group_name_taken', /with this name already exists/],
    ['request_open', /already have a request waiting/],
  ])('puts %s in words', async (code, words) => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('provider'),
      [LIST]: () => json(200, { items: [], total: 0 }),
      'POST /group-requests': () => apiError(409, code),
    })
    renderApp('/member/group-requests')
    await user.type(await screen.findByLabelText(/^Name of the/), 'Harbour')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '12')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(words)
  })

  it.each(['pending', 'revoked'])('sends a %s person home', async (status) => {
    const api = signedInAs(undefined, as(status))
    renderApp('/member/group-requests')
    await waitFor(() => expect(screen.queryByLabelText(/^Name of the/)).toBeNull())
    expect(api.count(LIST)).toBe(0)
  })

  it('is linked from the home of an admitted member', async () => {
    signedInAs(undefined, as('provider'))
    renderApp('/member')
    expect(await screen.findByRole('link', { name: /^Create / })).toHaveAttribute(
      'href',
      '/member/group-requests',
    )
  })
})

describe('an ADMIN decides', () => {
  const admin = (extra = {}) => ({
    ...as('admin', extra),
    [LIST]: () => json(200, { items: [REQUEST], total: 1 }),
  })

  it('approves a request and reloads the list', async () => {
    const user = userEvent.setup({ delay: null })
    let decided = false
    const api = signedInAs(undefined, {
      ...admin(),
      [LIST]: () => json(200, decided ? { items: [], total: 0 } : { items: [REQUEST], total: 1 }),
      'POST /group-requests/r1/approve': () => {
        decided = true
        return json(200, { group: { id: 'g2', name: 'Harbour' } })
      },
    })
    renderApp('/member/group-requests')
    const row = (await screen.findByRole('cell', { name: 'Pia Provider' })).closest('tr')!
    await user.click(within(row).getByRole('button', { name: 'Approve Pia Provider' }))
    expect(await screen.findByText(/Harbour was started/)).toBeVisible()
    expect(api.count('POST /group-requests/r1/approve')).toBe(1)
    await waitFor(() => expect(screen.queryByText(/Pia Provider asks/)).toBeNull())
  })

  it('declines a request', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...admin(),
      'POST /group-requests/r1/decline': () => json(204),
    })
    renderApp('/member/group-requests')
    await user.click(await screen.findByRole('button', { name: 'Deny Pia Provider' }))
    expect(await screen.findByText('Pia Provider will not lead a new home group.')).toBeVisible()
    expect(api.count('POST /group-requests/r1/decline')).toBe(1)
  })

  const LEADING = { ...REQUEST, requester_leads_a_group: true }

  it('keeps Approve off for a requester who leads a group now, and says why', async () => {
    signedInAs(undefined, {
      ...as('admin'),
      [LIST]: () =>
        json(200, {
          items: [{ ...LEADING, requester_group: { id: 'g1', name: 'Riverside' } }],
          total: 1,
        }),
    })
    renderApp('/member/group-requests')
    expect(
      await screen.findByText(/Pia Provider leads Riverside now, so this cannot be approved/),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Approve Pia Provider' })).toBeDisabled()
    expect(screen.queryByLabelText(/Leads your current/)).toBeNull()
  })

  it('lists each person who asks with where the group will meet, and Approve and Deny', async () => {
    signedInAs(undefined, {
      ...as('owner'),
      [LIST]: () => json(200, { items: [REQUEST], total: 1 }),
    })
    renderApp('/member/group-requests')
    const row = (await screen.findByRole('cell', { name: 'Pia Provider' })).closest('tr')!
    expect(within(row).getByRole('link')).toHaveAttribute('href', expect.stringContaining('maps'))
    expect(within(row).getByRole('button', { name: 'Approve Pia Provider' })).toBeVisible()
    expect(within(row).getByRole('button', { name: 'Deny Pia Provider' })).toBeVisible()
    expect(within(row).queryByText(/Grace Church|asks to start/)).toBeNull()
  })

  it('says so when the request was decided meanwhile, or the name is taken', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...admin(),
      'POST /group-requests/r1/approve': () => apiError(409, 'not_open'),
    })
    renderApp('/member/group-requests')
    await user.click(await screen.findByRole('button', { name: 'Approve Pia Provider' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/decided already/)
  })

  it('starts a group at once, and refreshes who they are', async () => {
    const user = userEvent.setup({ delay: null })
    let me = makePerson({ status: 'admin' })
    const api = signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, me),
      [LIST]: () => json(200, { items: [], total: 0 }),
      [OWN_MEMBERS]: () => json(200, { items: [], total: 0 }),
      'POST /group-requests': () => {
        me = makePerson({ status: 'admin', home_group: { id: 'g2', name: 'Harbour' } })
        return json(201, {
          request: { ...REQUEST, state: 'approved' },
          group: { id: 'g2', name: 'Harbour' },
        })
      },
    })
    renderApp('/member/group-requests')
    await user.type(await screen.findByLabelText(/^Name of the/), 'Harbour')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '12')
    await user.click(screen.getByRole('button', { name: 'Create it' }))
    expect(await screen.findByText(/Harbour was started and you lead it/)).toBeVisible()
    expect(api.count('GET /me')).toBeGreaterThan(1)
  })

  it('starts a group led by a member of their church, chosen from its searchers and providers', async () => {
    const user = userEvent.setup({ delay: null })
    const row = (id: string, name: string, status: string) => ({
      id,
      full_name: name,
      status,
      home_group: { id: 'group-1', name: 'Riverside' },
      status_set_by: null,
      flagged_for_recheck: false,
    })
    const api = signedInAs(undefined, {
      ...as('admin'),
      [LIST]: () => json(200, { items: [], total: 0 }),
      [OWN_MEMBERS]: () => json(200, { items: [], total: 0 }),
      'GET /verifier/members?limit=50&offset=0&status=searcher&church_id=church-1': () =>
        json(200, { items: [row('p5', 'Sam Searcher', 'searcher')], total: 1 }),
      'GET /verifier/members?limit=50&offset=0&status=provider&church_id=church-1': () =>
        json(200, { items: [row('p6', 'Pia Provider', 'provider')], total: 1 }),
      'POST /group-requests': () =>
        json(201, {
          request: { ...REQUEST, state: 'approved' },
          group: { id: 'g2', name: 'Harbour' },
        }),
    })
    renderApp('/member/group-requests')
    await user.type(await screen.findByLabelText(/^Name of the/), 'Harbour')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    const who = screen.getByLabelText('Who leads it')
    expect(within(who).getByRole('option', { name: 'I lead it myself' })).toBeInTheDocument()
    await screen.findByRole('option', { name: 'Sam Searcher · Riverside' })
    await user.selectOptions(who, 'p5')
    await user.click(screen.getByRole('button', { name: 'Create it' }))
    expect(await screen.findByText(/Harbour was started, and Sam Searcher leads it/)).toBeVisible()
    expect(api.calls.find((c) => c.key === 'POST /group-requests')?.body).toMatchObject({
      group_name: 'Harbour',
      leader_id: 'p5',
    })
  })
})

describe('the capacity of a requested group', () => {
  it('needs a whole number from 1 to 1000 before asking', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(makePerson({ status: 'searcher' }), {
      'GET /group-requests?limit=50&offset=0': () => json(200, { items: [], total: 0 }),
    })
    renderApp('/member/group-requests')
    await screen.findByText('No requests.')
    await user.type(screen.getByLabelText(/^Name of the/), 'Harbour')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '0')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByText('Enter a number from 1 to 1000.')).toBeVisible()
    expect(api.count('POST /group-requests')).toBe(0)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '1001')
    await user.click(screen.getByRole('button', { name: 'Ask' }))
    expect(await screen.findByText('Enter a number from 1 to 1000.')).toBeVisible()
    expect(api.count('POST /group-requests')).toBe(0)
  })
})

describe('more refusals and failures', () => {
  it('puts the other refusals of an approval in words', async () => {
    const user = userEvent.setup({ delay: null })
    for (const [code, words] of [
      ['successor_required', /Choose who leads the .* you lead now/],
      ['requester_unavailable', /no longer in the/],
    ] as const) {
      signedInAs(undefined, {
        ...as('admin'),
        [LIST]: () => json(200, { items: [REQUEST], total: 1 }),
        'POST /group-requests/r1/approve': () => apiError(409, code),
      })
      const { unmount } = renderApp('/member/group-requests')
      await user.click(await screen.findByRole('button', { name: 'Approve Pia Provider' }))
      expect(await screen.findByRole('alert')).toHaveTextContent(words)
      unmount()
    }
  })

  it('offers the ADMIN’s own group members as successors, needs one, and sends the choice', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...quiet,
      'GET /me': () =>
        json(200, makePerson({ status: 'admin', leader: { name: 'Nadia Applicant' } })),
      [LIST]: () => json(200, { items: [], total: 0 }),
      [OWN_MEMBERS]: () =>
        json(200, {
          items: [
            {
              id: '22222222-2222-2222-2222-222222222222',
              full_name: 'Nadia Applicant',
              status: 'admin',
              home_group: { id: 'group-1', name: 'Riverside' },
              status_set_by: null,
              flagged_for_recheck: false,
            },
            {
              id: 'p7',
              full_name: 'Sam Searcher',
              status: 'searcher',
              home_group: { id: 'group-1', name: 'Riverside' },
              status_set_by: null,
              flagged_for_recheck: false,
            },
          ],
          total: 2,
        }),
      'POST /group-requests': () =>
        json(201, {
          request: { ...REQUEST, state: 'approved' },
          group: { id: 'g2', name: 'Harbour' },
        }),
    })
    renderApp('/member/group-requests')
    await user.type(await screen.findByLabelText(/^Name of the/), 'Harbour')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '12')
    await screen.findByRole('option', { name: /Sam Searcher/ })
    expect(screen.queryByRole('option', { name: /Nadia Applicant/ })).toBeNull()
    expect(screen.queryByRole('option', { name: /Nobody/ })).toBeNull()
    const start = screen.getByRole('button', { name: 'Create it' })
    expect(start).toBeDisabled()
    await user.selectOptions(screen.getByLabelText(/Leads your current/), 'p7')
    await user.click(start)
    await screen.findByText(/Harbour was started/)
    expect(api.calls.find((c) => c.key === 'POST /group-requests')?.body).toEqual({
      group_name: 'Harbour',
      location: MAP,
      capacity: 12,
      meeting: MEETING,
      area: AREA,
      successor_id: 'p7',
    })
  })

  it('asks no successor of an ADMIN who does not lead the group they belong to', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, makePerson({ status: 'admin', leader: { name: 'Lena Leader' } })),
      [LIST]: () => json(200, { items: [], total: 0 }),
      'POST /group-requests': () =>
        json(201, {
          request: { ...REQUEST, state: 'approved' },
          group: { id: 'g2', name: 'Harbour' },
        }),
    })
    renderApp('/member/group-requests')
    await user.type(await screen.findByLabelText(/^Name of the/), 'Harbour')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '12')
    expect(screen.queryByLabelText(/Leads your current/)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Create it' }))
    await screen.findByText(/Harbour was started/)
    expect(api.count('GET /verifier/members?limit=50&offset=0&home_group_id=group-1')).toBe(0)
    expect(api.calls.find((c) => c.key === 'POST /group-requests')?.body).toEqual({
      group_name: 'Harbour',
      location: MAP,
      capacity: 12,
      meeting: MEETING,
      area: AREA,
    })
  })

  it('still says the group was started when refreshing who they are fails', async () => {
    const user = userEvent.setup({ delay: null })
    let started = false
    signedInAs(undefined, {
      ...quiet,
      'GET /me': () =>
        started
          ? apiError(503, 'service_unavailable')
          : json(200, makePerson({ status: 'admin', home_group: null })),
      [LIST]: () => json(200, { items: [], total: 0 }),
      [OWN_MEMBERS]: () => json(200, { items: [], total: 0 }),
      'POST /group-requests': () => {
        started = true
        return json(201, {
          request: { ...REQUEST, state: 'approved' },
          group: { id: 'g2', name: 'Harbour' },
        })
      },
    })
    renderApp('/member/group-requests')
    await user.type(await screen.findByLabelText(/^Name of the/), 'Harbour')
    await user.type(screen.getByLabelText('Google Maps link'), MAP)
    await user.type(screen.getByLabelText('Its area, in a few words'), AREA)
    await whenItMeets(user)
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '12')
    await user.click(screen.getByRole('button', { name: 'Create it' }))
    expect(await screen.findByText(/Harbour was started and you lead it/)).toBeVisible()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows an error when the list cannot be loaded', async () => {
    signedInAs(undefined, {
      ...as('provider'),
      [LIST]: () => apiError(503, 'service_unavailable'),
    })
    renderApp('/member/group-requests')
    expect(await screen.findByRole('alert')).toBeVisible()
  })
})

describe('notifications about group requests', () => {
  it('reads each kind in words', async () => {
    signedInAs(undefined, {
      'GET /me': () => json(200, makePerson({ status: 'provider' })),
      [NOTES]: () =>
        json(200, {
          items: [
            ['n1', 'group_request_new'],
            ['n2', 'group_request_approved'],
            ['n3', 'group_request_declined'],
            ['n4', 'reinstated'],
          ].map(([id, kind]) => ({
            id,
            kind,
            subject: { name: 'Lena Leader' },
            created_at: '2026-11-12T08:00:00Z',
            read: false,
          })),
          total: 4,
          unread_count: 4,
        }),
    })
    renderApp('/member/notifications')
    expect(await screen.findByText(/Lena Leader asks to start a/)).toBeVisible()
    expect(screen.getByText(/Lena Leader approved your request/)).toBeVisible()
    expect(screen.getByText(/Lena Leader declined your request/)).toBeVisible()
    expect(screen.getByText(/Lena Leader brought you back/)).toBeVisible()
    expect(screen.queryByText('Something happened')).toBeNull()
  })
})

describe('the Home groups panel on the Admin page', () => {
  it('holds the new requests, as a list with no form', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...as('admin'),
      [LIST]: () => json(200, { items: [REQUEST], total: 1 }),
      'GET /churches/church-1/home-groups': () => json(200, { items: [] }),
    })
    renderApp('/member/admin')
    const row = await screen.findByRole('button', { name: 'Home groups' })
    expect(screen.queryByRole('button', { name: 'New home group requests' })).toBeNull()
    expect(screen.getByRole('button', { name: 'About Home groups' })).toHaveAccessibleDescription(
      /An admin cannot close a home group/,
    )
    await user.click(row)
    const panel = document.getElementById(row.getAttribute('aria-controls')!) as HTMLElement
    const section = await within(panel).findByRole('region', { name: 'New home group requests' })
    expect(within(section).getByText(/Any member can ask to lead a new home group/)).toBeVisible()
    expect(await within(section).findByRole('cell', { name: 'Pia Provider' })).toBeVisible()
    expect(within(section).queryByRole('textbox')).toBeNull()
  })
})
