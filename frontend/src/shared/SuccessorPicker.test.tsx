import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { ApiError } from '../api/http'
import { t } from '../i18n'
import { apiError, json, mockApi } from '../testUtils'
import {
  SuccessorPicker,
  successorRefused,
  useSuccessors,
  type LeftOut,
  type SuccessorScope,
} from './SuccessorPicker'

const GROUP = 'GET /verifier/members?limit=50&offset=0&home_group_id=g1'
const CHURCH = 'GET /verifier/members?limit=50&offset=0&church_id=c1'

const row = (id: string, name: string, status = 'searcher') => ({
  id,
  full_name: name,
  status,
  home_group: { id: 'g1', name: 'Riverside' },
  status_set_by: null,
  flagged_for_recheck: false,
})

/** A screen of its own that chooses a successor, the way the five screens do. */
function Harness({
  scope = { group: 'g1' },
  leaveOut = 'p1',
  status,
  noteAfter,
}: {
  scope?: SuccessorScope
  leaveOut?: LeftOut
  status?: boolean
  noteAfter?: boolean
}) {
  const [value, setValue] = useState('')
  const successors = useSuccessors({ scope, leaveOut })
  return (
    <>
      <SuccessorPicker
        successors={successors}
        label="New leader"
        name="successor"
        value={value}
        onChange={setValue}
        choose="Choose a member…"
        more="admin.groups.more"
        nobody={<p>Nobody to choose.</p>}
        status={status}
        noteAfter={noteAfter}
      />
      <p>Chosen: {value || 'none'}</p>
      <p>List: {successors.query.status}</p>
    </>
  )
}

function show(
  children: ReactNode,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  return render(<QueryClientProvider client={client}>{children}</QueryClientProvider>)
}

describe('the choice of a successor', () => {
  it('offers everyone but the person being replaced, each with their status', async () => {
    const user = userEvent.setup({ delay: null })
    mockApi({
      [GROUP]: () =>
        json(200, {
          items: [row('p1', 'Lena Leader', 'verifier'), row('p2', 'Pia Provider', 'provider')],
          total: 2,
        }),
    })
    show(<Harness />)
    expect(
      await screen.findByRole('option', { name: `Pia Provider · ${t('status.provider')}` }),
    ).toBeVisible()
    expect(screen.queryByRole('option', { name: /Lena Leader/ })).toBeNull()
    expect(screen.getByRole('option', { name: 'Choose a member…' })).toBeVisible()
    await user.selectOptions(screen.getByLabelText('New leader'), 'p2')
    expect(screen.getByText('Chosen: p2')).toBeVisible()
  })

  it('leaves out a person told by a test of their row, keeping a namesake', async () => {
    mockApi({
      [GROUP]: () =>
        json(200, {
          items: [row('p1', 'Lena Leader', 'verifier'), row('p5', 'Lena Leader', 'searcher')],
          total: 2,
        }),
    })
    show(<Harness leaveOut={(m) => m.full_name === 'Lena Leader' && m.status === 'verifier'} />)
    expect(
      await screen.findByRole('option', { name: `Lena Leader · ${t('status.searcher')}` }),
    ).toBeVisible()
    expect(
      screen.queryByRole('option', { name: `Lena Leader · ${t('status.verifier')}` }),
    ).toBeNull()
  })

  it('asks for the members of a church when the scope is a church', async () => {
    const api = mockApi({ [CHURCH]: () => json(200, { items: [row('p2', 'Sam')], total: 1 }) })
    show(<Harness scope={{ church: 'c1' }} />)
    expect(
      await screen.findByRole('option', { name: `Sam · ${t('status.searcher')}` }),
    ).toBeVisible()
    expect(api.count(CHURCH)).toBe(1)
  })

  it('asks for nothing while the group is not known', () => {
    const api = mockApi({})
    show(<Harness scope={{ group: undefined }} />)
    expect(api.calls).toHaveLength(0)
  })

  it('offers nobody from the whole members list while the group is not known', () => {
    mockApi({})
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    // The cache of the members of the caller's whole scope, as the group requests screen leaves it.
    client.setQueryData(['members', 1, '', ''], {
      items: [row('p1', 'Lena Leader'), row('p2', 'Pia Provider')],
      total: 2,
    })
    show(<Harness scope={{ group: undefined }} />, client)
    expect(screen.queryByText('Pia Provider (searcher)', { exact: false })).toBeNull()
    expect(screen.queryByLabelText('New leader')).toBeNull()
  })

  it('says so when there is nobody but the person being replaced', async () => {
    mockApi({ [GROUP]: () => json(200, { items: [row('p1', 'Lena Leader')], total: 1 }) })
    show(<Harness />)
    expect(await screen.findByText('Nobody to choose.')).toBeVisible()
    expect(screen.queryByLabelText('New leader')).toBeNull()
  })
})

