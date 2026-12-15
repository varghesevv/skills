import { useState } from 'react'

import { t } from '../i18n'
import { applyTheme, shownTheme } from './theme'

/** A circle half light, half dark: switches between the light and the dark theme. Until it is
 *  used the page follows the device's setting; the choice is kept in this browser only. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState(shownTheme)
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      aria-label={t('theme.dark')}
      aria-pressed={dark}
      title={t('theme.title')}
      onClick={() => {
        const next = dark ? 'light' : 'dark'
        applyTheme(next)
        setTheme(next)
      }}
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" />
      </svg>
    </button>
  )
}
