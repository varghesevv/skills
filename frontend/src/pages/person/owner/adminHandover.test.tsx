import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { json, makePerson, renderApp, signedInAs } from '../../../testUtils'

const MINE = 'GET /admin-handover/mine'
const OPEN = 'GET /admin-handover'
const CHURCH_MEMBERS = 'GET /verifier/members?limit=50&offset=0&church_id=church-1'
const GROUP_MEMBERS = 'GET /verifier/members?limit=50&offset=0&home_group_id=group-1'
const NOTES = 'GET /me/notifications?limit=50'
const quiet = { [NOTES]: () => json(200, { items: [], total: 0, unread_count: 0 }) }

const row = (id: string, name: string, status: string) => ({
  id,
  full_name: name,
  status,
  home_group: { id: 'group-1', name: 'Riverside' },
  status_set_by: null,
  flagged_for_recheck: false,
})
const REQUEST = {
  id: 'r1',
  admin: { id: 'ada', name: 'Ada Admin' },
  church: { id: 'church-1', name: 'Grace Church' },
  new_admin: { id: 'sam', name: 'Sam Successor' },
  successor_leader: { id: 'lia', name: 'Lia Leader' },
  former_admin_status: 'provider',
  reason: 'Moving abroad',
  created_at: '2026-12-11T08:00:00Z',
}

const admin = (extra = {}) => ({
  ...quiet,
  'GET /me': () =>
    json(
      200,
      makePerson({
        id: 'ada',
        status: 'admin',
        full_name: 'Ada Admin',
        leader: { name: 'Ada Admin' },
      }),
    ),
  [MINE]: () => json(200, { request: null }),
  [CHURCH_MEMBERS]: () =>
    json(200, {
      items: [row('ada', 'Ada Admin', 'admin'), row('sam', 'Sam Successor', 'provider')],
      total: 2,
    }),
  [GROUP_MEMBERS]: () =>
    json(200, {
      items: [row('ada', 'Ada Admin', 'admin'), row('lia', 'Lia Leader', 'searcher')],
      total: 2,
    }),
  ...extra,
})
const owner = (extra = {}) => ({
  ...quiet,
  'GET /me': () =>
    json(200, makePerson({ id: 'olive', status: 'owner', full_name: 'Olive Owner' })),
  [OPEN]: () => json(200, { items: [REQUEST] }),
  ...extra,
})

describe('an ADMIN asking to hand over', () => {
  it('finds it under Admin, names who takes over, and waits for the OWNER', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, admin({ 'POST /admin-handover': () => json(201, REQUEST) }))
    renderApp('/member/admin-handover')
    expect(await screen.findByRole('link', { name: 'Hand over Admin role' })).toHaveAttribute(
      'href',
      '/member/admin-handover',
    )
    const submit = await screen.findByRole('button', { name: 'Ask the owner' })
    expect(submit).toBeDisabled()
    await user.selectOptions(screen.getByLabelText(/^New admin of your/i), 'sam')
    expect(submit).toBeDisabled() // their group has others in it: a new leader is needed
    await user.selectOptions(screen.getByLabelText(/^New leader of your/i), 'lia')
    await user.type(screen.getByLabelText('Reason (optional)'), 'Moving abroad')
    await user.click(submit)
    expect(await screen.findByText(/Nothing changes until the owner accepts it/)).toBeVisible()
    expect(api.last('POST /admin-handover')?.body).toEqual({
      new_admin_id: 'sam',
      successor_leader_id: 'lia',
      former_admin_status: 'provider',
      reason: 'Moving abroad',
    })
  })

  it('shows a waiting request, which they can withdraw', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      undefined,
      admin({
        [MINE]: () => json(200, { request: REQUEST }),
        'POST /admin-handover/r1/withdraw': () => json(204),
      }),
    )
    renderApp('/member/admin-handover')
    expect(await screen.findByText('New admin: Sam Successor')).toBeVisible()
    expect(screen.getByText('Reason: Moving abroad')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Withdraw the request' }))
    expect(await screen.findByText('You withdrew your request.')).toBeVisible()
    expect(api.count('POST /admin-handover/r1/withdraw')).toBe(1)
  })

  it('tells the OWNER to hand over the OWNER role instead', async () => {
    const api = signedInAs(undefined, owner())
    renderApp('/member/admin-handover')
    expect(await screen.findByText(/you hand over the owner role instead/i)).toBeVisible()
    expect(api.count(MINE)).toBe(0)
  })
})

describe('the OWNER deciding', () => {
  it('finds the requests under Owner and accepts one after confirming', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, owner({ 'POST /admin-handover/r1/accept': () => json(204) }))
    renderApp('/member/admin-handovers')
    expect(await screen.findByRole('link', { name: 'Admin handovers' })).toHaveAttribute(
      'href',
      '/member/admin-handovers',
    )
    const item = await screen.findByRole('region', { name: 'Ada Admin' })
    expect(within(item).getByText('New leader of the home group: Lia Leader')).toBeVisible()
    await user.click(within(item).getByRole('button', { name: 'Accept' }))
    expect(api.count('POST /admin-handover/r1/accept')).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Yes, accept' }))
    expect(await screen.findByText('Sam Successor is the admin of Grace Church now.')).toBeVisible()
    expect(api.count('POST /admin-handover/r1/accept')).toBe(1)
  })

  it('declines one', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, owner({ 'POST /admin-handover/r1/decline': () => json(204) }))
    renderApp('/member/admin-handovers')
    await user.click(await screen.findByRole('button', { name: 'Decline' }))
    expect(await screen.findByText(/You declined the request of Ada Admin/)).toBeVisible()
    expect(api.count('POST /admin-handover/r1/decline')).toBe(1)
  })

  it('says when nobody is asking', async () => {
    signedInAs(undefined, owner({ [OPEN]: () => json(200, { items: [] }) }))
    renderApp('/member/admin-handovers')
    expect(await screen.findByText('No admin is asking to hand over.')).toBeVisible()
  })
})
