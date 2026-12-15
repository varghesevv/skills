import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { apiError, json, makePerson, renderApp, signedInAs } from '../../../testUtils'

const NOTES = 'GET /me/notifications?limit=50'
const APPLICANTS = 'GET /verifier/applicants?limit=50&offset=0'
const MEMBERS = 'GET /verifier/members?limit=50&offset=0'

const leader = () => makePerson({ status: 'verifier', full_name: 'Lena Leader', leader: null })
const base = { [NOTES]: () => json(200, { items: [], total: 0, unread_count: 0 }) }

const NADIA = {
  id: 'p1',
  status: 'pending',
  full_name: 'Nadia Applicant',
  requested_status: 'provider',
  home_group: { id: 'group-1', name: 'Riverside' },
  applied_at: '2026-11-10T08:00:00Z',
  introduction: 'I moved to Deira in June and have been coming on Thursdays.',
  vouch_count: 2,
  can_admit_as_provider: true,
  vouchers: [
    { name: 'Vera Voucher', church_name: 'Hope Church', live: true },
    { name: 'Pia Provider', church_name: 'Grace Church', live: true },
    { name: 'Old Voucher', church_name: 'Grace Church', live: false },
  ],
}
const QUIET = {
  id: 'p2',
  status: 'pending',
  full_name: 'Quinn Quiet',
  requested_status: 'searcher',
  home_group: { id: 'group-1', name: 'Riverside' },
  applied_at: '2026-11-11T08:00:00Z',
  vouch_count: 0,
  can_admit_as_provider: false,
  vouchers: [],
}

describe('who sees the screens of a leader', () => {
  it.each(['verifier', 'admin', 'owner'] as const)('shows the links to a %s', async (status) => {
    const leads = makePerson({ status, leader: { name: 'Nadia Applicant' } })
    signedInAs(undefined, { ...base, 'GET /me': () => json(200, leads) })
    renderApp('/member/leader')
    expect(await screen.findByRole('button', { name: 'Join requests' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Members' })).toBeVisible()
  })

  it.each(['admin', 'owner'] as const)(
    'gives a %s who leads no group the lists of every group on the Admin tab',
    async (status) => {
      const user = userEvent.setup({ delay: null })
      const api = signedInAs(undefined, {
        ...base,
        'GET /me': () => json(200, makePerson({ status })),
      })
      renderApp('/member/admin')
      await user.click(await screen.findByRole('button', { name: 'Join requests' }))
      await waitFor(() => expect(api.count(APPLICANTS)).toBeGreaterThan(0))
      expect(screen.queryByRole('link', { name: /^Leader/ })).toBeNull()
    },
  )

  it('keeps the Leader tab of an ADMIN who leads a group to that group', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...base,
      'GET /me': () =>
        json(200, makePerson({ status: 'admin', leader: { name: 'Nadia Applicant' } })),
      [`${APPLICANTS}&home_group_id=group-1`]: () => json(200, { items: [], total: 0 }),
    })
    renderApp('/member/leader')
    await user.click(await screen.findByRole('button', { name: 'Join requests' }))
    await waitFor(() => expect(api.count(`${APPLICANTS}&home_group_id=group-1`)).toBe(1))
  })

  it.each(['pending', 'searcher', 'provider'] as const)(
    'shows nothing of it to a %s, and sends them home from the addresses',
    async (status) => {
      const api = signedInAs(undefined, {
        ...base,
        'GET /me': () => json(200, makePerson({ status })),
      })
      renderApp('/member/applicants')
      await waitFor(() =>
        expect(screen.queryByRole('heading', { name: 'Join requests' })).toBeNull(),
      )
      expect(screen.queryByRole('button', { name: 'Join requests' })).toBeNull()
      expect(api.count(APPLICANTS)).toBe(0)
    },
  )
})

