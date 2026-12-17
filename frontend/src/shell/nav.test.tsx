import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { PersonStatus } from '../api/types'
import { markHintsSeen } from '../pages/person/FirstHints'
import { json, makePerson, renderApp, signedInAs } from '../testUtils'
import { atLeast, navFor } from './nav'

// docs/design-system.md, section 2.2: what each status sees in the top bar.

const STATUSES: PersonStatus[] = [
  'revoked',
  'pending',
  'searcher',
  'provider',
  'verifier',
  'admin',
  'owner',
]

/** The group ids each status must have, and so which it must not. */
const GROUPS: Record<PersonStatus, string[]> = {
  revoked: [],
  // Shown switched off until they are admitted.
  pending: ['find', 'services'],
  searcher: ['find'],
  provider: ['find', 'services'],
  verifier: ['find', 'services', 'church'],
  // An ADMIN or the OWNER who leads no group has no Leader tab.
  admin: ['find', 'services', 'admin'],
  owner: ['find', 'services', 'admin', 'owner'],
}

describe('navFor', () => {
  it.each(STATUSES)('gives a %s exactly its own groups, in order', (status) => {
    const person = makePerson({ status })
    expect(navFor(person).map((group) => group.id)).toEqual(GROUPS[status])
  })

  it('switches off the Use section for an applicant, and only for them', () => {
    expect(navFor(makePerson({ status: 'pending' })).every((group) => group.disabled)).toBe(true)
    for (const status of ['searcher', 'provider', 'owner'] as const) {
      expect(navFor(makePerson({ status })).some((group) => group.disabled)).toBe(false)
    }
  })

  it('gives an ADMIN or the OWNER who leads their group the Leader tab too', () => {
    for (const status of ['admin', 'owner'] as const) {
      const person = makePerson({ status, leader: { name: 'Nadia Applicant' } })
      expect(navFor(person).map((group) => group.id)).toContain('church')
    }
  })

  it('never lists a link twice in one group, whatever the status', () => {
    for (const status of STATUSES) {
      for (const group of navFor(makePerson({ status, leader: { name: 'Nadia Applicant' } }))) {
        const links = group.links.map((l) => l.to)
        expect(new Set(links).size).toBe(links.length)
      }
    }
  })

  it('offers the invitation link only to a leader of a group', () => {
    const leads = makePerson({ status: 'verifier', full_name: 'Lena Leader' })
    const other = makePerson({
      status: 'admin',
      full_name: 'Someone Else',
      leader: { name: 'Lena Leader' },
    })
    const church = (p: typeof leads) =>
      navFor(p)
        .find((group) => group.id === 'church')
        ?.links.map((l) => l.to)
    expect(church(leads)).toContain('/member/invitations')
    expect(church(other)).toBeUndefined()
  })

  it('keeps the owner screens to the owner and the reports to an admin and above', () => {
    const paths = (status: PersonStatus) =>
      navFor(makePerson({ status })).flatMap((group) => group.links.map((l) => l.to))
    expect(paths('admin')).toContain('/member/reports')
    expect(paths('admin')).not.toContain('/member/churches')
    expect(paths('owner')).toContain('/member/churches')
    expect(paths('verifier')).not.toContain('/member/reports')
  })

  it('orders the statuses, and puts a revoked or pending person below every one', () => {
    expect(atLeast({ status: 'provider' }, 'searcher')).toBe(true)
    expect(atLeast({ status: 'searcher' }, 'provider')).toBe(false)
    expect(atLeast({ status: 'revoked' }, 'searcher')).toBe(false)
    expect(atLeast({ status: 'pending' }, 'searcher')).toBe(false)
  })
})

const quiet = {
  'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 2 }),
}
const as = (status: PersonStatus, extra = {}) =>
  signedInAs(undefined, { ...quiet, 'GET /me': () => json(200, makePerson({ status, ...extra })) })
/** An OWNER who leads their own group, and so has every tab. */
const LEADING = { leader: { name: 'Nadia Applicant' } }

