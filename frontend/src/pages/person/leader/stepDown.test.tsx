import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { json, makePerson, renderApp, signedInAs } from '../../../testUtils'

const quiet = {
  'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
  'GET /churches/church-1/home-groups': () =>
    json(200, { items: [{ id: 'group-1', name: 'Riverside', leader_name: 'Lena Leader' }] }),
  'GET /home-groups/group-1/location': () => json(200, { location: null, can_edit: true }),
  'GET /group-requests?limit=50&offset=0': () => json(200, { items: [], total: 0 }),
}
const LENA = () => json(200, makePerson({ status: 'verifier', full_name: 'Lena Leader' }))
const REQUEST = {
  id: 's1',
  leader: { id: 'lena', name: 'Lena Leader' },
  group: { id: 'group-1', name: 'Riverside' },
  church: { id: 'church-1', name: 'Grace Church' },
  reason: 'Moving to Abu Dhabi',
  created_at: '2026-12-13T08:00:00Z',
}
const row = (id: string, name: string, status: string, group: string, groupName: string) => ({
  id,
  full_name: name,
  status,
  home_group: { id: group, name: groupName },
  status_set_by: null,
  flagged_for_recheck: false,
})

describe('a group leader asks to step down', () => {
  it('asks with a reason on My home group, and can withdraw', async () => {
    const user = userEvent.setup({ delay: null })
    let open = false
    const api = signedInAs(undefined, {
      ...quiet,
      'GET /me': LENA,
      'GET /step-down-requests/mine': () => json(200, { request: open ? REQUEST : null }),
      'POST /step-down-requests': () => {
        open = true
        return json(201, REQUEST)
      },
      'POST /step-down-requests/s1/withdraw': () => {
        open = false
        return json(204)
      },
    })
    renderApp('/member/group')
    await user.click(await screen.findByRole('button', { name: 'Ask to step down' }))
    await user.type(screen.getByRole('textbox', { name: /Reason/ }), 'Moving to Abu Dhabi')
    await user.click(screen.getByRole('button', { name: 'Send to the admin' }))
    expect(await screen.findByText(/You asked to step down on/)).toBeVisible()
    expect(api.calls.find((c) => c.key === 'POST /step-down-requests')?.body).toEqual({
      reason: 'Moving to Abu Dhabi',
    })
    await user.click(screen.getByRole('button', { name: 'Withdraw the request' }))
    expect(await screen.findByRole('button', { name: 'Ask to step down' })).toBeVisible()
    expect(api.count('POST /step-down-requests/s1/withdraw')).toBe(1)
  })

  it('cannot ask for a new group while leading one', async () => {
    signedInAs(undefined, {
      ...quiet,
      'GET /me': LENA,
    })
    renderApp('/member/group-requests')
    expect(
      await screen.findByText(/You lead Riverside. To start a new home group, first ask to step/),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Go to My home group' })).toBeVisible()
    expect(screen.queryByLabelText(/^Name of the/)).toBeNull()
  })
})

describe('the admin decides', () => {
  it('appoints a member of another group, who moves in', async () => {
    const user = userEvent.setup({ delay: null })
    let decided = false
    const api = signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, makePerson({ status: 'admin', full_name: 'Ada Admin' })),
      'GET /step-down-requests': () => json(200, { items: decided ? [] : [REQUEST] }),
      'GET /verifier/members?limit=50&offset=0&church_id=church-1': () =>
        json(200, {
          items: [
            row('lena', 'Lena Leader', 'verifier', 'group-1', 'Riverside'),
            row('hal', 'Hal Harbour', 'verifier', 'g2', 'Harbour'),
            row('pia', 'Pia Provider', 'provider', 'g2', 'Harbour'),
          ],
          total: 3,
        }),
      'POST /step-down-requests/s1/appoint': () => {
        decided = true
        return json(204)
      },
    })
    renderApp('/member/step-down-requests')
    const item = await screen.findByRole('region', { name: 'Lena Leader' })
    expect(within(item).getByText('“Moving to Abu Dhabi”')).toBeVisible()
    const appoint = within(item).getByRole('button', { name: 'Appoint' })
    expect(appoint).toBeDisabled()
    await within(item).findByRole('option', { name: 'Pia Provider · Freelancer · Harbour' })
    // Neither the leader stepping down nor the leader of another group can be chosen.
    expect(within(item).queryByRole('option', { name: /^Lena Leader/ })).toBeNull()
    expect(within(item).queryByRole('option', { name: /^Hal Harbour/ })).toBeNull()
    await user.selectOptions(within(item).getByLabelText('Leads Riverside next'), 'pia')
    await user.selectOptions(within(item).getByLabelText('Lena Leader stays in it as'), 'searcher')
    await user.click(appoint)
    expect(await screen.findByText('Pia Provider leads Riverside now.')).toBeVisible()
    expect(api.calls.find((c) => c.key === 'POST /step-down-requests/s1/appoint')?.body).toEqual({
      successor_id: 'pia',
      former_leader_status: 'searcher',
    })
  })

  it('declines', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, makePerson({ status: 'admin', full_name: 'Ada Admin' })),
      'GET /step-down-requests': () => json(200, { items: [REQUEST] }),
      'GET /verifier/members?limit=50&offset=0&church_id=church-1': () =>
        json(200, { items: [], total: 0 }),
      'POST /step-down-requests/s1/decline': () => json(204),
    })
    renderApp('/member/step-down-requests')
    await user.click(await screen.findByRole('button', { name: 'Decline' }))
    expect(await screen.findByText(/You declined the request of Lena Leader/)).toBeVisible()
    expect(api.count('POST /step-down-requests/s1/decline')).toBe(1)
  })
})
