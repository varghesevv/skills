import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { apiError, json, makePerson, renderApp, signedInAs } from '../../../testUtils'
import { sortLevels } from './LabelsPage'
import {
  ALL_LABELS,
  STANDARD,
  CARPENTRY,
  EXPERT,
  ENGLISH,
  HIGH,
  ME_ID,
  PLUMBING,
  WEEKENDS,
  label,
  makeProfile,
} from './testData'

const quiet = {
  'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
  'GET /freelancers/me/skill-suggestions': () => json(200, []),
}
/** A PROVIDER on their own pages. */
function asProvider(routes: Record<string, () => Response> = {}) {
  return signedInAs(undefined, {
    ...quiet,
    'GET /me': () => json(200, makePerson({ status: 'provider', id: ME_ID })),
    ...routes,
  })
}

const user = () => userEvent.setup({ delay: null })
/** Every panel of the profile has its own Save; the details panel's is first. */
const saveButtons = () => screen.getAllByRole('button', { name: 'Save' })
const aboutSave = () =>
  within(
    screen.getByRole('heading', { name: 'About me' }).closest('section') as HTMLElement,
  ).getByRole('button', { name: 'Save' })

/** Her saved skills and timings, which the details panel sends back unchanged. */
const SAVED_LABELS = [
  { label: PLUMBING, level: HIGH },
  { label: WEEKENDS, level: null },
]
const profileRoutes = (overrides: Parameters<typeof makeProfile>[0] = {}) => ({
  'GET /freelancers/me': () => json(200, makeProfile({ labels: SAVED_LABELS, ...overrides })),
  'GET /labels': () => json(200, ALL_LABELS),
  'PUT /freelancers/me/labels': () => json(200, []),
})