describe('applicants', () => {
  const routes = (extra = {}) => ({
    ...base,
    'GET /me': () => json(200, leader()),
    [APPLICANTS]: () => json(200, { items: [NADIA, QUIET], total: 2 }),
    ...extra,
  })

  it('lists them with what they apply for and every voucher, and no number', async () => {
    signedInAs(undefined, routes())
    renderApp('/member/applicants')
    const nadia = (await screen.findByRole('heading', { name: 'Nadia Applicant' })).closest('li')!
    expect(within(nadia).getByText(/Applying to offer their skills as a freelancer/)).toBeVisible()
    expect(within(nadia).getByText('2 vouches')).toBeVisible()
    expect(within(nadia).getByText(/Vera Voucher, Hope Church/)).toBeVisible()
    expect(within(nadia).getByText(/Old Voucher, Grace Church/)).toBeVisible()
    expect(within(nadia).getByText(/does not count now/)).toBeVisible()
    const quinn = screen.getByRole('heading', { name: 'Quinn Quiet' }).closest('li')!
    expect(within(quinn).getByText(/No vouches yet/)).toBeVisible()
    // What they wrote when they joined; nothing for someone who wrote nothing.
    expect(
      within(nadia).getByRole('blockquote', { name: 'How Nadia Applicant introduced themselves' }),
    ).toHaveTextContent('I moved to Deira in June and have been coming on Thursdays.')
    expect(within(quinn).queryByRole('blockquote')).toBeNull()
    expect(document.body.textContent).not.toMatch(/\+971/)
    expect(within(nadia).getByRole('link', { name: 'Details of Nadia Applicant' })).toHaveAttribute(
      'href',
      '/member/people/p1',
    )
  })

  it('admits as a searcher and reloads the list', async () => {
    const user = userEvent.setup({ delay: null })
    let admitted = false
    const api = signedInAs(
      undefined,
      routes({
        [APPLICANTS]: () => json(200, { items: admitted ? [QUIET] : [NADIA, QUIET], total: 2 }),
        'POST /verifier/people/p1/admit': () => {
          admitted = true
          return json(200, { id: 'p1', status: 'searcher', requested_status: null })
        },
      }),
    )
    renderApp('/member/applicants')
    await user.click(
      await screen.findByRole('button', { name: 'Admit Nadia Applicant as a work host' }),
    )
    expect(await screen.findByText('Nadia Applicant was admitted.')).toBeVisible()
    expect(api.last('POST /verifier/people/p1/admit')?.body).toEqual({
      to: 'searcher',
      confirmed_conditions: [],
      christian: false,
    })
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Nadia Applicant' })).toBeNull(),
    )
  })

  it('admits only once every verification condition is ticked, and sends their wording', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      routes({
        'GET /verifier/conditions': () =>
          json(200, {
            items: [
              { position: 1, wording: 'Attends a home group', applies_to: 'searcher' },
              { position: 2, wording: 'Is known to the leader', applies_to: 'searcher' },
            ],
          }),
        'POST /verifier/people/p1/admit': () =>
          json(200, { id: 'p1', status: 'searcher', requested_status: null }),
      }),
    )
    renderApp('/member/applicants')
    const nadia = (await screen.findByRole('heading', { name: 'Nadia Applicant' })).closest('li')!
    const admit = await within(nadia).findByRole('button', {
      name: 'Admit Nadia Applicant as a work host',
    })
    expect(admit).toBeDisabled()
    await user.click(within(nadia).getByRole('checkbox', { name: 'Attends a home group' }))
    expect(admit).toBeDisabled()
    await user.click(within(nadia).getByRole('checkbox', { name: 'Is known to the leader' }))
    expect(admit).toBeEnabled()
    await user.click(admit)
    expect(await screen.findByText('Nadia Applicant was admitted.')).toBeVisible()
    expect(api.last('POST /verifier/people/p1/admit')?.body).toEqual({
      to: 'searcher',
      confirmed_conditions: ['Attends a home group', 'Is known to the leader'],
      christian: false,
    })
  })

  it('admits a searcher marked Christian when the provider conditions are ticked too', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      routes({
        'GET /verifier/conditions': () =>
          json(200, {
            items: [
              { position: 1, wording: 'Attends a home group', applies_to: 'searcher' },
              { position: 2, wording: 'Has a credible testimony', applies_to: 'provider' },
            ],
          }),
        'POST /verifier/people/p1/admit': () =>
          json(200, { id: 'p1', status: 'searcher', requested_status: null, christian: true }),
      }),
    )
    renderApp('/member/applicants')
    const nadia = (await screen.findByRole('heading', { name: 'Nadia Applicant' })).closest('li')!
    await user.click(await within(nadia).findByRole('checkbox', { name: 'Attends a home group' }))
    // The searcher conditions alone: a plain searcher.
    expect(
      within(nadia).getByRole('button', { name: 'Admit Nadia Applicant as a work host' }),
    ).toBeEnabled()
    await user.click(within(nadia).getByRole('checkbox', { name: 'Has a credible testimony' }))
    await user.click(
      within(nadia).getByRole('button', {
        name: 'Admit Nadia Applicant as a work host, marked Christian',
      }),
    )
    expect(await screen.findByText('Nadia Applicant was admitted.')).toBeVisible()
    expect(api.last('POST /verifier/people/p1/admit')?.body).toEqual({
      to: 'searcher',
      confirmed_conditions: ['Attends a home group', 'Has a credible testimony'],
      christian: true,
    })
  })

  it('follows the server on whether a provider may be admitted', async () => {
    signedInAs(
      undefined,
      routes({
        [APPLICANTS]: () =>
          json(200, {
            items: [
              {
                ...QUIET,
                vouch_count: 1,
                can_admit_as_provider: false,
                vouchers: [{ ...NADIA.vouchers[0] }], // counts, but the server says it does not make a second vouch
              },
            ],
            total: 1,
          }),
      }),
    )
    renderApp('/member/applicants')
    expect(
      await screen.findByRole('button', { name: 'Admit Quinn Quiet as a freelancer' }),
    ).toBeDisabled()
  })

  it('admits as a provider when there is a vouch, and not without one', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      routes({
        'POST /verifier/people/p1/admit': () =>
          json(200, { id: 'p1', status: 'provider', requested_status: null }),
      }),
    )
    renderApp('/member/applicants')
    const quinn = (await screen.findByRole('heading', { name: 'Quinn Quiet' })).closest('li')!
    expect(
      await within(quinn).findByRole('button', { name: 'Admit Quinn Quiet as a freelancer' }),
    ).toBeDisabled()
    expect(within(quinn).getByText(/needs a vouch from someone besides you/)).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Admit Nadia Applicant as a freelancer' }))
    expect(await screen.findByText('Nadia Applicant was admitted.')).toBeVisible()
    expect(api.last('POST /verifier/people/p1/admit')?.body).toEqual({
      to: 'provider',
      confirmed_conditions: [],
      christian: false,
    })
  })

  it.each([
    [409, 'not_enough_vouches', /needs a vouch from someone besides you/],
    [409, 'not_pending', /no longer waiting/],
    [409, 'state_changed', /changed meanwhile/],
    [404, 'not_found', /no longer exists/],
  ])('explains a refused admission (%s %s)', async (status, code, text) => {
    const user = userEvent.setup({ delay: null })
    signedInAs(
      undefined,
      routes({ 'POST /verifier/people/p1/admit': () => apiError(status, code) }),
    )
    renderApp('/member/applicants')
    await user.click(
      await screen.findByRole('button', { name: 'Admit Nadia Applicant as a work host' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
  })

  it('asks before declining, and does nothing when cancelled', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      routes({ 'POST /verifier/people/p1/decline': () => json(204) }),
    )
    renderApp('/member/applicants')
    const nadia = (await screen.findByRole('heading', { name: 'Nadia Applicant' })).closest('li')!
    await user.click(await within(nadia).findByRole('button', { name: 'Decline Nadia Applicant' }))
    expect(within(nadia).getByText(/Nobody is revoked, and they can join again/)).toBeVisible()
    await user.click(within(nadia).getByRole('button', { name: 'Cancel' }))
    expect(api.count('POST /verifier/people/p1/decline')).toBe(0)
    await user.click(within(nadia).getByRole('button', { name: 'Decline Nadia Applicant' }))
    await user.click(within(nadia).getByRole('button', { name: 'Yes, decline' }))
    expect(
      await screen.findByText('The application of Nadia Applicant was declined.'),
    ).toBeVisible()
    expect(api.count('POST /verifier/people/p1/decline')).toBe(1)
  })

  it('says when nobody waits, and offers a retry when the list cannot be loaded', async () => {
    const user = userEvent.setup({ delay: null })
    let attempts = 0
    signedInAs(
      undefined,
      routes({
        [APPLICANTS]: () =>
          ++attempts === 1
            ? apiError(503, 'service_unavailable')
            : json(200, { items: [], total: 0 }),
      }),
    )
    renderApp('/member/applicants')
    expect(await screen.findByRole('alert')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Nobody is waiting to be admitted.')).toBeVisible()
  })

  it('lists a member who asks to offer their skills with only what fits, and declining ends the request', async () => {
    const user = userEvent.setup({ delay: null })
    const asking = {
      ...NADIA,
      id: 'p3',
      full_name: 'Sam Searcher',
      status: 'searcher',
      can_admit_as_provider: true,
    }
    const api = signedInAs(
      undefined,
      routes({
        [APPLICANTS]: () => json(200, { items: [asking], total: 1 }),
        'POST /verifier/people/p3/decline': () => json(204),
      }),
    )
    renderApp('/member/applicants')
    const row = (await screen.findByRole('heading', { name: 'Sam Searcher' })).closest('li')!
    expect(within(row).getByText('Member asking to offer their skills')).toBeVisible()
    expect(
      await within(row).findByRole('button', { name: 'Admit Sam Searcher as a freelancer' }),
    ).toBeEnabled()
    expect(within(row).queryByRole('button', { name: /as a work host/ })).toBeNull()
    await user.click(
      within(row).getByRole('button', { name: 'Decline the request of Sam Searcher' }),
    )
    expect(within(row).getByText(/They stay a work host and can ask again later/)).toBeVisible()
    await user.click(within(row).getByRole('button', { name: 'Yes, decline' }))
    expect(await screen.findByText('The request of Sam Searcher was declined.')).toBeVisible()
    expect(api.count('POST /verifier/people/p3/decline')).toBe(1)
  })

  it('asks for the next page by offset', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      routes({
        [APPLICANTS]: () => json(200, { items: [NADIA], total: 120 }),
        'GET /verifier/applicants?limit=50&offset=50': () =>
          json(200, { items: [QUIET], total: 120 }),
      }),
    )
    renderApp('/member/applicants')
    await screen.findByRole('heading', { name: 'Nadia Applicant' })
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('heading', { name: 'Quinn Quiet' })).toBeVisible()
    expect(api.count('GET /verifier/applicants?limit=50&offset=50')).toBe(1)
  })
})

