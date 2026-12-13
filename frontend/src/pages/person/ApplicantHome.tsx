import { Link } from 'react-router-dom'

import { usePerson } from '../../auth/AuthContext'
import { t } from '../../i18n'
import { PERSON_ACCOUNT } from '../../portals/config'
import { Alert } from '../../shared/ui'
import VouchShare from './VouchShare'
import { usePageTitle } from '../../shared/usePageTitle'

/** A person waiting to be admitted: what happens next, and their vouch link. Where they applied,
 * the vouches so far and changing their choice are on My account; leaving is in the profile menu. */
export default function ApplicantHome() {
  usePageTitle(t('applicant.title'))
  const person = usePerson()

  return (
    <div className="container">
      <div className="card">
        <h1>{t('applicant.title')}</h1>
        <p className="lead">{t('applicant.lead')}</p>
        {person.placement_area && (
          <Alert kind="info">{t('applicant.waiting', { area: person.placement_area })}</Alert>
        )}
        <VouchShare
          inline
          between={
            <>
              <p className="hint">{t('applicant.vouchesHelp')}</p>
              <p className="hint">
                <Link to={PERSON_ACCOUNT}>{t('applicant.change.where')}</Link>
              </p>
            </>
          }
        />
      </div>
    </div>
  )
}
