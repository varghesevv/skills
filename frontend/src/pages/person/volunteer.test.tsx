import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { json, renderApp, signedInAs } from '../../testUtils'

const NONE = { host_status: 'none', leader_offer: null, home_offers: [] }
const slot = (day: string, starts: string, ends: string) => ({ day, starts, ends })
const quiet = {
  'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
}

describe('a member volunteers', () => {
  it('offers to lead, with when they are free and how far they travel', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      { status: 'searcher', christian: true },
      {
        ...quiet,
        'GET /me/volunteering': () => json(200, NONE),
        'PUT /me/leader-offer': () => json(200, {}),
      },
    )
    renderApp('/member/volunteer')
    await screen.findByRole('heading', { name: 'Lead a home group' })
    const free = screen.getByRole('group', { name: 'When you are free' })
    await user.click(within(free).getByRole('checkbox', { name: 'Tuesday' }))
    await user.click(within(free).getByRole('checkbox', { name: 'Thursday' }))
    // As for a home: the times open at 20:00 to 22:00, and the leader widens them.
    expect(within(free).getByLabelText('Earliest start')).toHaveValue('20:00')
    expect(within(free).getByLabelText('Latest finish')).toHaveValue('22:00')
    await user.selectOptions(within(free).getByLabelText('Earliest start'), '18:00')
    await user.selectOptions(within(free).getByLabelText('Latest finish'), '22:00')
    await user.type(screen.getByLabelText('Where you live, in a few words'), 'Al Barsha')
    // The distance starts at 10 and steps with - and +; it can also be typed.
    const km = within(free).getByLabelText('How far you will travel (km)')
    expect(km).toHaveValue('10')
    await user.click(
      within(free).getByRole('button', { name: 'More: How far you will travel (km)' }),
    )
    await user.click(
      within(free).getByRole('button', { name: 'Fewer: How far you will travel (km)' }),
    )
    await user.click(
      within(free).getByRole('button', { name: 'More: How far you will travel (km)' }),
    )
    expect(km).toHaveValue('11')
    await user.clear(km)
    await user.type(km, '15')
    await user.click(screen.getByRole('button', { name: 'Offer to lead' }))
    expect(await screen.findByText(/^Thank you. The .* has been told.$/)).toBeVisible()
    expect(api.last('PUT /me/leader-offer')?.body).toEqual({
      availability: [slot('tuesday', '18:00', '22:00'), slot('thursday', '18:00', '22:00')],
      area: 'Al Barsha',
      travel_km: 15,
      pin: null, // no pin dropped: it is optional
    })
  })

  it('offers a home, saying when a group can meet there and how many it holds', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      { status: 'provider' },
      {
        ...quiet,
        'GET /me/volunteering': () => json(200, NONE),
        'POST /me/home-offers': () => json(201, {}),
      },
    )
    renderApp('/member/volunteer')
    await user.click(await screen.findByRole('tab', { name: 'Home' }))
    await user.type(await screen.findByLabelText('Address'), 'Marina Tower 4')
    await user.type(screen.getByLabelText('Its area, in a few words'), 'Dubai Marina')
    const when = screen.getByRole('group', { name: 'When you can host' })
    await user.click(within(when).getByRole('checkbox', { name: 'Thursday' }))
    await user.click(within(when).getByRole('checkbox', { name: 'Tuesday' }))
    // The window opens at 20:00 to 22:00; the host widens it.
    expect(within(when).getByLabelText('Earliest start')).toHaveValue('20:00')
    expect(within(when).getByLabelText('Latest finish')).toHaveValue('22:00')
    await user.selectOptions(within(when).getByLabelText('Earliest start'), '18:00')
    // Seating capacity starts at 10 and steps with - and +.
    const seats = within(when).getByLabelText('Seating capacity')
    expect(seats).toHaveValue('10')
    await user.click(within(when).getByRole('button', { name: 'More: Seating capacity' }))
    await user.click(within(when).getByRole('button', { name: 'More: Seating capacity' }))
    await user.click(within(when).getByRole('button', { name: 'More: Seating capacity' }))
    await user.click(within(when).getByRole('button', { name: 'Fewer: Seating capacity' }))
    expect(seats).toHaveValue('12')
    await user.click(screen.getByRole('button', { name: 'Offer my home' }))
    expect(await screen.findByText(/^Thank you. The .* has been told.$/)).toBeVisible()
    expect(api.last('POST /me/home-offers')?.body).toEqual({
      location: 'Marina Tower 4',
      pin: null, // no pin dropped: it is optional
      area: 'Dubai Marina',
      days: ['tuesday', 'thursday'], // in the order of the week
      window: { starts: '18:00', ends: '22:00' },
      capacity: 12,
    })
  })

  it('shows the group that meets in their home, and lets them stop hosting', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      { status: 'provider', host_status: 'host' },
      {
        ...quiet,
        'GET /me/volunteering': () =>
          json(200, {
            host_status: 'host',
            leader_offer: null,
            home_offers: [
              {
                id: 'h1',
                host: { id: 'me', name: 'Mia' },
                host_admitted: true,
                location: 'Marina Tower 4',
                area: 'Dubai Marina',
                days: ['tuesday', 'thursday'],
                window: { starts: '18:00:00', ends: '22:00:00' },
                capacity: 12,
                group: { id: 'g9', name: 'Marina' },
              },
            ],
          }),
        'DELETE /me/home-offers/h1': () => json(204),
      },
    )
    renderApp('/member/volunteer?tab=home')
    expect(await screen.findByText('Marina meets here.')).toBeVisible()
    expect(screen.getByText(/Tuesdays and Thursdays, free 18:00 to 22:00/)).toBeVisible()
    expect(screen.getByText(/Host/, { selector: '.toolbar-status' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Stop hosting' }))
    expect(await screen.findByText(/^You no longer host./)).toBeVisible()
    expect(api.count('DELETE /me/home-offers/h1')).toBe(1)
  })
})

