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
      { status: 'searcher' },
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
    await user.type(within(free).getByLabelText('Starts'), '18:00')
    await user.type(within(free).getByLabelText('Finishes'), '22:00')
    await user.type(screen.getByLabelText('Where you live, in a few words'), 'Al Barsha')
    await user.clear(screen.getByLabelText('How far you will travel (km)'))
    await user.type(screen.getByLabelText('How far you will travel (km)'), '15')
    await user.click(screen.getByRole('button', { name: 'Offer to lead' }))
    expect(await screen.findByText(/^Thank you. The .* has been told.$/)).toBeVisible()
    expect(api.last('PUT /me/leader-offer')?.body).toEqual({
      availability: [slot('tuesday', '18:00', '22:00'), slot('thursday', '18:00', '22:00')],
      area: 'Al Barsha',
      travel_km: 15,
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
    await user.type(await screen.findByLabelText('Where your home is'), 'Marina Tower 4')
    await user.type(screen.getByLabelText('Its area, in a few words'), 'Dubai Marina')
    const when = screen.getByRole('group', { name: 'When a home group can meet there' })
    await user.selectOptions(within(when).getByLabelText('Day'), 'thursday')
    await user.type(within(when).getByLabelText('Starts'), '19:30')
    await user.type(within(when).getByLabelText('Finishes'), '21:30')
    await user.clear(screen.getByLabelText('How many people it can hold'))
    await user.type(screen.getByLabelText('How many people it can hold'), '12')
    await user.click(screen.getByRole('button', { name: 'Offer my home' }))
    expect(await screen.findByText(/^Thank you. The .* has been told.$/)).toBeVisible()
    expect(api.last('POST /me/home-offers')?.body).toEqual({
      location: 'Marina Tower 4',
      area: 'Dubai Marina',
      slot: slot('thursday', '19:30', '21:30'),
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
                slot: slot('thursday', '19:30:00', '21:30:00'),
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
    slot: slot('thursday', '19:30:00', '21:30:00'),
    capacity: 12,
    group: null,
  })

  it('starts a group from a leader and a home that fit', async () => {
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
              ? [{ home: home('b', 'Mirdif', true), leader_offer_ids: [] }]
              : [
                  { home: home('a', 'Dubai Marina', true), leader_offer_ids: ['l1'] },
                  { home: home('b', 'Mirdif', true), leader_offer_ids: [] },
                  { home: home('c', 'Jumeirah', false), leader_offer_ids: ['l1'] },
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
    expect(screen.getByText('No leader is free at this time yet.')).toBeVisible()
    expect(screen.getByText('The host is still waiting to be admitted.')).toBeVisible()
    expect(screen.getAllByRole('form')).toHaveLength(1)
    await user.selectOptions(within(form).getByLabelText('Leader'), 'l1')
    await user.type(within(form).getByLabelText('Name of the home group'), 'Marina')
    await user.click(within(form).getByRole('button', { name: 'Start the home group' }))
    expect(
      await screen.findByText('Marina was started. Sam Searcher leads it, at the home of Host a.'),
    ).toBeVisible()
    expect(api.last('POST /volunteers/pair')?.body).toEqual({
      leader_offer_id: 'l1',
      home_offer_id: 'a',
      group_name: 'Marina',
    })
  })
})

describe('the times a leader is free', () => {
  it('are weekday boxes and one time, and need at least one day', async () => {
    const user = userEvent.setup({ delay: null })
    const api = signedInAs(
      { status: 'searcher' },
      { ...quiet, 'GET /me/volunteering': () => json(200, NONE) },
    )
    renderApp('/member/volunteer')
    const free = await screen.findByRole('group', { name: 'When you are free' })
    expect(
      within(free)
        .getAllByRole('checkbox')
        .map((box) => box.getAttribute('name')),
    ).toEqual(['free_monday', 'free_tuesday', 'free_wednesday', 'free_thursday', 'free_friday'])
    await user.type(within(free).getByLabelText('Starts'), '18:00')
    await user.type(within(free).getByLabelText('Finishes'), '22:00')
    await user.type(screen.getByLabelText('Where you live, in a few words'), 'Al Barsha')
    await user.click(screen.getByRole('button', { name: 'Offer to lead' }))
    expect(await screen.findByText(/^Tick at least one day/)).toBeVisible()
    expect(api.count('PUT /me/leader-offer')).toBe(0)
  })
})

describe('the Volunteer tabs', () => {
  it('show Lead first, and Home in its own tab', async () => {
    const user = userEvent.setup({ delay: null })
    signedInAs({ status: 'searcher' }, { ...quiet, 'GET /me/volunteering': () => json(200, NONE) })
    renderApp('/member/volunteer')
    const lead = await screen.findByRole('tab', { name: 'Lead' })
    expect(lead).toHaveAttribute('aria-selected', 'true')
    expect(await screen.findByRole('tabpanel', { name: 'Lead' })).toBeVisible()
    expect(screen.queryByLabelText('Where your home is')).toBeNull()
    await user.click(screen.getByRole('tab', { name: 'Home' }))
    expect(screen.getByRole('tab', { name: 'Home' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('Where your home is')).toBeVisible()
    expect(screen.queryByLabelText(/^How far you will travel/)).toBeNull()
  })

  it('open on Home for an applicant, who can only offer a home', async () => {
    signedInAs({ status: 'pending' }, { ...quiet, 'GET /me/volunteering': () => json(200, NONE) })
    renderApp('/member/volunteer')
    expect(await screen.findByRole('tab', { name: 'Home' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})