describe('profile page', () => {
  it('shows the saved details and saves them in the shape the API expects', async () => {
    const ui = user()
    const api = asProvider({
      ...profileRoutes(),
      'GET /places/find?q=Office%2012%2C%20Al%20Barsha%201': () =>
        json(200, { lat: 25.11, lng: 55.2 }),
      'PUT /freelancers/me': () => json(200, makeProfile({ labels: SAVED_LABELS })),
    })
    renderApp('/member/profile')

    const name = await screen.findByLabelText('Full name')
    expect(name).toHaveValue('Fatima Khan')
    expect(screen.getByLabelText('Mobile number')).toHaveValue('+971500000001')

    await ui.type(screen.getByLabelText('Rate per hour'), '45.5')
    await ui.click(screen.getByLabelText('Negotiable'))
    await ui.type(screen.getByLabelText('Radius of travel'), '15')
    await ui.click(screen.getByLabelText('English'))
    // Leaving the address box looks the address up and puts the pin there.
    await ui.type(screen.getByLabelText('Business address'), 'Office 12, Al Barsha 1')
    await ui.tab()
    await waitFor(() =>
      expect(api.calls.some((c) => c.key.startsWith('GET /places/find'))).toBe(true),
    )
    await ui.click(saveButtons()[0]!)

    expect(await screen.findByRole('status')).toHaveTextContent('Saved.')
    expect(api.last('PUT /freelancers/me')?.body).toEqual({
      full_name: 'Fatima Khan',
      mobile_number: '+971500000001',
      whatsapp_availability: false,
      nationality: 'Indian',
      primary_language: null,
      rate_per_hour: 45.5,
      is_rate_negotiable: true,
      travel_radius_km: 15,
      business_address: 'Office 12, Al Barsha 1',
      pin: { lat: 25.11, lng: 55.2 },
    })
    // The languages are saved with her details; her skills and timings go back as they were.
    const sent = (api.last('PUT /freelancers/me/labels')?.body as { labels: unknown[] }).labels
    expect(sent).toEqual(
      expect.arrayContaining([
        { label_id: PLUMBING.id, level_label_id: HIGH.id },
        { label_id: WEEKENDS.id, level_label_id: null },
        { label_id: ENGLISH.id, level_label_id: null },
      ]),
    )
    expect(sent).toHaveLength(3)
  })

  it('says so when the business address cannot be found, and leaves the pin alone', async () => {
    const ui = user()
    asProvider({
      ...profileRoutes(),
      'GET /places/find?q=Nowhere%20at%20all': () => json(200, null),
    })
    renderApp('/member/profile')
    await ui.type(await screen.findByLabelText('Business address'), 'Nowhere at all')
    await ui.tab()
    expect(await screen.findByText(/was not found on the map/)).toBeVisible()
  })

  it('links the mobile number to WhatsApp', async () => {
    asProvider(profileRoutes())
    renderApp('/member/profile')
    expect(await screen.findByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/971500000001',
    )
  })

  it('checks the mobile number and the radius before calling the API', async () => {
    const ui = user()
    const api = asProvider(profileRoutes())
    renderApp('/member/profile')
    const mobile = await screen.findByLabelText('Mobile number')
    await ui.clear(mobile)
    await ui.type(mobile, '0501234567')
    await ui.type(screen.getByLabelText('Radius of travel'), '900')
    await ui.click(saveButtons()[0]!)
    expect(
      await screen.findByText('Start with + and the country code, such as +971 50 123 4567.'),
    ).toBeVisible()
    expect(screen.getByLabelText('Radius of travel')).toHaveAccessibleDescription(/\w+/)
    expect(api.calls.some((c) => c.key === 'PUT /freelancers/me')).toBe(false)
  })

  it('saves About me on its own, keeping the rest of her details', async () => {
    const ui = user()
    const api = asProvider({
      ...profileRoutes({ rate_per_hour: 80, about_me: 'Hello' }),
      'PUT /freelancers/me': () => json(200, makeProfile({ about_me: 'Eight years in Dubai.' })),
    })
    renderApp('/member/profile')
    const about = await screen.findByRole('textbox', { name: 'About me' })
    expect(about).toHaveValue('Hello')
    expect(about).toHaveAttribute('maxLength', '500')
    expect(screen.getByText('5 of 500 characters')).toBeVisible()
    await ui.clear(about)
    await ui.type(about, 'Eight years in Dubai.')
    await ui.click(aboutSave())
    await waitFor(() => expect(api.last('PUT /freelancers/me')).toBeDefined())
    expect(api.last('PUT /freelancers/me')?.body).toMatchObject({
      rate_per_hour: 80,
      about_me: 'Eight years in Dubai.',
    })
    // The address, radius and pin are left out, so the server keeps them.
    expect(api.last('PUT /freelancers/me')?.body).not.toHaveProperty('pin')
    expect(api.calls.some((c) => c.key === 'PUT /freelancers/me/labels')).toBe(false)
  })

  it('puts her skills, About me, then her availability, each saved on its own', async () => {
    const ui = user()
    const api = asProvider(profileRoutes())
    renderApp('/member/profile')
    const skills = await screen.findByRole('heading', { name: 'Skills and labels' })
    const about = await screen.findByRole('heading', { name: 'About me' })
    const timings = await screen.findByRole('heading', { name: /^Availability/ })
    const follows = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(skills, about) && follows(about, timings)).toBe(true)
    // No languages among the skills: they are ticked with her details.
    expect(screen.getAllByLabelText('English')).toHaveLength(1)

    // Saving her availability sends her skill back unchanged, and her languages too.
    await ui.click(screen.getByLabelText('weekends'))
    const timingsForm = timings.closest('section') as HTMLElement
    await ui.click(within(timingsForm).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.last('PUT /freelancers/me/labels')).toBeDefined())
    expect(api.last('PUT /freelancers/me/labels')?.body).toEqual({
      labels: [{ label_id: PLUMBING.id, level_label_id: HIGH.id }],
    })
  })

  it('keeps her periods away in a panel that starts closed', async () => {
    const ui = user()
    asProvider({
      ...profileRoutes(),
      'GET /freelancers/me/unavailability': () =>
        json(200, [
          {
            id: 'u1',
            unavailable_from: '2030-01-10T00:00:00Z',
            unavailable_to: '2030-01-12T00:00:00Z',
          },
        ]),
    })
    renderApp('/member/profile')
    const heading = await screen.findByRole('heading', { name: 'Periods away' })
    const panel = heading.closest('details') as HTMLDetailsElement
    await waitFor(() => expect(panel.querySelector('summary')).toHaveTextContent('(1)'))
    expect(panel.open).toBe(false)
    await ui.click(heading)
    expect(panel.open).toBe(true)
    expect(within(panel).getByRole('heading', { name: 'Your periods away' })).toBeVisible()
  })

  it('asks for no currency: every rate is in the currency of Skills', async () => {
    asProvider(profileRoutes())
    renderApp('/member/profile')
    expect(await screen.findByLabelText('Rate per hour')).toBeVisible()
    expect(screen.queryByLabelText('Currency')).toBeNull()
  })

  it('offers a retry when the profile cannot be loaded', async () => {
    const ui = user()
    let healthy = false
    asProvider({
      ...profileRoutes(),
      'GET /freelancers/me': () =>
        healthy ? json(200, makeProfile()) : apiError(503, 'service_unavailable'),
    })
    renderApp('/member/profile')
    expect((await screen.findAllByRole('alert'))[0]).toHaveTextContent(/temporarily unavailable/)
    healthy = true
    await ui.click(screen.getAllByRole('button', { name: 'Try again' })[0]!)
    expect(await screen.findByLabelText('Full name')).toHaveValue('Fatima Khan')
  })
})

