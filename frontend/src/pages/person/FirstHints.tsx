import { useState } from 'react'
import { Link } from 'react-router-dom'

import type { PersonMe, PersonStatus } from '../../api/types'
import { t, type StringKey } from '../../i18n'
import {
  ADMIN_GROUPS,
  ADMIN_HOME,
  ADMIN_STEP_DOWNS,
  ADMIN_VOLUNTEERS,
  LEADER_APPLICANTS,
  LEADER_INVITATIONS,
  LEADER_PLACEMENTS,
  OWNER_ADMIN_HANDOVERS,
  OWNER_CHURCHES,
  OWNER_LABELS,
  LEADER_HOME,
  OWNER_HOME,
  PERSON_AVAILABILITY,
  PERSON_PROFILE,
  PERSON_RATINGS,
  PERSON_RATINGS_GIVEN,
  PERSON_SEARCH,
  PERSON_VOLUNTEER,
} from '../../portals/config'
import { useCurrency } from '../../shared/currency'
import { statusWord } from '../../shared/statusWord'

export type Role = Exclude<PersonStatus, 'pending' | 'revoked'>

/** One hint: a sentence, and the place it talks about. */
type Hint = { text: StringKey; to: string; link: StringKey }

// What each role can do first. A person sees the hints of their own status, once: when they are
// admitted, and again each time their status changes (a searcher who becomes a provider, a
// member appointed group leader, and so on).
const HINTS: Record<Role, Hint[]> = {
  searcher: [
    { text: 'hints.searcher.search', to: PERSON_SEARCH, link: 'nav.search' },
    { text: 'hints.searcher.rate', to: PERSON_RATINGS_GIVEN, link: 'nav.given' },
    { text: 'hints.searcher.volunteer', to: PERSON_VOLUNTEER, link: 'volunteer.link' },
  ],
  provider: [
    { text: 'hints.provider.profile', to: PERSON_PROFILE, link: 'nav.profile' },
    { text: 'hints.provider.away', to: PERSON_AVAILABILITY, link: 'nav.availability' },
    { text: 'hints.provider.ratings', to: PERSON_RATINGS, link: 'nav.ratings' },
    { text: 'hints.provider.search', to: PERSON_SEARCH, link: 'nav.search' },
  ],
  verifier: [
    { text: 'hints.leader.tab', to: LEADER_HOME, link: 'leader.nav.label' },
    { text: 'hints.leader.applicants', to: LEADER_APPLICANTS, link: 'leader.nav.applicants' },
    { text: 'hints.leader.placements', to: LEADER_PLACEMENTS, link: 'placements.nav' },
    { text: 'hints.leader.invite', to: LEADER_INVITATIONS, link: 'invitations.nav' },
  ],
  admin: [
    { text: 'hints.admin.tab', to: ADMIN_HOME, link: 'nav.admin' },
    { text: 'hints.admin.applicants', to: LEADER_APPLICANTS, link: 'leader.nav.applicants' },
    { text: 'hints.admin.groups', to: ADMIN_GROUPS, link: 'admin.nav.groups' },
    { text: 'hints.admin.volunteers', to: ADMIN_VOLUNTEERS, link: 'volunteers.nav' },
    { text: 'hints.admin.stepDowns', to: ADMIN_STEP_DOWNS, link: 'stepDowns.nav' },
  ],
  owner: [
    { text: 'hints.owner.tab', to: OWNER_HOME, link: 'nav.owner' },
    { text: 'hints.owner.churches', to: OWNER_CHURCHES, link: 'owner.nav.churches' },
    { text: 'hints.owner.labels', to: OWNER_LABELS, link: 'nav.adminLabels' },
    { text: 'hints.owner.handovers', to: OWNER_ADMIN_HANDOVERS, link: 'adminHandovers.nav' },
    { text: 'hints.owner.admin', to: ADMIN_HOME, link: 'nav.admin' },
  ],
}

const KEY = 'skills.hints.seen'

function storageKey(personId: string, role: Role): string {
  return `${KEY}.${personId}.${role}`
}

function seen(person: PersonMe, role: Role): boolean {
  try {
    return localStorage.getItem(storageKey(person.id, role)) !== null
  } catch {
    return false
  }
}

/** Remember that this person has seen the hints of this status (also used by tests that look at
 *  the rest of Home and need the card out of the way). */
export function markHintsSeen(personId: string, role: Role): void {
  try {
    localStorage.setItem(storageKey(personId, role), new Date().toISOString())
  } catch {
    // Private browsing without storage: the hints just show again next time.
  }
}

/** "Getting started as …": a few hints the first time someone logs in with a status, on Home. */
export default function FirstHints({ person }: { person: PersonMe }) {
  const role = person.status in HINTS ? (person.status as Role) : null
  const [hidden, setHidden] = useState(() => role === null || seen(person, role))
  const currency = useCurrency()
  if (role === null || hidden) return null
  const word = statusWord(person)
  const name = `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`
  return (
    <section className={`card first-hints first-hints--${role}`} aria-labelledby="first-hints">
      <h2 id="first-hints">
        <span className={`role-dot role-dot--${role}`} aria-hidden="true" />
        {t('hints.title', { role: name })}
      </h2>
      <ul className="first-hints-list">
        {HINTS[role].map((hint) => (
          <li key={hint.text}>
            <Link to={hint.to}>{t(hint.link)}</Link>
            {': '}
            {t(hint.text, { currency })}
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="btn btn-quiet"
        onClick={() => {
          markHintsSeen(person.id, role)
          setHidden(true)
        }}
      >
        {t('hints.done')}
      </button>
    </section>
  )
}