describe('the top bar', () => {
  // The first-login hints on Home repeat some of the bar's links; these tests are about the bar.
  beforeEach(() => {
    for (const role of ['searcher', 'provider', 'verifier', 'admin', 'owner'] as const) {
      markHintsSeen(makePerson().id, role)
    }
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('takes a provider straight to their profile from the spade, with no menu', async () => {
    as('provider')
    renderApp('/member')
    const spade = await screen.findByRole('link', { name: 'Profile' })
    expect(spade).toHaveAttribute('href', '/member/profile')
    expect(screen.queryByRole('button', { name: 'My services' })).toBeNull()
  })

  it('takes a provider to the ratings given to them, and a searcher to the ones they gave', async () => {
    as('provider')
    const { unmount } = renderApp('/member')
    expect(await screen.findByRole('link', { name: 'My ratings' })).toHaveAttribute(
      'href',
      '/member/ratings',
    )
    unmount()
    as('searcher')
    renderApp('/member')
    expect(await screen.findByRole('link', { name: 'Ratings' })).toHaveAttribute(
      'href',
      '/member/ratings-given',
    )
  })

  it('opens the Trust model under the bars: the conditions, then the rules of each role', async () => {
    const user = userEvent.setup()
    signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, makePerson({ status: 'searcher' })),
      'GET /trust-model/conditions': () =>
        json(200, {
          items: [
            { applies_to: 'searcher', position: 1, wording: 'Attends a home group' },
            { applies_to: 'provider', position: 1, wording: 'Has a credible testimony' },
          ],
        }),
    })
    renderApp('/member')
    const link = await screen.findByRole('button', { name: 'Trust model' })
    expect(link).toHaveAttribute('aria-expanded', 'false')
    await user.click(link)
    expect(link).toHaveAttribute('aria-expanded', 'true')
    const panel = screen.getByRole('main')
    expect(
      within(panel).getByRole('heading', { name: 'Trust model', level: 2 }),
    ).toBeInTheDocument()
    expect(await within(panel).findByText('Attends a home group')).toBeInTheDocument()
    // The searcher conditions, then the ones a provider also meets (D-66).
    expect(within(panel).getByText('Has a credible testimony')).toBeInTheDocument()
    expect(within(panel).getByRole('heading', { name: 'Everyone admitted' })).toBeInTheDocument()
    expect(within(panel).getByRole('heading', { name: 'A provider also' })).toBeInTheDocument()
    for (const role of ['Everyone', 'Work hosts', 'Freelancers', 'Verifiers', 'Admins', 'Owner']) {
      expect(within(panel).getByRole('heading', { name: role, level: 4 })).toBeInTheDocument()
    }
    expect(within(panel).getByRole('heading', { name: 'Trust model' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('heading', { name: 'Trust model', level: 2 })).toBeNull()
    expect(link).toHaveFocus()
  })

  it('opens the Trust model with the mission statement of initial.json', async () => {
    const user = userEvent.setup()
    signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, makePerson({ status: 'searcher' })),
      'GET /app/config': () =>
        json(200, {
          terminology: { profile: 'default', terms: {} },
          app: { min_version: '1.0.0', latest_version: '1.0.0' },
          mission_statement: 'Skills serves the {homegroups} of Grace.',
        }),
      'GET /trust-model/conditions': () => json(200, { items: [] }),
    })
    renderApp('/member')
    await user.click(await screen.findByRole('button', { name: 'Trust model' }))
    const panel = screen.getByRole('main')
    expect(await within(panel).findByText('Skills serves the home groups of Grace.')).toBeVisible()
  })

  it('gives a revoked person no Trust model', async () => {
    as('revoked')
    renderApp('/member')
    await screen.findByRole('button', { name: 'Log out' })
    expect(screen.queryByRole('button', { name: 'Trust model' })).toBeNull()
  })

  it('has no My services for a searcher and no Leader menu for a provider', async () => {
    as('searcher')
    renderApp('/member')
    await screen.findByRole('link', { name: /Notifications/ })
    expect(screen.queryByRole('link', { name: 'Profile' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Leader' })).toBeNull()
  })

  it('shows a revoked person only privacy and log out', async () => {
    as('revoked')
    renderApp('/member')
    await screen.findByRole('button', { name: 'Log out' })
    expect(screen.getByRole('link', { name: 'Privacy' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Notifications/ })).toBeNull()
    expect(screen.queryByRole('link', { name: 'My account' })).toBeNull()
  })

  it('puts the groups in a toolbar, under Use and Lead, with no name search in the bars', async () => {
    // A desktop: one bar.
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    as('owner', LEADING)
    renderApp('/member')
    const toolbar = (await screen.findByRole('link', { name: 'Owner' })).closest('.toolbar')
    expect(toolbar).not.toBeNull()
    const sections = [...toolbar!.querySelectorAll('.toolbar-section')]
    expect(sections.map((s) => s.querySelector('.toolbar-label')?.textContent)).toEqual([
      'Use',
      'Lead',
    ])
    expect(
      within(sections[0] as HTMLElement).getByRole('link', { name: 'Search skills' }),
    ).toBeInTheDocument()
    expect(
      within(sections[1] as HTMLElement).getByRole('link', { name: 'Leader' }),
    ).toHaveAttribute('href', '/member/leader')
    // A desktop has one bar: Skills, the groups, the bell and the profile icon.
    const bar = toolbar as HTMLElement
    expect(screen.getAllByRole('banner')).toEqual([bar])
    expect(within(bar).getByRole('link', { name: 'Skills' })).toBeInTheDocument()
    expect(within(bar).getByRole('link', { name: /Notifications/ })).toBeInTheDocument()
    expect(within(bar).getByRole('button', { name: 'Account' })).toBeInTheDocument()
    // The icons of the Use group say what they are when the pointer rests on them.
    expect(within(bar).getByRole('link', { name: 'Search skills' })).toHaveAttribute(
      'title',
      'Search',
    )
    expect(within(bar).getByRole('link', { name: 'My ratings' })).toHaveAttribute(
      'title',
      'My ratings',
    )
    expect(within(bar).getByRole('link', { name: 'Profile' })).toHaveAttribute('title', 'Profile')
    expect(screen.queryByRole('search')).toBeNull()
  })

  it('shows an applicant the Use section switched off, and their status as Pending', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    as('pending')
    renderApp('/member')
    const search = await screen.findByRole('button', { name: 'Search skills' })
    const bar = search.closest('.toolbar') as HTMLElement
    expect(within(bar).getByText('Use')).toBeInTheDocument()
    expect(within(bar).queryByText('Lead')).toBeNull()
    for (const name of ['Search skills', 'Ratings', 'Profile']) {
      expect(within(bar).getByRole('button', { name })).toBeDisabled()
    }
    expect(search).toHaveAttribute('title', 'Search: available once you are admitted')
    expect(within(bar).queryByRole('link', { name: 'Search skills' })).toBeNull()
    // The status is a tag in its role's colour, after the word Status.
    expect(bar.querySelector('.toolbar-status')).toHaveTextContent('Status: Pending')
    expect(within(bar).getByText('Pending')).toHaveClass('status-tag', 'status-tag--pending')
  })

  it('shows how many things wait in Leader, Admin and Owner', async () => {
    signedInAs(undefined, {
      ...quiet,
      'GET /me': () => json(200, makePerson({ status: 'owner', ...LEADING })),
      'GET /me/to-do': () => json(200, { leader: 3, admin: 0, owner: 120 }),
    })
    renderApp('/member')
    expect(await screen.findByRole('link', { name: 'Leader (3 waiting)' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument()
    const owner = screen.getByRole('link', { name: 'Owner (120 waiting)' })
    expect(owner.querySelector('.navgroup-count')).toHaveTextContent('99+')
  })

  it('shows a searcher no Lead section', async () => {
    as('searcher')
    renderApp('/member')
    expect(await screen.findByText('Use')).toBeInTheDocument()
    expect(screen.queryByText('Lead')).toBeNull()
  })

  it('on a phone puts the groups behind one Menu button, Leader as a tab', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    const user = userEvent.setup()
    as('verifier')
    renderApp('/member')
    const menu = await screen.findByRole('button', { name: 'Menu' })
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById('site-menu')).toHaveAttribute('data-open', 'false')
    await user.click(menu)
    const panel = document.getElementById('site-menu') as HTMLElement
    expect(panel).toHaveAttribute('data-open', 'true')
    expect(within(panel).getByRole('link', { name: 'Leader' })).toHaveAttribute(
      'href',
      '/member/leader',
    )
    expect(within(panel).queryByRole('link', { name: 'Join requests' })).toBeNull()
    await user.keyboard('{Escape}')
    expect(menu).toHaveAttribute('aria-expanded', 'false')
    expect(menu).toHaveFocus()
  })
})

describe('the pages of the Leader, Admin and Owner tabs', () => {
  it('show their screens as buttons, and the tab is current there and on those screens', async () => {
    as('owner')
    const { unmount } = renderApp('/member/admin')
    expect(await screen.findByRole('heading', { level: 1, name: 'Admin' })).toBeVisible()
    const main = within(screen.getByRole('main'))
    expect(main.getByRole('button', { name: 'Existing home groups' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(main.getByRole('button', { name: 'Reports' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('aria-current', 'page')
    unmount()
    as('owner')
    renderApp('/member/owner')
    expect(await screen.findByRole('heading', { level: 1, name: 'Owner' })).toBeVisible()
    expect(
      within(screen.getByRole('main')).getByRole('button', { name: 'Missing skills labels' }),
    ).toBeVisible()
  })

  it('open a screen in a panel under its row, and close it again', async () => {
    const user = userEvent.setup()
    as('verifier')
    renderApp('/member/leader')
    const row = await screen.findByRole('button', { name: 'Join requests' })
    const panel = document.getElementById(row.getAttribute('aria-controls')!) as HTMLElement
    expect(panel).not.toBeVisible()
    await user.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(await within(panel).findByRole('heading', { name: 'Join requests' })).toBeInTheDocument()
    expect(document.title).toMatch(/^Leader/)
    await user.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'false')
    expect(panel).toBeEmptyDOMElement()
  })

  it('are closed to a status below them', async () => {
    as('verifier')
    renderApp('/member/admin')
    expect(await screen.findByText(/^Welcome/)).toBeVisible()
  })
})

describe('the tiles of the member home', () => {
  it.each([
    ['searcher', ['+\u00a0Volunteer']],
    ['provider', ['+\u00a0Volunteer']],
  ] as const)('are only what the bars do not have, for a %s', async (status, first) => {
    as(status)
    renderApp('/member')
    await screen.findByRole('heading', { name: /^Welcome/ })
    const tiles = [...document.querySelectorAll('.tiles a')].map((a) => a.textContent)
    expect(tiles).toEqual(first)
    expect(screen.getByText(/^Organisation: .+, Home group: .+$/)).toBeVisible()
  })
})

describe('the Admin tab', () => {
  it('explains Join requests, To re-check, Revoked and Reports behind an info icon', async () => {
    as('owner')
    renderApp('/member/admin')
    for (const name of ['Join requests', 'To re-check', 'Revoked', 'Reports']) {
      const info = await screen.findByRole('button', { name: `About ${name}` })
      expect(info).toHaveAccessibleDescription(/\w+/)
    }
  })
})

describe('the Owner tab', () => {
  it('puts the sentence that explains each screen behind an info icon by its name', async () => {
    as('owner', LEADING)
    renderApp('/member/owner')
    for (const name of [
      'Who saw phone numbers',
      'Missing skills labels',
      'Admin handovers',
      'Handover role',
    ]) {
      const info = await screen.findByRole('button', { name: `About ${name}` })
      expect(info).toHaveAccessibleDescription(/\w+/)
    }
    expect(screen.getAllByRole('button', { name: /^About / })).toHaveLength(5)
  })
})
