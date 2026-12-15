import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ThemeToggle from './ThemeToggle'
import { applyTheme, savedTheme, shownTheme } from './theme'

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  vi.restoreAllMocks()
})

describe('the theme choice', () => {
  it('is "system" until one is chosen', () => {
    expect(savedTheme()).toBe('system')
  })

  it('sets and remembers dark, and goes back to the system setting', () => {
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(savedTheme()).toBe('dark')
    applyTheme('system')
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(savedTheme()).toBe('system')
  })

  it('ignores a saved value it does not know', () => {
    localStorage.setItem('skills.theme', 'purple')
    expect(savedTheme()).toBe('system')
  })

  it('still applies for this visit when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(savedTheme()).toBe('system')
  })

  it('shows the device setting until a theme is chosen', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('dark') }))
    expect(shownTheme()).toBe('dark')
    applyTheme('light')
    expect(shownTheme()).toBe('light')
    vi.unstubAllGlobals()
  })

  it('switches between light and dark, and remembers the choice', async () => {
    render(<ThemeToggle />)
    const toggle = screen.getByRole('button', { name: 'Dark theme' })
    expect(toggle).toHaveAttribute('title', 'Appearance')
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(savedTheme()).toBe('dark')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(toggle)
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(savedTheme()).toBe('light')
  })
})