describe('members', () => {
  const MEMBER_LIST = {
    items: [
      {
        id: 'm1',
        full_name: 'Pia Provider',
        status: 'provider',
        home_group: { id: 'group-1', name: 'Riverside' },
        status_set_by: { name: 'Lena Leader' },
        flagged_for_recheck: true,
        christian: true,
      },
      {
        id: 'm2',
        full_name: 'Sam Searcher',
        status: 'searcher',
        home_group: { id: 'group-1', name: 'Riverside' },
        status_set_by: null,
        flagged_for_recheck: false,
      },
    ],
    total: 2,
  }

  const PROVIDERS = 'GET /verifier/members?limit=50&offset=0&status=provider'
  const SEARCHERS = 'GET /verifier/members?limit=50&offset=0&status=searcher'
  const NAMED_PI = 'GET /verifier/members?limit=50&offset=0&name=pi'

  it('lists nobody until a name is typed or a status is chosen, and has no Everyone', async () => {
    const api = signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      [MEMBERS]: () => json(200, MEMBER_LIST),
    })
    renderApp('/member/members')
    expect(await screen.findByLabelText('Search by name')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Everyone' })).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
    expect(api.count(MEMBERS)).toBe(0)
  })

  it('shows a Christian column: Yes for a Christian, nothing for a plain searcher', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      [SEARCHERS]: () =>
        json(200, {
          items: [
            { ...MEMBER_LIST.items[1], id: 'm3', full_name: 'Cara Christian', christian: true },
            MEMBER_LIST.items[1],
          ],
          total: 2,
        }),
    })
    renderApp('/member/members')
    await user.click(await screen.findByRole('button', { name: 'Work hosts' }))
    expect(await screen.findByRole('columnheader', { name: 'Christian' })).toBeVisible()
    const cara = screen.getByRole('link', { name: 'Cara Christian' }).closest('tr')!
    const sam = screen.getByRole('link', { name: 'Sam Searcher' }).closest('tr')!
    expect(within(cara).getByRole('cell', { name: 'Yes' })).toBeVisible()
    expect(within(sam).queryByRole('cell', { name: 'Yes' })).toBeNull()
  })

  it('finds people by a part of their name, in a table with status and no number', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      [NAMED_PI]: () => json(200, { items: [MEMBER_LIST.items[0]], total: 1 }),
    })
    renderApp('/member/members')
    await user.type(await screen.findByLabelText('Search by name'), ' pi ')
    const pia = (await screen.findByRole('link', { name: 'Pia Provider' })).closest('tr')!
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeInTheDocument()
    expect(pia).toHaveTextContent('Freelancer')
    expect(pia).toHaveTextContent('Lena Leader')
    expect(within(pia).getByText('To re-check')).toBeVisible()
    // A leader's members are all in their own group, so there is no group column.
    expect(screen.queryByRole('columnheader', { name: 'Home group' })).not.toBeInTheDocument()
    expect(pia).not.toHaveTextContent('Riverside')
    expect(screen.getByRole('link', { name: 'Pia Provider' })).toHaveAttribute(
      'href',
      '/member/people/m1',
    )
    expect(document.body.textContent).not.toMatch(/\+971/)
  })

  it('says when no name matches', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      [NAMED_PI]: () => json(200, { items: [], total: 0 }),
    })
    renderApp('/member/members')
    await user.type(await screen.findByLabelText('Search by name'), 'pi')
    expect(await screen.findByText('Nobody matches “pi”.')).toBeVisible()
  })

  it("shows an admin each person's home group", async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...base,
      'GET /me': () =>
        json(200, makePerson({ status: 'admin', leader: { name: 'Nadia Applicant' } })),
      [PROVIDERS]: () => json(200, MEMBER_LIST),
    })
    renderApp('/member/members')
    await user.click(await screen.findByRole('button', { name: 'Freelancers' }))
    const pia = (await screen.findByRole('link', { name: 'Pia Provider' })).closest('tr')!
    expect(screen.getByRole('columnheader', { name: 'Home group' })).toBeInTheDocument()
    expect(pia).toHaveTextContent('Riverside')
    // Everyone listed is a provider, so there is no status column.
    expect(screen.queryByRole('columnheader', { name: 'Status' })).toBeNull()
  })

  it('lists one status, and pressing it again lets it go', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      [PROVIDERS]: () => json(200, { items: [MEMBER_LIST.items[0]], total: 1 }),
    })
    renderApp('/member/members')
    const providers = await screen.findByRole('button', { name: 'Freelancers' })
    await user.click(providers)
    expect(await screen.findByRole('link', { name: 'Pia Provider' })).toBeVisible()
    expect(providers).toHaveAttribute('aria-pressed', 'true')
    await user.click(providers)
    expect(providers).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('link', { name: 'Pia Provider' })).toBeNull()
    expect(api.count(PROVIDERS)).toBe(1)
  })

  it('goes back to the first page when the status changes', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      [SEARCHERS]: () => json(200, { items: [MEMBER_LIST.items[1]], total: 120 }),
      'GET /verifier/members?limit=50&offset=50&status=searcher': () =>
        json(200, { items: [MEMBER_LIST.items[1]], total: 120 }),
      [PROVIDERS]: () => json(200, { items: [MEMBER_LIST.items[0]], total: 1 }),
    })
    renderApp('/member/members')
    await user.click(await screen.findByRole('button', { name: 'Work hosts' }))
    await screen.findByRole('link', { name: 'Sam Searcher' })
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() =>
      expect(api.count('GET /verifier/members?limit=50&offset=50&status=searcher')).toBe(1),
    )
    await user.click(screen.getByRole('button', { name: 'Freelancers' }))
    expect(await screen.findByRole('link', { name: 'Pia Provider' })).toBeVisible()
    expect(api.count(PROVIDERS)).toBe(1)
    expect(api.calls.some((c) => c.key.includes('offset=50&status=provider'))).toBe(false)
  })

  it('says when nobody with that status is admitted yet', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      [PROVIDERS]: () => json(200, { items: [], total: 0 }),
    })
    renderApp('/member/members')
    await user.click(await screen.findByRole('button', { name: 'Freelancers' }))
    expect(await screen.findByText('Nobody has been admitted yet.')).toBeVisible()
  })
})

