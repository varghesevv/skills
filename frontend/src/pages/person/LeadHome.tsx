import { useId, useState, type ComponentType } from 'react'

import type { PersonMe } from '../../api/types'
import { usePerson } from '../../auth/AuthContext'
import { t } from '../../i18n'
import {
  ADMIN_GROUPS,
  ADMIN_STEP_DOWNS,
  ADMIN_VOLUNTEERS,
  ADMIN_HANDOVER,
  ADMIN_REPORTS,
  LEADER_APPLICANTS,
  LEADER_PLACEMENTS,
  LEADER_FLAGGED,
  LEADER_INVITATIONS,
  LEADER_MEMBERS,
  LEADER_REVOKED,
  OWNER_ADMIN_HANDOVERS,
  OWNER_CHURCHES,
  OWNER_HANDOVER,
  OWNER_LABELS,
  OWNER_FEEDBACK,
  OWNER_VIEWS,
  PERSON_MOVES,
} from '../../portals/config'
import { EmbeddedContext, usePageTitle } from '../../shared/usePageTitle'
import { navFor, type NavGroup, type NavLinkItem } from '../../shell/nav'
import Applicants from './leader/Applicants'
import Flagged from './leader/Flagged'
import GroupInvitations from './leader/GroupInvitations'
import StepDownRequests from './leader/StepDown'
import Groups from './leader/Groups'
import Members from './leader/Members'
import Placements from './leader/Placements'
import Revoked from './leader/Revoked'
import { ListScopeContext } from './leader/scope'
import Moves from './Moves'
import AdminHandoverPage from './owner/AdminHandover'
import AdminHandoversPage from './owner/AdminHandovers'
import Churches from './owner/Churches'
import HandoverPage from './owner/Handover'
import AdminLabelsPage from './owner/Labels'
import Reports from './owner/reports/Reports'
import FeedbackPage from './owner/Feedback'
import Views from './owner/Views'
import Volunteers from './leader/Volunteers'

/** The screen each item opens in its panel: the same as at its own address. */
const SCREENS: Record<string, ComponentType> = {
  [LEADER_APPLICANTS]: Applicants,
  [LEADER_PLACEMENTS]: Placements,
  [LEADER_MEMBERS]: Members,
  [LEADER_FLAGGED]: Flagged,
  [LEADER_REVOKED]: Revoked,
  [LEADER_INVITATIONS]: GroupInvitations,
  [PERSON_MOVES]: Moves,
  [ADMIN_GROUPS]: Groups,
  [ADMIN_VOLUNTEERS]: Volunteers,
  [ADMIN_STEP_DOWNS]: StepDownRequests,
  [ADMIN_REPORTS]: Reports,
  [ADMIN_HANDOVER]: AdminHandoverPage,
  [OWNER_HANDOVER]: HandoverPage,
  [OWNER_VIEWS]: Views,
  [OWNER_FEEDBACK]: FeedbackPage,
  [OWNER_LABELS]: AdminLabelsPage,
  [OWNER_CHURCHES]: Churches,
  [OWNER_ADMIN_HANDOVERS]: AdminHandoversPage,
}

/** A sentence that explains a screen, shown on hovering (or focusing) the info icon by its name. */
const INFO: Record<string, (person: PersonMe) => string> = {
  [ADMIN_GROUPS]: () => t('admin.groups.note'),
  [ADMIN_VOLUNTEERS]: () => t('volunteers.lead'),
  [ADMIN_STEP_DOWNS]: () => t('stepDowns.lead'),
  [LEADER_APPLICANTS]: () => t('leader.applicants.lead'),
  [LEADER_PLACEMENTS]: () => t('placements.lead'),
  [LEADER_FLAGGED]: () => t('leader.flagged.lead'),
  [LEADER_REVOKED]: () => t('leader.revoked.lead'),
  [ADMIN_REPORTS]: (person) =>
    person.status === 'owner' ? t('adminReports.lead') : t('reports.leadAdmin'),
  [OWNER_VIEWS]: () => t('views.lead'),
  [OWNER_FEEDBACK]: () => t('ownerFeedback.lead'),
  [OWNER_LABELS]: () => t('adminLabels.lead'),
  [OWNER_CHURCHES]: () => t('owner.churches.lead'),
  [OWNER_ADMIN_HANDOVERS]: () => t('adminHandovers.lead'),
  [OWNER_HANDOVER]: (person) =>
    person.status === 'owner' ? t('handover.leadOwner') : t('handover.leadAdmin'),
}

/** The page of a Leader, Admin or Owner tab: each of its screens is a row with a triangle that
 *  opens the screen in a panel underneath. Several can be open; a closed one loads nothing. */
export default function LeadHome({ id }: { id: NavGroup['id'] }) {
  const person = usePerson()
  const group = navFor(person).find((g) => g.id === id)
  usePageTitle(group?.label ?? '')
  if (!group) return null
  return (
    <div className="container">
      <h1>{group.label}</h1>
      <div className="lead-panels">
        <ListScopeContext.Provider value={id === 'church' ? 'group' : 'church'}>
          {group.links.map((item) => (
            <Panel key={item.to} item={item} />
          ))}
        </ListScopeContext.Provider>
      </div>
    </div>
  )
}

function Panel({ item }: { item: NavLinkItem }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const person = usePerson()
  const Screen = SCREENS[item.to]
  const info = INFO[item.to]?.(person)
  return (
    <section className="card lead-panel">
      <h2 className="lead-panel-heading">
        <button
          type="button"
          className="lead-panel-toggle"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <svg
            className="lead-panel-triangle"
            width="12"
            height="12"
            viewBox="0 0 12 12"
            aria-hidden="true"
          >
            <path d="M3 1.5 9 6l-6 4.5z" fill="currentColor" />
          </svg>
          {item.label}
        </button>
        {info && <InfoTip text={info} label={item.label} />}
      </h2>
      <div id={id} className="lead-panel-body" hidden={!open}>
        {open && Screen && (
          <EmbeddedContext.Provider value={true}>
            <Screen />
          </EmbeddedContext.Provider>
        )}
      </div>
    </section>
  )
}

/** An info icon whose sentence shows while the pointer is over it or it has the focus. */
function InfoTip({ text, label }: { text: string; label: string }) {
  const id = useId()
  return (
    <span className="info-tip">
      <button
        type="button"
        className="info-button"
        aria-label={t('common.aboutThis', { name: label })}
        aria-describedby={id}
      >
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 9v5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="10" cy="6.25" r="1.1" fill="currentColor" />
        </svg>
      </button>
      <span id={id} role="tooltip" className="info-tip-text">
        {text}
      </span>
    </span>
  )
}