describe('the admin pairs volunteers', () => {
  const leader = {
    id: 'l1',
    person: { id: 'p1', name: 'Sam Searcher' },
    availability: [slot('thursday', '19:00:00', '22:00:00')],
    area: 'Al Barsha',
    travel_km: 10,
  }
  const home = (id: string, area: string, admitted: boolean) => ({
    id,
    host: { id: `host-${id}`, name: `Host ${id}` },
    host_admitted: admitted,
    location: 'Somewhere',
    area,
    days: ['tuesday', 'thursday'],
    window: { starts: '18:00:00', ends: '22:00:00' },
    capacity: 12,
    group: null,
  })

  // Sam is free Thursdays 19:00 to 22:00, inside the homes' window.
  const match = { leader_offer_id: 'l1', meetings: [slot('thursday', '19:00:00', '22:00:00')] }

  it('starts a group from a leader, a day and a home that fit', async () => {
    const user = userEvent.setup({ delay: null })
    let paired = false
    const api = signedInAs(
      { status: 'admin' },
      {
        ...quiet,
        'GET /volunteers': () =>
          json(200, {
            leaders: paired ? [] : [leader],
            homes: paired
              ? [{ home: home('b', 'Mirdif', true), leaders: [] }]
              : [
                  { home: home('a', 'Dubai Marina', true), leaders: [match] },
                  { home: home('b', 'Mirdif', true), leaders: [] },
                  { home: home('c', 'Jumeirah', false), leaders: [match] },
                ],
          }),
        'POST /volunteers/pair': () => {
          paired = true
          return json(201, { group: { id: 'g9', name: 'Marina' } })
        },
      },
    )
    renderApp('/member/volunteers')
    const form = await screen.findByRole('form', { name: 'Start a home group in Dubai Marina' })
    expect(screen.getByText('No leader is free while this home is, yet.')).toBeVisible()
    expect(screen.getByText('The host is still waiting to be admitted.')).toBeVisible()
    expect(screen.getAllByRole('form')).toHaveLength(1)
    const choice = within(form).getByLabelText('Leader and day')
    expect(
      within(choice).getByRole('option', {
        name: 'Sam Searcher · Thursdays, 19:00 to 22:00 · Al Barsha, up to 10 km',
      }),
    ).toBeInTheDocument()
    await user.selectOptions(choice, 'l1|thursday')
    await user.type(within(form).getByLabelText('Name of the home group'), 'Marina')
    await user.click(within(form).getByRole('button', { name: 'Start the home group' }))
    expect(
      await screen.findByText('Marina was started. Sam Searcher leads it, at the home of Host a.'),
    ).toBeVisible()
    expect(api.last('POST /volunteers/pair')?.body).toEqual({
      leader_offer_id: 'l1',
      home_offer_id: 'a',
      day: 'thursday',
      group_name: 'Marina',
    })
  })

  it('lists the nearest leader first, with how far they live from the home, and maps them', async () => {
    const near = { ...leader, id: 'l2', person: { id: 'p2', name: 'Priya Provider' }, area: 'JLT' }
    signedInAs(
      { status: 'admin' },
      {
        ...quiet,
        'GET /volunteers': () =>
          json(200, {
            leaders: [
              { ...leader, pin: { lat: 25.11, lng: 55.2 } },
              { ...near, pin: { lat: 25.07, lng: 55.14 } },
            ],
            homes: [
              {
                home: { ...home('a', 'Dubai Marina', true), pin: { lat: 25.08, lng: 55.14 } },
                leaders: [
                  { ...match, leader_offer_id: 'l2', km: 1.2 },
                  { ...match, km: 6.8 },
                ],
              },
            ],
            groups: [
              { id: 'g1', name: 'Riverside', area: 'Deira', pin: { lat: 25.27, lng: 55.31 } },
            ],
          }),
      },
    )
    renderApp('/member/volunteers')
    const form = await screen.findByRole('form', { name: 'Start a home group in Dubai Marina' })
    const options = within(within(form).getByLabelText('Leader and day')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual([
      'Choose a leader and a day…',
      'Priya Provider · Thursdays, 19:00 to 22:00 · JLT, up to 10 km · 1.2 km away',
      'Sam Searcher · Thursdays, 19:00 to 22:00 · Al Barsha, up to 10 km · 6.8 km away',
    ])
    expect(
      screen.getByRole('application', { name: 'Homes, leaders and home groups of your church' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Home offered')).toBeVisible()
    expect(screen.getByText('Leader offering')).toBeVisible()
    expect(screen.getByText('Home group')).toBeVisible()
  })
})

describe('the times a leader is free', () => {
  it('are weekday boxes and one time, and need at least one day', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      { status: 'searcher', christian: true },
      { ...quiet, 'GET /me/volunteering': () => json(200, NONE) },
    )
    renderApp('/member/volunteer')
    const free = await screen.findByRole('group', { name: 'When you are free' })
    expect(
      within(free)
        .getAllByRole('checkbox')
        .map((box) => box.getAttribute('name')),
    ).toEqual(['free_monday', 'free_tuesday', 'free_wednesday', 'free_thursday', 'free_friday'])
    await user.selectOptions(within(free).getByLabelText('Earliest start'), '18:00')
    await user.selectOptions(within(free).getByLabelText('Latest finish'), '22:00')
    await user.type(screen.getByLabelText('Where you live, in a few words'), 'Al Barsha')
    await user.click(screen.getByRole('button', { name: 'Offer to lead' }))
    expect(await screen.findByText(/^Tick at least one day/)).toBeVisible()
    expect(api.count('PUT /me/leader-offer')).toBe(0)
  })
})

describe('the times on offer', () => {
  it('are every half hour: a start from 18:00 to 21:00, a finish from 19:00 to 22:00', async () => {
    signedInAs(
      { status: 'searcher', christian: true },
      { ...quiet, 'GET /me/volunteering': () => json(200, NONE) },
    )
    renderApp('/member/volunteer')
    const free = await screen.findByRole('group', { name: 'When you are free' })
    const values = (label: string) =>
      within(within(free).getByLabelText(label))
        .getAllByRole('option')
        .map((option) => option.getAttribute('value'))
    expect(values('Earliest start')).toEqual([
      '',
      '18:00',
      '18:30',
      '19:00',
      '19:30',
      '20:00',
      '20:30',
      '21:00',
    ])
    expect(values('Latest finish')).toEqual([
      '',
      '19:00',
      '19:30',
      '20:00',
      '20:30',
      '21:00',
      '21:30',
      '22:00',
    ])
  })
})

describe('the Volunteer tabs', () => {
  it('show Lead first, and Home in its own tab', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs(
      { status: 'searcher', christian: true },
      { ...quiet, 'GET /me/volunteering': () => json(200, NONE) },
    )
    renderApp('/member/volunteer')
    const lead = await screen.findByRole('tab', { name: 'Lead' })
    expect(lead).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByRole('tabpanel', { name: 'Lead' })).toBeVisible()
    expect(screen.queryByLabelText('Address')).toBeNull()
    await user.click(screen.getByRole('tab', { name: 'Home' }))
    expect(screen.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Address')).toBeVisible()
    expect(screen.queryByLabelText(/^How far you will travel/)).toBeNull()
  })

  it('open on Home for a searcher not marked Christian, whose Lead tab says it is not open to them', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs({ status: 'searcher' }, { ...quiet, 'GET /me/volunteering': () => json(200, NONE) })
    renderApp('/member/volunteer')
    expect(await screen.findByRole('tab', { name: 'Home' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await user.click(screen.getByRole('tab', { name: 'Lead' }))
    expect(
      await screen.findByText('Offering to lead a home group is not open to you.'),
    ).toBeVisible()
    // A plain searcher never sees the Christian flag, only what they cannot do (D-67).
    expect(document.body.textContent).not.toMatch(/Christian/)
    expect(screen.queryByRole('group', { name: 'When you are free' })).toBeNull()
  })

  it('open on Home for an applicant, who can still open Lead', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs({ status: 'pending' }, { ...quiet, 'GET /me/volunteering': () => json(200, NONE) })
    renderApp('/member/volunteer')
    expect(await screen.findByRole('tab', { name: 'Home' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    // Clicking Lead once did nothing: it dropped ?tab, and an applicant's page opens on Home.
    await user.click(screen.getByRole('tab', { name: 'Lead' }))
    expect(screen.getByRole('tab', { name: 'Lead' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { name: 'Lead a home group' })).toBeVisible()
  })
})
