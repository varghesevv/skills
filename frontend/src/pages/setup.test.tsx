import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { PASSWORD, apiError, json, makePerson, mockApi, renderApp, tokens } from '../testUtils'

// Made-up values: the setup code is the kind the server writes to its log.
const CODE = 'ABCD-EFGH-JKMN'
const LINK_VALUE = 'abcdefghijklmnop'

const VIEW = {
  church: 'Felldub',
  searcher_conditions: ['Attends a home group', 'Is known to the leader'],
  provider_conditions: ['Has a credible testimony'],
  people: [
    {
      id: 'o1',
      role: 'owner',
      home_group: 'group1',
      leads: null,
      name: 'Adam Admin',
      email: 'admin@example.com',
      mobile_number: '+447770497700',
    },
    {
      id: 'v1',
      role: 'verifier',
      home_group: 'group1',
      leads: 'group1',
      name: 'Vaughn',
      email: 'verifier@example.com',
      mobile_number: '+447770497701',
    },
    {
      id: 'h1',
      role: 'host',
      home_group: 'group1',
      leads: null,
      name: 'Hana',
      email: 'host@example.com',
      mobile_number: '+447770497702',
    },
  ],
}

async function openWithCode(user: ReturnType<typeof userEvent.setup>) {
  renderApp('/setup')
  await user.type(await screen.findByLabelText('Setup code'), CODE)
  await user.click(screen.getByRole('button', { name: 'Continue' }))
}

describe('setting Skills up from the initial config', () => {
  it('says so when the code is not valid', async () => {
    const user = userEvent.setup({ delay: null })
    mockApi({ 'POST /setup/lookup': () => apiError(400, 'invalid_setup_code') })
    await openWithCode(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(/setup code is not valid/)
  })

  it('saves the real details and the conditions, then signs the owner in', async () => {
    const user = userEvent.setup({ delay: null })
    const api = mockApi({
      'POST /setup/lookup': () => json(200, VIEW),
      'POST /setup/complete': () => json(204),
      'POST /auth/login': () => json(200, tokens('1')),
      'GET /me': () => json(200, makePerson({ status: 'owner', full_name: 'Will Owner' })),
    })
    await openWithCode(user)
    expect(await screen.findByText(/This is Felldub as the initial config/)).toBeVisible()

    // The file's placeholders are filled in: the owner replaces theirs.
    const you = screen.getByRole('group', { name: 'You, the owner' })
    const name = within(you).getByRole('textbox', { name: 'Full name' })
    expect(name).toHaveValue('Adam Admin')
    await user.clear(name)
    await user.type(name, 'Will Owner')
    const email = within(you).getByRole('textbox', { name: 'Email' })
    await user.clear(email)
    await user.type(email, 'will@example.org')
    await user.type(within(you).getByLabelText('New password'), PASSWORD)

    const leader = screen.getByRole('group', { name: 'Leader of group1' })
    expect(within(leader).getByRole('textbox', { name: 'Full name' })).toHaveValue('Vaughn')
    // The host of a group (decision D-57) gets their own link too.
    const host = screen.getByRole('group', { name: 'group1 meets in their home' })
    expect(within(host).getByRole('textbox', { name: 'Full name' })).toHaveValue('Hana')

    // Two lists (D-66): the searcher conditions, and the provider conditions a provider also meets.
    expect(screen.getByRole('textbox', { name: 'Provider condition 1' })).toHaveValue(
      'Has a credible testimony',
    )
    const second = screen.getByRole('textbox', { name: 'Searcher condition 2' })
    await user.clear(second)
    await user.type(second, 'Is known to the group leader')
    await user.click(screen.getByRole('button', { name: 'Complete setup' }))

    expect(await screen.findByRole('heading', { name: 'Skills is set up' })).toBeVisible()
    expect(api.last('POST /setup/complete')?.body).toEqual({
      code: CODE,
      owner: {
        name: 'Will Owner',
        email: 'will@example.org',
        mobile_number: '+447770497700',
        password: PASSWORD,
      },
      people: [
        {
          id: 'v1',
          name: 'Vaughn',
          email: 'verifier@example.com',
          mobile_number: '+447770497701',
        },
        { id: 'h1', name: 'Hana', email: 'host@example.com', mobile_number: '+447770497702' },
      ],
      searcher_conditions: ['Attends a home group', 'Is known to the group leader'],
      provider_conditions: ['Has a credible testimony'],
    })
    expect(api.last('POST /auth/login')?.body).toEqual({
      email: 'will@example.org',
      password: PASSWORD,
    })
  })

  it('checks the form before sending it', async () => {
    const user = userEvent.setup({ delay: null })
    const api = mockApi({ 'POST /setup/lookup': () => json(200, VIEW) })
    await openWithCode(user)
    await user.clear(await screen.findByRole('textbox', { name: 'Searcher condition 1' }))
    await user.click(screen.getByRole('button', { name: 'Complete setup' }))
    expect(await screen.findAllByText('This field is required.')).not.toHaveLength(0)
    expect(api.count('POST /setup/complete')).toBe(0)
  })
})

describe('the set-your-password link of a leader', () => {
  it('sets the password with the token from the link', async () => {
    const user = userEvent.setup({ delay: null })
    const api = mockApi({ 'POST /auth/reset-password': () => json(204) })
    renderApp(`/set-password?token=${LINK_VALUE}`)
    expect(await screen.findByRole('heading', { name: 'Choose your password' })).toBeVisible()
    await user.type(screen.getByLabelText('New password'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Save new password' }))
    expect(await screen.findByRole('status')).toHaveTextContent(/Your password is set/)
    expect(api.last('POST /auth/reset-password')?.body).toEqual({
      token: LINK_VALUE,
      new_password: PASSWORD,
    })
  })
})
