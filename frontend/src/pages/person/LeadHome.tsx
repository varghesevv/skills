import { useId, useState, type ComponentType } from 'react'

import { usePerson } from '../../auth/AuthContext'
import {
  ADMIN_GROUPS,
  ADMIN_HANDOVER,
  ADMIN_REPORTS,
  LEADER_APPLICANTS,
  LEADER_FLAGGED,
  LEADER_GROUP,
  LEADER_INVITATIONS,
  LEADER_MEMBERS,
  LEADER_REVOKED,
  OWNER_ADMIN_HANDOVERS,
  OWNER_CHURCHES,
  OWNER_HANDOVER,
  OWNER_LABELS,
  OWNER_VIEWS,
  PERSON_GROUP_REQUESTS,
  PERSON_MOVES,
} from '../../portals/config'
import { EmbeddedContext, usePageTitle } from '../../shared/usePageTitle'
import { navFor, type NavGroup, type NavLinkItem } from '../../shell/nav'
import GroupRequests from './GroupRequests'
import Applicants from './leader/Applicants'
import Flagged from './leader/Flagged'
import GroupInvitations from './leader/GroupInvitations'
import Groups from './leader/Groups'
import Members from './leader/Members'
import MyGroup from './leader/MyGroup'
import Revoked from './leader/Revoked'
import Moves from './Moves'
import AdminHandoverPage from './owner/AdminHandover'
import AdminHandoversPage from './owner/AdminHandovers'
import Churches from './owner/Churches'
import HandoverPage from './owner/Handover'
import AdminLabelsPage from './owner/Labels'
import Reports from './owner/reports/Reports'
import Views from './owner/Views'

/** The screen each item opens in its panel: the same as at its own address. */
const SCREENS: Record<string, ComponentType> = {
  [LEADER_APPLICANTS]: Applicants,
  [LEADER_MEMBERS]: Members,
  [LEADER_FLAGGED]: Flagged,
  [LEADER_REVOKED]: Revoked,
  [LEADER_GROUP]: MyGroup,
  [LEADER_INVITATIONS]: GroupInvitations,
  [PERSON_MOVES]: Moves,
  [ADMIN_GROUPS]: Groups,
  [PERSON_GROUP_REQUESTS]: GroupRequests,
  [ADMIN_REPORTS]: Reports,
  [ADMIN_HANDOVER]: AdminHandoverPage,
  [OWNER_HANDOVER]: HandoverPage,
  [OWNER_VIEWS]: Views,
  [OWNER_LABELS]: AdminLabelsPage,
  [OWNER_CHURCHES]: Churches,
  [OWNER_ADMIN_HANDOVERS]: AdminHandoversPage,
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
        {group.links.map((item) => (
          <Panel key={item.to} item={item} />
        ))}
      </div>
    </div>
  )
}

function Panel({ item }: { item: NavLinkItem }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const Screen = SCREENS[item.to]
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
