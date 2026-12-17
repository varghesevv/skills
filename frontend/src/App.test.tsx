import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { getRefreshToken } from './auth/tokenStore'
import { OLD_REFRESH, json, makePerson, mockApi, renderApp, signedInAs, tokens } from './testUtils'

const quiet = {
  'GET /me/notifications?limit=50': () => json(200, { items: [], total: 0, unread_count: 0 }),
}
const asPerson = (status: string = 'searcher') =>
  signedInAs(undefined, {
    ...quiet,
    'GET /me': () =>
      json(200, makePerson({ status: status as 'searcher', full_name: 'Sam Searcher' })),
  })

describe('public pages', () => {
  it('offers to join and to log in on the landing page', async () => {
    mockApi({})
    renderApp('/')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/trusted network/i)
    const signUp = screen.getAllByRole('link', { name: 'Join' }).map((l) => l.getAttribute('href'))
    expect(signUp).toContain('/sign-up')
    const signIn = screen
      .getAllByRole('link', { name: 'Log in' })
      .map((l) => l.getAttribute('href'))
    expect(signIn).toContain('/sign-in')
  })

  it('shows the purpose and mission statement of initial.json on the home page', async () => {
    mockApi({
      'GET /app/config': () =>
        json(200, {
          terminology: { profile: 'default', terms: {} },
          app: { min_version: '1.0.0', latest_version: '1.0.0' },
          purpose: 'Welcome to Grace',
          mission_statement: 'Ask the {freelancers} you trust.',
        }),
    })
    renderApp('/')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Welcome to Grace')
    expect(screen.getByText('Ask the freelancers you trust.')).toBeVisible()
  })

  it('shows the purpose of initial.json at the top of Join', async () => {
    mockApi({
      'GET /app/config': () =>
        json(200, {
          terminology: { profile: 'default', terms: {} },
          app: { min_version: '1.0.0', latest_version: '1.0.0' },
          purpose: 'A trusted network for the {homegroups} of Grace',
        }),
      'GET /churches': () => json(200, { items: [] }),
    })
    renderApp('/sign-up')
    expect(await screen.findByText('A trusted network for the home groups of Grace')).toBeVisible()
  })

  it('offers the day and night switch in the top bar before anyone logs in', async () => {
    mockApi({})
    renderApp('/')
    const banner = within(await screen.findByRole('banner'))
    expect(banner.getByRole('button', { name: 'Dark theme' })).toHaveAttribute(
      'title',
      'Appearance',
    )
  })

  it('shows a not-found page', async () => {
    mockApi({})
    renderApp('/nothing-here')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it.each(['/login', '/login/admin', '/login/church', '/register', '/register/freelancer'])(
    'moves the older address %s to the sign-in or the sign-up',
    async (path) => {
      mockApi({})
      renderApp(path)
      const heading = path.startsWith('/register') ? 'Join' : 'Log in'
      expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
    },
  )
})

describe('the older portals', () => {
  it.each(['/freelancer', '/workhost/search', '/organisation', '/admin/labels'])(
    'show the not-found page at %s',
    async (path) => {
      mockApi({})
      renderApp(path)
      expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    },
  )
})

describe('protected pages', () => {
  it.each(['/member', '/member/search', '/member/reports', '/member/account'])(
    'sends a visitor from %s to log in',
    async (path) => {
      mockApi({})
      renderApp(path)
      expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    },
  )

  it('restores the session after a reload using the refresh token', async () => {
    const api = asPerson()
    renderApp('/member')
    expect(await screen.findByRole('heading', { name: 'Welcome, Sam Searcher' })).toBeVisible()
    expect(api.last('POST /auth/refresh')?.body).toEqual({ refresh_token: OLD_REFRESH })
    expect(getRefreshToken()).toBe('refresh-2')
  })

  it('does not open anything when the answer about who is signed in cannot be read', async () => {
    signedInAs(undefined, { ...quiet, 'GET /me': () => new Response('not json', { status: 200 }) })
    renderApp('/member')
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('logs out: revokes the token, forgets it and returns to the sign-in page', async () => {
    const user = userEvent.setup({ delay: null })
    const api = asPerson()
    renderApp('/member')
    await user.click(await screen.findByRole('button', { name: 'Log out' }))
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(api.last('POST /auth/logout')?.body).toEqual({
      refresh_token: tokens('2').refresh_token,
    })
    expect(getRefreshToken()).toBeNull()
  })
})