describe('skills and labels page', () => {
  // A searcher who has asked to offer their skills chooses them on a page of their own.
  function asApplicant(routes: Record<string, () => Response> = {}) {
    return signedInAs(undefined, {
      ...quiet,
      'GET /me': () =>
        json(200, makePerson({ status: 'searcher', requested_status: 'provider', id: ME_ID })),
      ...routes,
    })
  }
  const routes = () => ({
    'GET /freelancers/me': () =>
      json(
        200,
        makeProfile({
          labels: [
            { label: PLUMBING, level: HIGH },
            // Switched off by an admin since: it is not in the active list any more.
            { label: label('old', 'retired skill', 'skill'), level: null },
          ],
        }),
      ),
    'GET /labels': () => json(200, ALL_LABELS),
    'PUT /freelancers/me/labels': () => json(200, []),
  })

  it('starts from her skill and level, and saves one skill at that level', async () => {
    const ui = user()
    const api = asApplicant(routes())
    renderApp('/member/skills')

    const plumbing = await screen.findByLabelText('plumbing')
    expect(plumbing).toBeChecked()
    // One level, always shown below the skills, with no "no level".
    const level = screen.getByLabelText('Your skill level')
    expect(level).toHaveValue('lv2')
    expect(within(level).getAllByRole('option')).toHaveLength(3)

    // A provider offers one skill (D-64): ticking another unticks the first.
    await ui.click(screen.getByLabelText('carpentry'))
    expect(screen.getByLabelText('carpentry')).toBeChecked()
    expect(plumbing).not.toBeChecked()
    await ui.selectOptions(level, 'lv3')
    await ui.click(screen.getByLabelText('English'))
    await ui.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Saved.')
    const sent = (api.last('PUT /freelancers/me/labels')?.body as { labels: unknown[] }).labels
    expect(sent).toEqual(
      expect.arrayContaining([
        { label_id: CARPENTRY.id, level_label_id: EXPERT.id },
        { label_id: ENGLISH.id, level_label_id: null },
      ]),
    )
    expect(sent).toHaveLength(2) // no plumbing, and the retired skill is not sent back
  })

  it('removes her skill when it is unticked', async () => {
    const ui = user()
    const api = asApplicant(routes())
    renderApp('/member/skills')
    await ui.click(await screen.findByLabelText('plumbing'))
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByRole('status')
    expect(api.last('PUT /freelancers/me/labels')?.body).toEqual({ labels: [] })
  })

  it('orders levels Standard, High, Expert, then any other by name', () => {
    const other = { ...EXPERT, id: 'lv9', label_name: 'Apprentice' }
    expect(sortLevels([EXPERT, other, STANDARD, HIGH]).map((level) => level.label_name)).toEqual([
      'Standard',
      'High',
      'Expert',
      'Apprentice',
    ])
  })

  it('shows the single skills with icons first, then "Real estate", with no search box', async () => {
    const renting = label('re2', 'Real estate: Renting', 'skill')
    asApplicant({
      ...routes(),
      'GET /labels': () =>
        json(200, [...ALL_LABELS, label('re1', 'Real estate: Buying', 'skill'), renting]),
    })
    renderApp('/member/skills')
    const rentingTick = await screen.findByLabelText('Renting')
    const group = rentingTick.closest('.skill-group') as HTMLElement
    expect(group).toHaveTextContent('Real estate')
    const carpentry = screen.getByLabelText('carpentry').closest('li') as HTMLElement
    expect(carpentry.querySelector('svg')).not.toBeNull()
    expect(carpentry.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('puts a group of four skills or more in a panel that opens and closes', async () => {
    const ui = user()
    const it = ['Cloud', 'DevOps', 'Networking', 'Support'].map((name, n) =>
      label(`it${n}`, `IT: ${name}`, 'skill'),
    )
    asApplicant({ ...routes(), 'GET /labels': () => json(200, [...ALL_LABELS, ...it]) })
    renderApp('/member/skills')
    const summary = (await screen.findByText('IT')).closest('summary') as HTMLElement
    expect(summary).toHaveTextContent('4 skills')
    const panel = summary.closest('details') as HTMLDetailsElement
    expect(panel.open).toBe(false)
    await ui.click(summary)
    expect(panel.open).toBe(true)
    await ui.click(within(panel).getByLabelText('Cloud'))
    expect(summary).toHaveTextContent('1 of 4 chosen')
  })

  it('suggests a missing skill, which then waits for approval', async () => {
    const ui = user()
    let waiting: { id: string; name: string; created_at: string }[] = []
    const api = asApplicant({
      ...routes(),
      'GET /freelancers/me/skill-suggestions': () => json(200, waiting),
      'POST /freelancers/me/skill-suggestions': () => {
        waiting = [{ id: 's1', name: 'Pet sitting', created_at: '2026-12-15T08:00:00Z' }]
        return json(201, waiting[0])
      },
      'DELETE /freelancers/me/skill-suggestions/s1': () => {
        waiting = []
        return new Response(null, { status: 204 })
      },
    })
    renderApp('/member/skills')
    const box = await screen.findByLabelText('Suggest missing skill')
    await ui.type(box, 'Pet sitting{Enter}')
    expect(api.last('POST /freelancers/me/skill-suggestions')?.body).toEqual({
      name: 'Pet sitting',
    })
    expect(await screen.findByText(/waiting for approval/)).toBeVisible()
    expect(box).toHaveValue('')
    // Enter suggests: it does not save the skills.
    expect(api.calls.some((c) => c.key === 'PUT /freelancers/me/labels')).toBe(false)
    await ui.click(screen.getByRole('button', { name: 'Withdraw Pet sitting' }))
    await waitFor(() => expect(screen.queryByText(/waiting for approval/)).toBeNull())
  })

  it('shows why a suggestion is refused', async () => {
    const ui = user()
    asApplicant({
      ...routes(),
      'POST /freelancers/me/skill-suggestions': () => apiError(409, 'label_exists'),
    })
    renderApp('/member/skills')
    await ui.type(await screen.findByLabelText('Suggest missing skill'), 'Plumbing')
    await ui.click(screen.getByRole('button', { name: 'Suggest' }))
    expect(await screen.findByText('A label with this name already exists.')).toBeVisible()
  })

  it('shows a message for a kind with no labels', async () => {
    asApplicant({
      'GET /freelancers/me': () => json(200, makeProfile()),
      'GET /labels': () => json(200, [PLUMBING]),
    })
    renderApp('/member/skills')
    expect((await screen.findAllByText('No labels of this kind are available yet.')).length).toBe(2)
  })

  it('shows a provider their whole profile instead', async () => {
    asProvider(profileRoutes())
    renderApp('/member/skills')
    expect(await screen.findByLabelText('Full name')).toBeVisible()
  })
})

describe('availability page', () => {
  const FROM = '2026-12-01T09:00'
  const TO = '2026-12-03T18:00'
  const existing = {
    id: 'u1',
    unavailable_from: new Date('2026-12-10T08:00').toISOString(),
    unavailable_to: new Date('2026-12-12T20:00').toISOString(),
  }

  it('says so when there are no periods', async () => {
    asProvider({ 'GET /freelancers/me/unavailability': () => json(200, []) })
    renderApp('/member/availability')
    expect(await screen.findByText(/You have no unavailable periods/)).toBeVisible()
  })

  it('adds a period, sending UTC times, and clears the form', async () => {
    const ui = user()
    const api = asProvider({
      'GET /freelancers/me/unavailability': () => json(200, []),
      'POST /freelancers/me/unavailability': () => json(201, { ...existing, id: 'new' }),
    })
    renderApp('/member/availability')
    const from = await screen.findByLabelText('From')
    fireEvent.change(from, { target: { value: FROM } })
    fireEvent.change(screen.getByLabelText('Until'), { target: { value: TO } })
    await ui.click(screen.getByRole('button', { name: 'Add period' }))

    await waitFor(() => expect(from).toHaveValue(''))
    expect(api.last('POST /freelancers/me/unavailability')?.body).toEqual({
      unavailable_from: new Date(FROM).toISOString(),
      unavailable_to: new Date(TO).toISOString(),
    })
  })

  it('checks the dates before calling the API', async () => {
    const ui = user()
    const api = asProvider({
      'GET /freelancers/me/unavailability': () => json(200, []),
    })
    renderApp('/member/availability')
    await ui.click(await screen.findByRole('button', { name: 'Add period' }))
    expect(await screen.findAllByText('Choose a date and time.')).toHaveLength(2)

    fireEvent.change(screen.getByLabelText('From'), { target: { value: TO } })
    fireEvent.change(screen.getByLabelText('Until'), { target: { value: FROM } })
    await ui.click(screen.getByRole('button', { name: 'Add period' }))
    expect(await screen.findByText('The end must be after the start.')).toBeVisible()
    expect(api.count('POST /freelancers/me/unavailability')).toBe(0)
  })

  it('explains an overlap reported by the server', async () => {
    const ui = user()
    asProvider({
      'GET /freelancers/me/unavailability': () => json(200, [existing]),
      'POST /freelancers/me/unavailability': () => apiError(409, 'unavailability_overlaps'),
    })
    renderApp('/member/availability')
    fireEvent.change(await screen.findByLabelText('From'), { target: { value: FROM } })
    fireEvent.change(screen.getByLabelText('Until'), { target: { value: TO } })
    await ui.click(screen.getByRole('button', { name: 'Add period' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('overlaps one you already have')
  })

  it('edits a period, starting from its current values', async () => {
    const ui = user()
    const api = asProvider({
      'GET /freelancers/me/unavailability': () => json(200, [existing]),
      'PUT /freelancers/me/unavailability/u1': () => json(200, existing),
    })
    renderApp('/member/availability')
    await ui.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('heading', { name: 'Change period' })).toBeVisible()
    expect(screen.getByLabelText('From')).toHaveValue('2026-12-10T08:00')

    fireEvent.change(screen.getByLabelText('Until'), { target: { value: '2026-12-13T20:00' } })
    await ui.click(screen.getByRole('button', { name: 'Save changes' }))
    await screen.findByRole('heading', { name: 'Add a period' })
    expect(api.last('PUT /freelancers/me/unavailability/u1')?.body).toEqual({
      unavailable_from: existing.unavailable_from,
      unavailable_to: new Date('2026-12-13T20:00').toISOString(),
    })
  })

  it('asks for confirmation before deleting', async () => {
    const ui = user()
    const api = asProvider({
      'GET /freelancers/me/unavailability': () => json(200, [existing]),
      'DELETE /freelancers/me/unavailability/u1': () => json(204),
    })
    renderApp('/member/availability')
    await ui.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(api.count('DELETE /freelancers/me/unavailability/u1')).toBe(0)

    await ui.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Delete' })).toBeVisible()

    await ui.click(screen.getByRole('button', { name: 'Delete' }))
    await ui.click(screen.getByRole('button', { name: 'Confirm delete' }))
    await waitFor(() => expect(api.count('DELETE /freelancers/me/unavailability/u1')).toBe(1))
  })

  it('marks unavailable days on the calendar', async () => {
    const now = new Date()
    const period = {
      id: 'u9',
      unavailable_from: new Date(now.getFullYear(), now.getMonth(), 10, 8).toISOString(),
      unavailable_to: new Date(now.getFullYear(), now.getMonth(), 12, 8).toISOString(),
    }
    asProvider({ 'GET /freelancers/me/unavailability': () => json(200, [period]) })
    renderApp('/member/availability')
    const calendar = await screen.findByRole('region', { name: 'Calendar' })
    const marked = calendar.querySelectorAll('td.is-off')
    expect([...marked].map((cell) => cell.textContent?.trim())).toEqual([
      '10 unavailable',
      '11 unavailable',
      '12 unavailable',
    ])
  })
})

describe('ratings page', () => {
  const rows = (count: number, start = 0) =>
    Array.from({ length: count }, (_, index) => ({
      rating: ((start + index) % 10) + 1,
      comment: index === 0 ? 'Very reliable' : null,
      rated_on: `2026-10-${String(10 + index).padStart(2, '0')}T10:00:00Z`,
    }))

  it('says so when there are no ratings', async () => {
    asProvider({
      [`GET /freelancers/${ME_ID}/ratings?page=1&page_size=10`]: () =>
        json(200, { items: [], total: 0, page: 1, page_size: 10 }),
    })
    renderApp('/member/ratings')
    expect(await screen.findByText('You have not been rated yet.')).toBeVisible()
  })

  it('shows ratings and moves between pages', async () => {
    const ui = user()
    const api = asProvider({
      [`GET /freelancers/${ME_ID}/ratings?page=1&page_size=10`]: () =>
        json(200, { items: rows(10), total: 12, page: 1, page_size: 10 }),
      [`GET /freelancers/${ME_ID}/ratings?page=2&page_size=10`]: () =>
        json(200, { items: rows(2, 10), total: 12, page: 2, page_size: 10 }),
    })
    renderApp('/member/ratings')
    expect(await screen.findByText('12 rating(s)')).toBeVisible()
    expect(screen.getByText('Very reliable')).toBeVisible()
    expect(screen.getByText('Page 1 of 2')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()

    await ui.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Page 2 of 2')).toBeVisible()
    expect(api.count(`GET /freelancers/${ME_ID}/ratings?page=2&page_size=10`)).toBe(1)
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })
})
