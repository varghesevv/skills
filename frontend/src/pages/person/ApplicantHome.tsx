import { Link } from 'react-router-dom'

import { usePerson } from '../../auth/AuthContext'
import { t } from '../../i18n'
import { PERSON_ACCOUNT } from '../../portals/config'
import { Alert } from '../../shared/ui'
import LeaveAccount from './LeaveAccount'
import VouchShare from './VouchShare'
import { usePageTitle } from '../../shared/usePageTitle'

/** A person waiting to be admitted: where they applied and the vouches so far. Changing their
 * choice is on Account. */
export default function ApplicantHome() {
  usePageTitle(t('applicant.title'))
  const person = usePerson()
  const appliedFor = person.requested_status ?? 'searcher'

  return (
    <div className="container">
      <div className="card">
        <h1>{t('applicant.title')}</h1>
        <p className="lead">{t('applicant.lead')}</p>
        {person.placement_area && (
          <Alert kind="info">{t('applicant.waiting', { area: person.placement_area })}</Alert>
        )}
        <dl className="facts">
          <dt>{t('applicant.church')}</dt>
          <dd>{person.church.name}</dd>
          <dt>{t('applicant.group')}</dt>
          <dd>{person.home_group?.name ?? t('applicant.group.waiting')}</dd>
          {person.leader && (
            <>
              <dt>{t('applicant.leader')}</dt>
              <dd>{person.leader.name}</dd>
            </>
          )}
          <dt>{t('applicant.applyingFor')}</dt>
          <dd>{t(`applicant.applyingFor.${appliedFor}`)}</dd>
          <dt>{t('applicant.vouches')}</dt>
          <dd>
            {person.vouch_count === 1
              ? t('applicant.vouchCount.one')
              : t('applicant.vouchCount', { count: person.vouch_count })}
          </dd>
        </dl>
        <p className="hint">{t('applicant.vouchesHelp')}</p>
        <p className="hint">
          <Link to={PERSON_ACCOUNT}>{t('applicant.change.where')}</Link>
        </p>
      </div>
      <VouchShare />
      <LeaveAccount />
    </div>
  )
}
