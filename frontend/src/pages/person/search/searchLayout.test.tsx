import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { LabelOut } from '../../../api/types'
import { json, makePerson as makeMeAsPerson, renderApp, signedInAs } from '../../../testUtils'
import { ALL_LABELS } from '../provider/testData'
import { makeResult, page } from './testData'

// The search page as agreed in the GUI refactor: skill ticks with icons and a skill search box,
// "group: part" skills grouped first, Filters a closable column with Clear filters beside its
// heading, a Results heading, the currency beside the title and the rating as stars.

const ME_ID = '99999999-9999-9999-9999-999999999999'
const BASE = 'GET /search/freelancers?page=1&page_size=12'
const ui = () => userEvent.setup({ delay: null })

const skill = (id: string, name: string): LabelOut => ({
  id,
  label_name: name,
  label_type: 'skill',
  is_active: true,
})
const LABELS: LabelOut[] = [
  ...ALL_LABELS,
  skill('re1', 'Real estate: Buying'),
  skill('re2', 'Real estate: Renting'),
]

function desktop(wide: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: wide,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

function asMember(routes: Parameters<typeof signedInAs>[1] = {}) {
  return signedInAs(undefined, {
    'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
    'GET /me': () => json(200, makeMeAsPerson({ status: 'searcher', id: ME_ID })),
    'GET /labels': () => json(200, LABELS),
    'GET /churches': () => json(200, { items: [] }),
    [BASE]: () => json(200, page([makeResult()])),
    ...routes,
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('the skill ticks', () => {
  it('show an icon beside each skill and group "Real estate" parts first', async () => {
    asMember()
    renderApp('/member/search')
    const renting = await screen.findByLabelText('Renting')
    const group = renting.closest('.skill-group') as HTMLElement
    expect(within(group).getByText('Real estate')).toBeVisible()
    expect(within(group).getByLabelText('Buying')).toBeInTheDocument()
    // The group comes before the skills that stand alone.
    const items = screen.getByRole('group', { name: 'Skills' }).querySelectorAll('li')
    expect(items[0]).toBe(group)
    expect(screen.getByLabelText('plumbing').closest('li')?.querySelector('svg')).not.toBeNull()
  })

  it('narrow as a skill is typed, keeping the ticked ones in view', async () => {
    const user = ui()
    asMember({
      'GET /search/freelancers?skill=carpentry&page=1&page_size=12': () => json(200, page([])),
    })
    renderApp('/member/search')
    await user.click(await screen.findByLabelText('carpentry'))
    await user.type(screen.getByRole('searchbox', { name: 'Search for a skill' }), 'plum')
    expect(screen.getByLabelText('plumbing')).toBeInTheDocument()
    expect(screen.getByLabelText('carpentry')).toBeChecked() // ticked, so still shown
    expect(screen.queryByLabelText('Renting')).toBeNull()
    await user.clear(screen.getByRole('searchbox', { name: 'Search for a skill' }))
    await user.type(screen.getByRole('searchbox', { name: 'Search for a skill' }), 'zzz')
    expect(screen.queryByLabelText('plumbing')).toBeNull()
  })

  it('search a part of a group by its whole name', async () => {
    const user = ui()
    const renting = 'GET /search/freelancers?skill=Real+estate%3A+Renting&page=1&page_size=12'
    const api = asMember({ [renting]: () => json(200, page([])) })
    renderApp('/member/search')
    await user.click(await screen.findByLabelText('Renting'))
    await waitFor(() => expect(api.count(renting)).toBe(1))
  })

  it('tick every skill of a group with All, and untick them with it', async () => {
    const user = ui()
    const both =
      'GET /search/freelancers?skill=Real+estate%3A+Buying&skill=Real+estate%3A+Renting&page=1&page_size=12'
    const api = asMember({ [both]: () => json(200, page([])) })
    renderApp('/member/search')
    const group = (await screen.findByLabelText('Renting')).closest('.skill-group') as HTMLElement
    const all = within(group).getByLabelText('All')
    await user.click(all)
    await waitFor(() => expect(api.count(both)).toBe(1))
    expect(within(group).getByLabelText('Buying')).toBeChecked()
    expect(within(group).getByLabelText('Renting')).toBeChecked()
    expect(all).toBeChecked()
    await user.click(all)
    expect(within(group).getByLabelText('Buying')).not.toBeChecked()
    expect(all).not.toBeChecked()
  })
})

describe('the page around the results', () => {
  it('says every price is in AED and puts the results under a line and a heading', async () => {
    asMember()
    renderApp('/member/search')
    await screen.findByText('1 freelancer(s) found')
    expect(screen.getByText('All prices are in AED')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Results', level: 2 })).toBeVisible()
    expect(document.querySelector('hr.results-divider')).not.toBeNull()
    // The skill ticks carry no visible "Skills" heading.
    expect(screen.getByText('Skills', { selector: 'legend' })).toHaveClass('sr-only')
  })

  it('offers the rating as stars', async () => {
    asMember()
    renderApp('/member/search')
    const rating = await screen.findByLabelText('Minimum average rating')
    const options = within(rating)
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(options).toEqual(['Any stars', '★', '★★', '★★★', '★★★★'])
  })
})

describe('the Filters column on a wide screen', () => {
  it('starts open and closes and opens from its heading', async () => {
    desktop(true)
    const user = ui()
    asMember()
    renderApp('/member/search')
    const column = await screen.findByRole('complementary', { name: 'Filters' })
    const heading = within(column).getByRole('button', { name: 'Filters' })
    expect(heading).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByLabelText('Max rate/hr')).toBeVisible()
    await user.click(heading)
    expect(heading).toHaveAttribute('aria-expanded', 'false')
    expect(column).toHaveAttribute('data-expanded', 'false')
    await user.click(heading)
    expect(heading).toHaveAttribute('aria-expanded', 'true')
  })

  it('clears the filters from the icon beside the heading, keeping the skills', async () => {
    desktop(true)
    const user = ui()
    const ticked = 'GET /search/freelancers?skill=plumbing&page=1&page_size=12'
    const rated = 'GET /search/freelancers?skill=plumbing&min_rating=3&page=1&page_size=12'
    const api = asMember({
      [ticked]: () => json(200, page([makeResult()])),
      [rated]: () => json(200, page([makeResult()])),
    })
    renderApp('/member/search')
    await user.click(await screen.findByLabelText('plumbing'))
    await user.selectOptions(screen.getByLabelText('Minimum average rating'), '3')
    await waitFor(() => expect(api.count(rated)).toBe(1))
    const column = screen.getByRole('complementary', { name: 'Filters' })
    const head = column.querySelector('.filter-head') as HTMLElement
    await user.click(within(head).getByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(api.count(ticked)).toBe(2))
    expect(screen.getByLabelText('plumbing')).toBeChecked()
    expect(screen.getByLabelText('Minimum average rating')).toHaveValue('')
  })
})