describe('a long list', () => {
  const firstPage = Array.from({ length: 50 }, (_, i) => row(`p${i + 2}`, `Member ${i + 2}`))

  it('asks only for the first page, and says how much of it is shown', async () => {
    const api = mockApi({ [GROUP]: () => json(200, { items: firstPage, total: 120 }) })
    show(<Harness />)
    expect(await screen.findByText(t('admin.groups.more', { count: 50, total: 120 }))).toHaveClass(
      'hint',
    )
    expect(screen.getAllByRole('option')).toHaveLength(51)
    expect(api.calls.map((c) => c.key)).toEqual([GROUP])
  })

  it('puts the note above the list, or under it when asked', async () => {
    mockApi({ [GROUP]: () => json(200, { items: firstPage, total: 120 }) })
    const { unmount } = show(<Harness />)
    const note = await screen.findByText(/Only the first 50/)
    expect(
      note.compareDocumentPosition(screen.getByLabelText('New leader')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    unmount()
    show(<Harness noteAfter />)
    const after = await screen.findByText(/Only the first 50/)
    expect(
      after.compareDocumentPosition(screen.getByLabelText('New leader')) &
        Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy()
  })

  it('says nothing of a cut when the whole list is shown', async () => {
    mockApi({ [GROUP]: () => json(200, { items: firstPage, total: 50 }) })
    show(<Harness />)
    await screen.findByLabelText('New leader')
    expect(screen.queryByText(/Only the first/)).toBeNull()
  })
})

describe('loading and failing', () => {
  it('says it is loading, then offers a retry after a failure, which loads the list', async () => {
    const user = userEvent.setup({ delay: null })
    let fail = true
    mockApi({
      [GROUP]: () =>
        fail ? apiError(500, 'server_error') : json(200, { items: [row('p2', 'Sam')], total: 1 }),
    })
    show(<Harness />)
    expect(screen.getByRole('status')).toHaveTextContent(t('loading'))
    const alert = await screen.findByRole('alert')
    // Nothing was submitted, so the failure does not take the focus.
    expect(alert).not.toHaveFocus()
    expect(screen.queryByLabelText('New leader')).toBeNull()
    fail = false
    await user.click(screen.getByRole('button', { name: t('common.retry') }))
    expect(
      await screen.findByRole('option', { name: `Sam · ${t('status.searcher')}` }),
    ).toBeVisible()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('leaves loading and failing to the screen when it says them once for several lists', async () => {
    mockApi({ [GROUP]: () => apiError(500, 'server_error') })
    show(<Harness status={false} />)
    expect(screen.queryByText(t('loading'))).toBeNull()
    // Once the load has failed, neither the list nor an alert of its own appears.
    expect(await screen.findByText('List: error')).toBeVisible()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByLabelText('New leader')).toBeNull()
  })
})

describe('the words for a refused successor', () => {
  const refusal = (code: string) => new ApiError(422, code, 'server message')

  it('puts "not a member" in the words the screen gives', () => {
    expect(successorRefused(refusal('successor_not_member'), 'admin.error.notMember')).toBe(
      t('admin.error.notMember'),
    )
    expect(successorRefused(refusal('successor_not_member'), 'handover.error.member')).toBe(
      t('handover.error.member'),
    )
  })

  it('leaves any other refusal to the screen', () => {
    expect(successorRefused(refusal('state_changed'), 'admin.error.notMember')).toBeNull()
    expect(successorRefused(new Error('offline'), 'admin.error.notMember')).toBeNull()
  })
})
