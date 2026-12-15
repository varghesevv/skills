import { t } from '../../i18n'
import { usePageTitle } from '../../shared/usePageTitle'
import LeaveAccount from './LeaveAccount'

/** Leaving Skills: closing one's own account, from the profile menu. */
export default function Leave() {
  usePageTitle(t('applicant.leave.title'))
  return (
    <div className="container stack">
      <LeaveAccount />
    </div>
  )
}
