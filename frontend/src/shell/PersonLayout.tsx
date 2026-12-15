import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'

import { fetchNotifications, fetchToDo } from '../api/person'
import { useAuth, usePerson } from '../auth/AuthContext'
import { t } from '../i18n'
import { NOTIFICATIONS_KEY, NOTIFICATIONS_POLL_MS } from '../pages/person/Notifications'
import {
  LEADER_GROUP,
  PERSON_ACCOUNT,
  PERSON_FEEDBACK,
  PERSON_VOUCHES_RECEIVED,
  PERSON_LEAVE,
  PERSON_DOWNLOADS,
  PERSON_HOME,
  PERSON_MOVES,
  PERSON_NOTIFICATIONS,
  PRIVACY,
} from '../portals/config'
import ThemeToggle from '../shared/ThemeToggle'
import GroupMenu, { Count, CountWords } from './GroupMenu'
import TrustModel from './TrustModel'
import { trackPage } from '../shared/lastPage'
import { atLeast, navFor, sectionsOf, type NavGroup } from './nav'
import { useDesktop, useWide } from './useWide'
import { statusWord } from '../shared/statusWord'

/** A magnifying glass: the link to the freelancer search. */
function SearchIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 20 20" />
    </svg>
  )
}

/** Three stars: the link to the ratings the person gave. */
function StarsIcon() {
  const star = (x: number, y: number, r: number) => {
    const points = Array.from({ length: 10 }, (_, i) => {
      const angle = (Math.PI / 5) * i - Math.PI / 2
      const radius = i % 2 === 0 ? r : r * 0.48
      return `${(x + radius * Math.cos(angle)).toFixed(2)},${(y + radius * Math.sin(angle)).toFixed(2)}`
    })
    return <polygon key={`${x},${y}`} points={points.join(' ')} />
  }
  return (
    <svg
      width="42"
      height="24"
      viewBox="0 0 42 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {star(7, 12, 6.5)}
      {star(21, 12, 6.5)}
      {star(35, 12, 6.5)}
    </svg>
  )
}

/** A shovel: a provider's own page. The icon is by Magnific from
 *  Flaticon, credited on the privacy page; it is drawn in the text colour through a mask. */
function ShovelIcon() {
  return <span className="mask-icon mask-icon--shovel" aria-hidden="true" />
}

/** A bell: the link to the notifications. */
function BellIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
      <path d="M10.3 20a1.9 1.9 0 0 0 3.4 0" />
    </svg>
  )
}

/** A shield with a tick: the vouches received. */
function VouchIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6L12 3Z" />
      <path d="m8.75 12 2.25 2.25 4.25-4.5" />
    </svg>
  )
}

/** A head and shoulders in a circle: the button of the account menu. */
function ProfileIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="10" r="3.25" />
      <path d="M6.2 18.4a6.5 6.5 0 0 1 11.6 0" />
    </svg>
  )
}

/** The signed-in frame of a person of the church trust model (docs/design-system.md, section 2.2).
 *  From tablet width: a top bar (Skills, Notifications, Account) over a toolbar with the groups
 *  of links the person's status allows, in a "Use" and a "Lead" section. On a phone: one Menu
 *  button with every group under a heading. */
/** The counts behind the small numbers on Leader, Admin and Owner; a page that changes one of
 *  them may reload it at once (it reloads every minute anyway). */
export const TO_DO_KEY = ['to-do'] as const

