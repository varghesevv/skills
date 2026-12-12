import { useId, useRef, useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'

import { t } from '../i18n'
import type { NavLinkItem } from './nav'

/** The menu of one group of links (docs/design-system.md, section 3.3). With `panel` it is a
 *  heading over an open list (inside the mobile Menu panel); without, a button that shows the
 *  list. A disclosure, not role="menu": Esc closes it and returns focus to the button, and focus
 *  leaving the group closes it. */
export default function GroupMenu({
  group,
  panel = false,
  onNavigate,
  icon,
  buttonClassName,
  count = 0,
  children,
}: {
  group: { id: string; label: string; links: NavLinkItem[] }
  panel?: boolean
  onNavigate?: () => void
  /** Shown on the button instead of the label, which stays its accessible name (the profile
   *  icon of the account menu). The phone's panel still shows the label as its heading. */
  icon?: ReactNode
  /** The class of the icon's button (default: a round icon button). */
  buttonClassName?: string
  /** How many things wait for the person in this menu: a small number at the button's corner. */
  count?: number
  /** Extra content under the links (the address and Log out of the account menu). */
  children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const shown = panel || open
  return (
    <div
      className={`navgroup${panel ? ' navgroup--panel' : ''}`}
      data-open={shown}
      ref={box}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          box.current?.querySelector('button')?.focus()
        }
      }}
      onBlur={(event) => {
        if (!panel && !event.currentTarget.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      {panel ? (
        <h2 className="navgroup-title">
          {group.label}
          {count > 0 && <Count count={count} />}
          {count > 0 && <CountWords count={count} />}
        </h2>
      ) : (
        <button
          type="button"
          className={icon ? (buttonClassName ?? 'icon-btn navgroup-icon') : 'btn btn-quiet'}
          aria-expanded={open}
          aria-controls={id}
          aria-label={icon ? group.label : undefined}
          title={icon ? group.label : undefined}
          onClick={() => setOpen(!open)}
        >
          {count > 0 && <Count count={count} />}
          {icon ?? (
            <>
              {group.label}
              <svg
                className="navgroup-caret"
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M3 4.5 6 7.5 9 4.5" />
              </svg>
            </>
          )}
          {count > 0 && <CountWords count={count} />}
        </button>
      )}
      <ul id={id} className="navgroup-list plain-list">
        {group.links.map((link) => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              onClick={() => {
                setOpen(false)
                onNavigate?.()
              }}
            >
              {link.label}
            </NavLink>
          </li>
        ))}
        {children}
      </ul>
    </div>
  )
}

/** The small number of things waiting in a menu; the words for a screen reader follow the name. */
export function Count({ count }: { count: number }) {
  return (
    <span className="navgroup-count" aria-hidden="true">
      {count > 99 ? '99+' : count}
    </span>
  )
}

export function CountWords({ count }: { count: number }) {
  return <span className="sr-only"> {t('nav.toDo', { count })}</span>
}
