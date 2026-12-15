import type { PersonMe, PersonStatus } from '../api/types'
import { t, type StringKey } from '../i18n'
import { leadsOwnGroup } from '../pages/person/leads'
import {
  ADMIN_GROUPS,
  ADMIN_STEP_DOWNS,
  ADMIN_VOLUNTEERS,
  ADMIN_HOME,
  LEADER_HOME,
  OWNER_HOME,
  ADMIN_REPORTS,
  LEADER_APPLICANTS,
  LEADER_PLACEMENTS,
  LEADER_FLAGGED,
  LEADER_INVITATIONS,
  LEADER_MEMBERS,
  LEADER_REVOKED,
  OWNER_CHURCHES,
  ADMIN_HANDOVER,
  OWNER_ADMIN_HANDOVERS,
  OWNER_HANDOVER,
  OWNER_LABELS,
  OWNER_FEEDBACK,
  OWNER_VIEWS,
  PERSON_MOVES,
  PERSON_PROFILE,
  PERSON_RATINGS,
  PERSON_RATINGS_GIVEN,
  PERSON_SEARCH,
} from '../portals/config'

// docs/design-system.md, section 2.2: the one place that decides what each status sees in the
// top bar. A higher status includes the lower ones.

export type NavLinkItem = {
  to: string
  label: string
  /** In the desktop and tablet toolbar the link shows this icon, with the label as its name. */
  icon?: 'search' | 'ratings' | 'services'
  /** The words shown when the pointer rests on the icon, if not the label. */
  hint?: string
}
export type NavGroup = {
  id: 'find' | 'services' | 'church' | 'admin' | 'owner'
  label: string
  /** Shown as plain links in the bar (the everyday ones) rather than behind a button. */
  inline: boolean
  links: NavLinkItem[]
  /** A tab rather than a menu: its page shows the links as buttons (Leader, Admin, Owner). */
  home?: string
  /** Shown but not usable: an applicant sees what they will have once admitted. */
  disabled?: boolean
}

const ORDER: PersonStatus[] = ['searcher', 'provider', 'verifier', 'admin', 'owner']

/** Is the person's status this one or higher? A revoked or pending person is below all of them. */
export function atLeast(person: Pick<PersonMe, 'status'>, status: PersonStatus): boolean {
  const have = ORDER.indexOf(person.status)
  return have >= 0 && have >= ORDER.indexOf(status)
}

function link(to: string, label: StringKey): NavLinkItem {
  return { to, label: t(label) }
}

/** The stars: a provider's own ratings, which matter most to them; a searcher's, the ones they gave. */
function findGroup(provider = false): NavGroup {
  return {
    id: 'find',
    label: t('member.nav.label'),
    inline: true,
    links: [
      { ...link(PERSON_SEARCH, 'nav.search'), icon: 'search', hint: t('nav.search.hint') },
      provider
        ? { ...link(PERSON_RATINGS, 'nav.ratings'), icon: 'ratings' }
        : { ...link(PERSON_RATINGS_GIVEN, 'nav.given'), icon: 'ratings' },
    ],
  }
}

/** The spade: straight to a provider's own page (details, skills and labels, availability). */
function servicesGroup(): NavGroup {
  return {
    id: 'services',
    label: t('provider.nav.label'),
    inline: true,
    links: [{ ...link(PERSON_PROFILE, 'nav.profile'), icon: 'services' }],
  }
}

export function navFor(person: PersonMe): NavGroup[] {
  const groups: NavGroup[] = []
  // An applicant sees the Use section as it will be, switched off until they are admitted.
  if (person.status === 'pending') {
    return [
      { ...findGroup(), disabled: true },
      { ...servicesGroup(), disabled: true },
    ]
  }
  if (atLeast(person, 'searcher')) groups.push(findGroup(atLeast(person, 'provider')))
  if (atLeast(person, 'provider')) groups.push(servicesGroup())
  // The Leader tab: what someone does as the leader of their own group. Only a person who leads a
  // group has it; an ADMIN or the OWNER who leads none finds the church-wide lists on the Admin tab.
  if (leadsOwnGroup(person)) {
    groups.push({
      id: 'church',
      label: t('leader.nav.label'),
      inline: false,
      links: [
        link(LEADER_APPLICANTS, 'leader.nav.applicants'),
        link(LEADER_PLACEMENTS, 'placements.nav'),
        link(LEADER_MEMBERS, 'leader.nav.members'),
        link(LEADER_INVITATIONS, 'invitations.nav'),
        link(PERSON_MOVES, 'leader.nav.moves'),
        link(LEADER_FLAGGED, 'leader.nav.flagged'),
        link(LEADER_REVOKED, 'leader.nav.revoked'),
      ],
      home: LEADER_HOME,
    })
  }
  if (atLeast(person, 'admin')) {
    groups.push({
      id: 'admin',
      label: t('nav.admin'),
      inline: false,
      home: ADMIN_HOME,
      links: [
        // Join requests first: the list that most often has someone waiting.
        link(LEADER_APPLICANTS, 'leader.nav.applicants'),
        link(ADMIN_GROUPS, 'admin.nav.groups'),
        link(ADMIN_VOLUNTEERS, 'volunteers.nav'),
        link(ADMIN_STEP_DOWNS, 'stepDowns.nav'),
        // The same lists as the Leader tab's, for every group of the church.
        link(LEADER_MEMBERS, 'leader.nav.members'),
        link(LEADER_FLAGGED, 'leader.nav.flagged'),
        link(LEADER_REVOKED, 'leader.nav.revoked'),
        link(ADMIN_REPORTS, 'nav.reports'),
        // An ADMIN asks the OWNER to let them hand over, and accepts or declines a handover of
        // the OWNER role offered to them; the OWNER has both in their own menu.
        ...(person.status === 'owner'
          ? []
          : [
              link(ADMIN_HANDOVER, 'adminHandover.nav'),
              link(OWNER_HANDOVER, 'handover.nav.admin'),
            ]),
      ],
    })
  }
  if (person.status === 'owner') {
    groups.push({
      id: 'owner',
      label: t('nav.owner'),
      inline: false,
      home: OWNER_HOME,
      links: [
        link(OWNER_VIEWS, 'owner.nav.views'),
        link(OWNER_LABELS, 'nav.adminLabels'),
        link(OWNER_FEEDBACK, 'ownerFeedback.nav'),
        link(OWNER_CHURCHES, 'owner.nav.churches'),
        link(OWNER_ADMIN_HANDOVERS, 'adminHandovers.nav'),
        link(OWNER_HANDOVER, 'handover.nav.owner'),
      ],
    })
  }
  return groups
}

export type NavSection = { id: 'use' | 'lead'; label: string; groups: NavGroup[] }

/** The toolbar's two sections: what a member uses (Find, My services) and what a leader leads
 *  (Leader, Administration, Owner). A section with no group is left out. */
export function sectionsOf(groups: NavGroup[]): NavSection[] {
  const use = groups.filter((group) => group.id === 'find' || group.id === 'services')
  const lead = groups.filter((group) => !use.includes(group))
  const sections: NavSection[] = []
  if (use.length > 0) sections.push({ id: 'use', label: t('nav.section.use'), groups: use })
  if (lead.length > 0) sections.push({ id: 'lead', label: t('nav.section.lead'), groups: lead })
  return sections
}