export default function PersonLayout() {
  const person = usePerson()
  const { signOut } = useAuth()
  const wide = useWide()
  const desktop = useDesktop()
  const [menuOpen, setMenuOpen] = useState(false)
  const [trustOpen, setTrustOpen] = useState(false)
  const trustButton = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const menuButton = useRef<HTMLButtonElement>(null)
  // A revoked person has no access to the list; everyone else is told what is new.
  const notifications = useQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: fetchNotifications,
    refetchInterval: NOTIFICATIONS_POLL_MS,
    enabled: person.status !== 'revoked',
  })
  const unread = notifications.data?.unread_count ?? 0
  // What waits for a leader in each of their menus: the small numbers on Leader, Admin, Owner.
  const leads = ['verifier', 'admin', 'owner'].includes(person.status)
  const toDo = useQuery({
    queryKey: TO_DO_KEY,
    queryFn: fetchToDo,
    refetchInterval: NOTIFICATIONS_POLL_MS,
    enabled: leads,
  })
  const open = person.status !== 'revoked'
  const groups: NavGroup[] = navFor(person)
  // Someone who leads no group has no Leader tab: what waits for a leader counts under Admin,
  // where their lists of every group are.
  const hasLeaderTab = groups.some((g) => g.id === 'church')
  const waiting: Record<string, number> = {
    church: toDo.data?.leader ?? 0,
    admin: (toDo.data?.admin ?? 0) + (hasLeaderTab ? 0 : (toDo.data?.leader ?? 0)),
    owner: toDo.data?.owner ?? 0,
  }

  // A page change closes the phone's menu.
  useEffect(() => setMenuOpen(false), [location.pathname])
  // Feedback says which page it is about: the one before the feedback page.
  useEffect(() => trackPage(location.pathname), [location.pathname])
  // Going to another screen puts the Trust model away.
  useEffect(() => setTrustOpen(false), [location.key])

  const accountLinks = [
    ...(open ? [{ to: PERSON_ACCOUNT, label: t('account.link') }] : []),
    // An admitted member asks to move to another group of their church.
    ...(open && atLeast(person, 'searcher') ? [{ to: PERSON_MOVES, label: t('moves.link') }] : []),
    ...(open ? [{ to: PERSON_DOWNLOADS, label: t('downloads.link') }] : []),
    // Any admitted member tells the OWNER about a bug, a missing feature or an idea (D-65).
    ...(open && atLeast(person, 'searcher')
      ? [{ to: PERSON_FEEDBACK, label: t('feedback.link') }]
      : []),
    { to: PRIVACY, label: t('privacy.link') },
    ...(open ? [{ to: PERSON_LEAVE, label: t('applicant.leave.title') }] : []),
  ]
  const account = { id: 'account', label: t('nav.account'), links: accountLinks }
  const signOutItem = (
    <li>
      <p className="navgroup-email">{person.email}</p>
      <button
        type="button"
        className="btn btn-quiet navgroup-signout"
        onClick={() => void signOut()}
      >
        {t('nav.logOut')}
      </button>
    </li>
  )
  const close = () => setMenuOpen(false)

  const notificationsLabel =
    unread > 0 ? t('notifications.link.unread', { count: unread }) : t('notifications.link')
  const notificationsLink = open && (
    <Link
      className="icon-btn topbar-notifications"
      to={PERSON_NOTIFICATIONS}
      aria-label={notificationsLabel}
      title={notificationsLabel}
    >
      <BellIcon />
      {unread > 0 && (
        <span className="topbar-badge" aria-hidden="true">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </Link>
  )

  // The vouches received, with how many count now; the icon opens who gave them.
  const vouchesLabel = t('vouch.received.icon', { count: person.vouch_count })
  const vouchesLink = open && (
    <Link
      className="icon-btn topbar-vouches"
      to={PERSON_VOUCHES_RECEIVED}
      aria-label={vouchesLabel}
      title={vouchesLabel}
    >
      <VouchIcon />
      <span className="topbar-vouches-count" aria-hidden="true">
        {person.vouch_count}
      </span>
    </Link>
  )

  // A tab is current on its own page and on every page it leads to.
  const inTab = (group: NavGroup) =>
    location.pathname === group.home ||
    group.links.some((item) => location.pathname.startsWith(item.to))
  const renderTab = (group: NavGroup) => {
    const count = leads ? (waiting[group.id] ?? 0) : 0
    return (
      <nav key={group.id} className="topbar-group" aria-label={group.label}>
        <Link
          className="btn btn-quiet navgroup-tab"
          to={group.home ?? PERSON_HOME}
          aria-current={inTab(group) ? 'page' : undefined}
          onClick={close}
        >
          {count > 0 && <Count count={count} />}
          {group.label}
          {count > 0 && <CountWords count={count} />}
        </Link>
      </nav>
    )
  }
  const renderGroup = (group: NavGroup) =>
    group.disabled ? (
      // An applicant's Use buttons, switched off; on a narrow screen's Menu they are left out.
      wide ? (
        <div key={group.id} className="topbar-nav" role="group" aria-label={group.label}>
          {(group.inline ? group.links : [{ to: group.id, label: group.label }]).map((item) => (
            <button
              key={item.to}
              type="button"
              className="btn btn-quiet toolbar-icon"
              disabled
              aria-label={item.label}
              title={t('nav.afterAdmission', { name: item.hint ?? item.label })}
            >
              {'icon' in item && item.icon === 'search' ? (
                <SearchIcon />
              ) : 'icon' in item && item.icon === 'ratings' ? (
                <StarsIcon />
              ) : (
                <ShovelIcon />
              )}
            </button>
          ))}
        </div>
      ) : null
    ) : group.home ? (
      renderTab(group)
    ) : group.inline && wide ? (
      <nav key={group.id} className="topbar-nav" aria-label={group.label}>
        {group.links.map((item) =>
          item.icon ? (
            <NavLink
              key={item.to}
              className="btn btn-quiet toolbar-icon"
              to={item.to}
              aria-label={item.label}
              title={item.hint ?? item.label}
            >
              {item.icon === 'search' ? (
                <SearchIcon />
              ) : item.icon === 'services' ? (
                <ShovelIcon />
              ) : (
                <StarsIcon />
              )}
            </NavLink>
          ) : (
            <NavLink key={item.to} className="btn btn-quiet" to={item.to}>
              {item.label}
            </NavLink>
          ),
        )}
      </nav>
    ) : (
      <nav key={group.id} className="topbar-group" aria-label={group.label}>
        <GroupMenu
          group={group}
          panel={!wide}
          onNavigate={close}
          count={leads ? (waiting[group.id] ?? 0) : 0}
        />
      </nav>
    )
  const accountMenu = (
    <nav className="topbar-group topbar-account" aria-label={t('nav.account')}>
      <GroupMenu group={account} panel={!wide} onNavigate={close} icon={<ProfileIcon />}>
        {signOutItem}
      </GroupMenu>
    </nav>
  )

  // On a desktop there is one bar: Skills, the groups, then the bell and the profile icon. On a
  // tablet the groups fill a toolbar of their own under the top bar, which keeps Skills and the
  // two icons; with no groups at all (an applicant, a revoked person) there is only the top bar.
  const toolbar = wide && groups.length > 0
  const iconsInToolbar = toolbar && desktop
  // The Trust model link opens its panel under the bars; a second press, Close or Escape puts
  // it away and gives the focus back to the link.
  const closeTrust = () => {
    setTrustOpen(false)
    trustButton.current?.focus()
  }
  const trustLink = open && (
    <button
      type="button"
      ref={trustButton}
      className="btn btn-quiet trust-model-link"
      aria-expanded={trustOpen}
      aria-controls="main"
      onClick={() => {
        if (trustOpen) return closeTrust()
        setTrustOpen(true)
        setMenuOpen(false)
      }}
    >
      {t('trustModel.link')}
    </button>
  )
  const personal = (
    <div className="topbar-end">
      {trustLink}
      <ThemeToggle />
      {vouchesLink}
      {notificationsLink}
      {accountMenu}
    </div>
  )

  const brand = (
    <Link className="brand" to={PERSON_HOME}>
      {t('app.name')}
    </Link>
  )
  // Who the person is, after the button groups (on a phone, at the top of the Menu panel).
  const status = (
    <p className="toolbar-status">
      {t('member.yourStatus', {
        // In the bar an applicant is simply Pending; elsewhere it says what they wait for.
        status: person.status === 'pending' ? t('status.pending.short') : statusWord(person),
      })}
      {/* Hosting sits beside the status, never in it (decision D-57). */}
      {person.host_status && person.host_status !== 'none' && (
        <> · {t(`host.status.${person.host_status}`)}</>
      )}
      {person.home_group && (
        <>
          {' · '}
          {atLeast(person, 'verifier') ? (
            <Link className="toolbar-group" to={LEADER_GROUP}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                role="img"
                aria-label={t('member.yourGroupIcon')}
              >
                <path
                  d="M3 9.5 10 3.5l7 6M5 8v8.5h3.75v-4.5h2.5v4.5H15V8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {person.home_group.name}
            </Link>
          ) : (
            <span className="toolbar-group">
              <svg
                width="16"
                height="16"
                viewBox="0 0 20 20"
                role="img"
                aria-label={t('member.yourGroupIcon')}
              >
                <path
                  d="M3 9.5 10 3.5l7 6M5 8v8.5h3.75v-4.5h2.5v4.5H15V8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {person.home_group.name}
            </span>
          )}
        </>
      )}
    </p>
  )
  const sections = sectionsOf(groups).map((section) => (
    <div key={section.id} className={`toolbar-section toolbar-section--${section.id}`}>
      <span className="toolbar-label">{section.label}</span>
      <div className="button-group">{section.groups.map(renderGroup)}</div>
    </div>
  ))

  return (
    <div className="public">
      <a className="skip-link" href="#main">
        {t('skip.toContent')}
      </a>
      {iconsInToolbar ? (
        // A desktop: one bar, Skills then Use and Lead, the bell and the profile icon at its end.
        <div className="topbars">
          <header className="toolbar toolbar--single">
            {brand}
            {sections}
            {status}
            {personal}
          </header>
        </div>
      ) : (
        <div className="topbars">
          <header
            className="topbar"
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !wide && menuOpen) {
                setMenuOpen(false)
                menuButton.current?.focus()
              }
            }}
          >
            {brand}
            {wide ? (
              personal
            ) : (
              <>
                <ThemeToggle />
                {vouchesLink}
                {notificationsLink}
                <button
                  type="button"
                  ref={menuButton}
                  className="btn btn-quiet menu-button"
                  aria-expanded={menuOpen}
                  aria-controls="site-menu"
                  onClick={() => setMenuOpen(!menuOpen)}
                >
                  {t('nav.menu.open')}
                </button>
                <div id="site-menu" className="site-menu" data-open={menuOpen}>
                  {status}
                  {trustLink}
                  {groups.map(renderGroup)}
                  {accountMenu}
                </div>
              </>
            )}
          </header>
          {toolbar && (
            <div className="toolbar">
              {sections}
              {status}
            </div>
          )}
        </div>
      )}
      {/* While the Trust model is open it is the page: the screen under it comes back on Close. */}
      {trustOpen ? (
        <TrustModel onClose={closeTrust} />
      ) : (
        <main id="main" className="public-main" tabIndex={-1}>
          <Outlet />
        </main>
      )}
    </div>
  )
}
