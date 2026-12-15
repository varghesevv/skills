import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { applyForProvider } from '../../api/person'
import { useAuth, usePerson } from '../../auth/AuthContext'
import { t } from '../../i18n'
import { PERSON_SKILLS, PERSON_VOLUNTEER } from '../../portals/config'
import { errorMessage } from '../../shared/errors'
import { takeFlash } from '../../shared/flash'
import { Alert } from '../../shared/ui'
import { usePageTitle } from '../../shared/usePageTitle'
import ApplicantHome from './ApplicantHome'
import { LocationPanel } from './leader/GroupLocation'
import { leadsOwnGroup } from './leads'
import ProfilePage from './provider/ProfilePage'
import VouchShare from './VouchShare'

/** What a person sees after signing in depends on their status, read from the server. */
export default function PersonHome() {
  const person = usePerson()
  if (person.status === 'pending') return <ApplicantHome />
  if (person.status === 'revoked') return <RevokedHome />
  return <MemberHome />
}

function RevokedHome() {
  usePageTitle(t('revoked.title'))
  return (
    <div className="container">
      <div className="card">
        <h1>{t('revoked.title')}</h1>
        <p>{t('revoked.text')}</p>
      </div>
    </div>
  )
}

/** The places a person goes most, first the ones of their status (docs/design-system.md, 2.6). */
function tiles(): { to: string; label: string }[] {
  const all: { to: string; label: string; show: boolean }[] = [
    { to: PERSON_VOLUNTEER, label: t('volunteer.link'), show: true },
  ]
  return all.filter((tile) => tile.show)
}

/** Admitted people: the screens for each status arrive in later steps of the roadmap. */
function MemberHome() {
  const person = usePerson()
  // A page that changed who the person is leaves its outcome here (see MyGroup).
  const [notice] = useState(takeFlash)
  usePageTitle(t('nav.home'))
  // A provider lands on their profile (details, skills and labels, availability), the page they
  // keep up to date most; the rest of the home page follows it.
  const provider = person.status === 'provider'
  return (
    <div className="container">
      {provider && <ProfilePage />}
      <div className="card">
        {notice && (
          <Alert kind="success" focus>
            {notice}
          </Alert>
        )}
        {/* A provider's page starts with their profile and its heading: one h1 a page. */}
        {provider ? (
          <h2>{t('member.welcome', { name: person.full_name })}</h2>
        ) : (
          <h1>{t('member.welcome', { name: person.full_name })}</h1>
        )}
        <p>
          {t('member.church', { name: person.church.name })}
          {person.home_group ? `, ${t('member.group', { name: person.home_group.name })}` : ''}
        </p>
        <ul className="tiles plain-list">
          {tiles().map((tile) => (
            <li key={tile.to}>
              <Link className="card shortcut" to={tile.to}>
                <span aria-hidden="true">+{'\u00a0'}</span>
                {tile.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {/* A member sees where their group meets, its pin included; its leader sees it on My group. */}
      {person.home_group && !leadsOwnGroup(person) && (
        <div className="card">
          <LocationPanel group={person.home_group} />
        </div>
      )}
      {person.status === 'searcher' && <Upgrade />}
    </div>
  )
}

/** A searcher can ask to offer their skills. After asking they share a vouch link and see the
 *  vouches, like an applicant, and keep searching. */
function Upgrade() {
  const person = usePerson()
  const { setPerson } = useAuth()
  const apply = useMutation({
    mutationFn: applyForProvider,
    onSuccess: (updated) => setPerson(updated),
  })
  if (person.requested_status === 'provider') {
    return (
      <>
        <section className="card" aria-labelledby="upgrade-waiting">
          <h2 id="upgrade-waiting">{t('upgrade.waiting.title')}</h2>
          <p>
            {person.vouch_count === 1
              ? t('upgrade.waiting.one')
              : t('upgrade.waiting', { count: person.vouch_count })}
          </p>
          <p>{t('upgrade.chooseSkills.text')}</p>
          <Link className="btn btn-quiet" to={PERSON_SKILLS}>
            {t('upgrade.chooseSkills')}
          </Link>
        </section>
        <VouchShare />
      </>
    )
  }
  return (
    <section className="card" aria-labelledby="upgrade-title">
      <h2 id="upgrade-title">{t('upgrade.title')}</h2>
      <p>{t('upgrade.text')}</p>
      {apply.isError && (
        <Alert kind="error" focus>
          {errorMessage(apply.error)}
        </Alert>
      )}
      <button
        type="button"
        className="btn btn-primary"
        disabled={apply.isPending}
        onClick={() => apply.mutate()}
      >
        {apply.isPending ? t('upgrade.working') : t('upgrade.apply')}
      </button>
    </section>
  )
}