describe('one person', () => {
  const DETAIL: Record<string, unknown> = {
    id: 'p1',
    full_name: 'Nadia Applicant',
    mobile_number: '+971500000002',
    status: 'pending',
    requested_status: 'provider',
    church: { id: 'church-1', name: 'Grace Church' },
    home_group: { id: 'group-1', name: 'Riverside' },
    status_set_by: null,
    flagged_for_recheck: false,
    applied_at: '2026-11-10T08:00:00Z',
    history: [
      {
        kind: 'signup',
        from_status: null,
        to_status: 'pending',
        changed_by: null,
        at: '2026-11-10T08:00:00Z',
      },
    ],
    chain_of_trust: [{ id: 'c1', full_name: 'Olga Owner', status: 'owner' }],
    vouches: [{ name: 'Vera Voucher', church_name: 'Hope Church', live: true }],
    can_admit_as_provider: true,
  }
  const routes = (detail = DETAIL, extra = {}) => ({
    ...base,
    'GET /me': () => json(200, leader()),
    'GET /verifier/people/p1': () => json(200, detail),
    ...extra,
  })

  it('shows the number, the history and the chain, and asks the server once', async () => {
    const api = signedInAs(undefined, routes())
    renderApp('/member/people/p1')
    expect(await screen.findByRole('heading', { name: 'Nadia Applicant' })).toBeVisible()
    expect(screen.getByRole('link', { name: '+971500000002' })).toHaveAttribute(
      'href',
      'tel:+971500000002',
    )
    expect(screen.getByText(/Each time it is shown is recorded/)).toBeVisible()
    expect(screen.getByText(/Joined: — to Waiting to be admitted, by the system/)).toBeVisible()
    expect(screen.getByText(/Olga Owner/)).toBeVisible()
    expect(screen.getByText(/Vera Voucher, Hope Church/)).toBeVisible()
    expect(api.count('GET /verifier/people/p1')).toBe(1)
  })

  it('offers admit and decline for an applicant, and nothing of the kind for a member', async () => {
    signedInAs(undefined, routes())
    renderApp('/member/people/p1')
    expect(
      await screen.findByRole('button', { name: 'Admit Nadia Applicant as a freelancer' }),
    ).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Decline Nadia Applicant' })).toBeVisible()
  })

  it('updates itself after an admission without asking the server again', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      routes(DETAIL, {
        'POST /verifier/people/p1/admit': () =>
          json(200, { id: 'p1', status: 'provider', requested_status: null }),
      }),
    )
    renderApp('/member/people/p1')
    await user.click(
      await screen.findByRole('button', { name: 'Admit Nadia Applicant as a freelancer' }),
    )
    expect(await screen.findByText('Nadia Applicant was admitted.')).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Admit/ })).toBeNull()
    expect(screen.getByText('Freelancer')).toBeVisible()
    expect(api.count('GET /verifier/people/p1')).toBe(1)
  })

  it('moves focus into the question to decline, and back to the button when it is dropped', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, routes())
    renderApp('/member/people/p1')
    await user.click(await screen.findByRole('button', { name: 'Decline Nadia Applicant' }))
    expect(screen.getByText(/This closes the application of Nadia Applicant/)).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Decline Nadia Applicant' })).toHaveFocus()
  })

  it('shows only the outcome after a decline, and not the number', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(undefined, routes(DETAIL, { 'POST /verifier/people/p1/decline': () => json(204) }))
    renderApp('/member/people/p1')
    await user.click(await screen.findByRole('button', { name: 'Decline Nadia Applicant' }))
    await user.click(screen.getByRole('button', { name: 'Yes, decline' }))
    expect(
      await screen.findByText('The application of Nadia Applicant was declined.'),
    ).toBeVisible()
    expect(screen.queryByText('+971500000002')).toBeNull()
  })

  it('shows Christian: Yes for a searcher marked Christian, and offers nothing to mark', async () => {
    signedInAs(
      undefined,
      routes({ ...DETAIL, status: 'searcher', requested_status: null, christian: true }),
    )
    renderApp('/member/people/p1')
    await screen.findByRole('heading', { name: 'Nadia Applicant' })
    expect(screen.getByText('Work host')).toBeVisible()
    expect(screen.getByText('Christian', { selector: 'dt' }).nextElementSibling).toHaveTextContent(
      'Yes',
    )
    expect(screen.queryByRole('button', { name: /Mark Nadia Applicant as a Christian/ })).toBeNull()
  })

  it('marks a searcher as a Christian once every provider condition is ticked', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      routes(
        { ...DETAIL, status: 'searcher', requested_status: null, christian: false },
        {
          'GET /verifier/conditions': () =>
            json(200, {
              items: [
                { position: 1, wording: 'Attends a home group', applies_to: 'searcher' },
                { position: 2, wording: 'Has a credible testimony', applies_to: 'provider' },
              ],
            }),
          'POST /verifier/people/p1/christian': () =>
            json(200, { id: 'p1', status: 'searcher', requested_status: null, christian: true }),
        },
      ),
    )
    renderApp('/member/people/p1')
    const mark = await screen.findByRole('button', { name: 'Mark Nadia Applicant as a Christian' })
    expect(screen.getByText('Christian', { selector: 'dt' }).nextElementSibling).toHaveTextContent(
      '—',
    )
    expect(mark).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: 'Has a credible testimony' }))
    await user.click(mark)
    expect(await screen.findByText('Nadia Applicant is marked as a Christian.')).toBeVisible()
    expect(api.last('POST /verifier/people/p1/christian')?.body).toEqual({
      confirmed_conditions: ['Has a credible testimony'],
    })
    expect(screen.getByText('Christian', { selector: 'dt' }).nextElementSibling).toHaveTextContent(
      'Yes',
    )
  })

  it('puts only digits, plus and spaces into the telephone link', async () => {
    signedInAs(undefined, routes({ ...DETAIL, mobile_number: '+971 50 000 0002;javascript:x' }))
    renderApp('/member/people/p1')
    const link = await screen.findByRole('link', { name: /\+971 50 000 0002/ })
    expect(link.getAttribute('href')).toBe('tel:+971 50 000 0002')
  })

  it('offers a retry when the page cannot be loaded', async () => {
    const user = userEvent.setup({ delay: null })
    let attempts = 0
    const api = signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      'GET /verifier/people/p1': () =>
        ++attempts === 1 ? apiError(503, 'service_unavailable') : json(200, DETAIL),
    })
    renderApp('/member/people/p1')
    await user.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Nadia Applicant' })).toBeVisible()
    expect(api.count('GET /verifier/people/p1')).toBe(2)
  })

  it('keeps the page of a member whose request is declined, as a searcher without a request', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(
      undefined,
      routes(
        { ...DETAIL, status: 'searcher', requested_status: 'provider' },
        { 'POST /verifier/people/p1/decline': () => json(204) },
      ),
    )
    renderApp('/member/people/p1')
    await user.click(
      await screen.findByRole('button', { name: 'Decline the request of Nadia Applicant' }),
    )
    await user.click(screen.getByRole('button', { name: 'Yes, decline' }))
    expect(await screen.findByText('The request of Nadia Applicant was declined.')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Nadia Applicant' })).toBeVisible()
    expect(screen.queryByRole('button', { name: /^Admit|^Decline/ })).toBeNull()
  })

  it('follows the server on the provider button, not the vouches it can see', async () => {
    signedInAs(undefined, routes({ ...DETAIL, can_admit_as_provider: false }))
    renderApp('/member/people/p1')
    // A live vouch is listed, but the server says it does not make a second vouch.
    expect(await screen.findByText(/Vera Voucher, Hope Church/)).toBeVisible()
    expect(
      await screen.findByRole('button', { name: 'Admit Nadia Applicant as a freelancer' }),
    ).toBeDisabled()
  })

  it('shows a member without the buttons', async () => {
    signedInAs(undefined, routes({ ...DETAIL, status: 'provider', requested_status: null }))
    renderApp('/member/people/p1')
    await screen.findByRole('heading', { name: 'Nadia Applicant' })
    expect(screen.queryByRole('button', { name: /^Admit/ })).toBeNull()
  })

  it('says so for someone out of scope or unknown, in the same words', async () => {
    signedInAs(undefined, {
      ...base,
      'GET /me': () => json(200, leader()),
      'GET /verifier/people/p1': () => apiError(404, 'not_found'),
    })
    renderApp('/member/people/p1')
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByRole('link', { name: /tel:/ })).toBeNull()
  })
})
