import { request } from './http'
import type { components } from './schema.gen'
import type { Day } from '../shared/meeting'
import type { Pin } from '../shared/PinMap'
import type {
  AdminAccepted,
  AdminChanged,
  AdminInvitationAccept,
  AdminInvitationInfo,
  AdmitResult,
  ApplicantRow,
  ApplicationUpdate,
  AppliedStatus,
  ChurchClosed,
  ChurchInvitation,
  ChurchInvitationCreated,
  ContactView,
  FlaggedRow,
  GroupClosed,
  HomeOffer,
  HomeOfferIn,
  LeaderOffer,
  MyVolunteering,
  VolunteerBoard,
  AdminHandover,
  StepDown,
  Handover,
  HandoverAccepted,
  InvitationInfo,
  LeaderChanged,
  LoginRequest,
  MemberRow,
  Moved,
  MoveRequest,
  NotificationList,
  OwnerChurch,
  Paged,
  PersonDetail,
  PersonMe,
  PersonStatus,
  PersonUpdate,
  RevokedRow,
  SignupBody,
  SignupResponse,
  StatusResult,
  TokenResponse,
  VouchCreated,
  VouchLinkCurrent,
  VouchLinkInfo,
} from './types'

/** One login for every person: no account type is sent (the server's default is the person). */
export function personLoginRequest(body: LoginRequest) {
  return request<TokenResponse>('/auth/login', { method: 'POST', body, auth: false })
}

export function signupRequest(body: SignupBody) {
  return request<SignupResponse>('/auth/signup', {
    method: 'POST',
    body,
    auth: false,
  })
}

export function fetchChurches() {
  return request<components['schemas']['ChurchList']>('/churches', { auth: false })
}

export function fetchHomeGroups(churchId: string) {
  return request<components['schemas']['HomeGroupList']>(`/churches/${churchId}/home-groups`, {
    auth: false,
  })
}

/** The token travels in the body, never in the address. */
export function lookupInvitation(token: string) {
  return request<InvitationInfo>('/group-invitations/lookup', {
    method: 'POST',
    body: { token },
    auth: false,
  })
}

/** The token travels in the body, never in the address. */
export function lookupAdminInvitation(token: string) {
  return request<AdminInvitationInfo>('/admin-invitations/lookup', {
    method: 'POST',
    body: { token },
    auth: false,
  })
}

export function acceptAdminInvitation(body: AdminInvitationAccept) {
  return request<AdminAccepted>('/admin-invitations/accept', {
    method: 'POST',
    body,
    auth: false,
  })
}

export function updateApplication(body: ApplicationUpdate) {
  return request<PersonMe>('/me/application', { method: 'PUT', body })
}

/** Change one's own name or number; a field left out keeps its value. */
export function updateMe(body: PersonUpdate) {
  return request<PersonMe>('/me', { method: 'PUT', body })
}

export function closeAccount(password: string) {
  return request<void>('/me', { method: 'DELETE', body: { password } })
}

/** The applicant's one vouch link, made the first time it is asked for; it does not expire. */
export function fetchVouchLink() {
  return request<VouchLinkCurrent>('/me/vouch-link')
}

export function fetchVouchesReceived() {
  return request<components['schemas']['VouchReceivedList']>('/me/vouches')
}

export function fetchVouchesGiven() {
  return request<components['schemas']['VouchGivenList']>('/me/vouches-given')
}

/** The token travels in the body, never in the address. */
export function lookupVouchLink(token: string) {
  return request<VouchLinkInfo>('/vouch-links/lookup', { method: 'POST', body: { token } })
}

export function vouchThroughLink(token: string) {
  return request<VouchCreated>('/vouch-links/vouch', { method: 'POST', body: { token } })
}

export function withdrawVouch(id: string) {
  return request<void>(`/vouches/${id}`, { method: 'DELETE' })
}

export function fetchNotifications() {
  return request<NotificationList>('/me/notifications?limit=50')
}

export function markNotificationRead(id: string) {
  return request<void>(`/me/notifications/${id}/read`, { method: 'POST' })
}

export function markAllNotificationsRead() {
  return request<void>('/me/notifications/read-all', { method: 'POST' })
}

// ---- the screens of a leader ----

export const LEADER_PAGE_SIZE = 50

const paging = (page: number) => `limit=${LEADER_PAGE_SIZE}&offset=${(page - 1) * LEADER_PAGE_SIZE}`

const inGroup = (homeGroupId?: string) => (homeGroupId ? `&home_group_id=${homeGroupId}` : '')

export function fetchApplicants(page: number, homeGroupId?: string) {
  return request<Paged<ApplicantRow>>(`/verifier/applicants?${paging(page)}${inGroup(homeGroupId)}`)
}

export type PlacementRow = components['schemas']['PlacementRow']

export function fetchPlacements(page: number) {
  return request<Paged<PlacementRow>>(`/placements?${paging(page)}`)
}

export function takeIntoMyGroup(personId: string) {
  return request<components['schemas']['Placed']>(`/placements/${personId}/take`, {
    method: 'POST',
  })
}

export function fetchMembers(
  page: number,
  status?: Exclude<PersonStatus, 'pending' | 'revoked'>,
  homeGroupId?: string,
  churchId?: string,
  name?: string,
) {
  return request<Paged<MemberRow>>(
    `/verifier/members?${paging(page)}${status ? `&status=${status}` : ''}${homeGroupId ? `&home_group_id=${homeGroupId}` : ''}${churchId ? `&church_id=${churchId}` : ''}${name ? `&name=${encodeURIComponent(name)}` : ''}`,
  )
}

/** The only response with a mobile number besides the reveal: each call is logged. */
export function fetchPersonDetail(id: string) {
  return request<PersonDetail>(`/verifier/people/${id}`)
}

/** Admitting confirms every verification condition: `confirmed` is their wording, as ticked. */
/** `christian`: a searcher whose provider conditions are confirmed too (after the searcher ones in
 *  `confirmed`) is a searcher marked Christian, who vouches and leads (D-67). */
export function admitPerson(
  id: string,
  to: AppliedStatus,
  confirmed: string[] = [],
  christian = false,
) {
  return request<AdmitResult>(`/verifier/people/${id}/admit`, {
    method: 'POST',
    body: { to, confirmed_conditions: confirmed, christian },
  })
}

/** Confirm the provider conditions for a searcher in scope: they become a searcher marked Christian
 *  (D-67). `confirmed` is every provider condition, in order. */
export function confirmChristian(id: string, confirmed: string[]) {
  return request<AdmitResult>(`/verifier/people/${id}/christian`, {
    method: 'POST',
    body: { confirmed_conditions: confirmed },
  })
}

export function declinePerson(id: string) {
  return request<void>(`/verifier/people/${id}/decline`, { method: 'POST' })
}

export function fetchRevoked(page: number, homeGroupId?: string) {
  return request<Paged<RevokedRow>>(`/verifier/revoked?${paging(page)}${inGroup(homeGroupId)}`)
}

export function fetchFlagged(page: number, homeGroupId?: string) {
  return request<Paged<FlaggedRow>>(`/verifier/flagged?${paging(page)}${inGroup(homeGroupId)}`)
}

/** Revoke someone below you. A VERIFIER's group gets `successorId` as its leader in the same step
 *  (without one it closes, if they are alone in it). An ADMIN's church gets `successorId` as its
 *  ADMIN and the group they led `groupSuccessorId` as its leader. */
export function revokePerson(id: string, successorId?: string, groupSuccessorId?: string) {
  return request<StatusResult>(`/verifier/people/${id}/status`, {
    method: 'PUT',
    body: {
      to: 'revoked',
      ...(successorId ? { successor_id: successorId } : {}),
      ...(groupSuccessorId ? { group_successor_id: groupSuccessorId } : {}),
    },
  })
}

/** Bring a revoked person back into a home group of their church. */
export function reinstatePerson(id: string, to: 'searcher' | 'provider', homeGroupId: string) {
  return request<StatusResult>(`/verifier/people/${id}/status`, {
    method: 'PUT',
    body: { to, home_group_id: homeGroupId },
  })
}

/** Clear a re-check flag: the caller becomes the new link in the person's chain of trust. */
export function reconfirmPerson(id: string) {
  return request<StatusResult>(`/verifier/people/${id}/reconfirm`, { method: 'POST' })
}

/** Your host status, your open offer to lead and your home offers (decision D-57). */
export function fetchMyVolunteering() {
  return request<MyVolunteering>('/me/volunteering')
}

/** Offer to lead a home group, or change the open offer. */
export function offerToLead(
  availability: Meeting[],
  area: string,
  travelKm: number,
  pin: Pin | null,
) {
  return request<LeaderOffer>('/me/leader-offer', {
    method: 'PUT',
    body: { availability, area, travel_km: travelKm, pin },
  })
}

/** The community a pin falls in, named on our own server (D-59); null when in none it knows. */
export async function communityAt(pin: Pin): Promise<string | null> {
  const params = new URLSearchParams({ lat: String(pin.lat), lng: String(pin.lng) })
  const found = await request<components['schemas']['CommunityAt']>(`/communities/at?${params}`, {
    auth: false,
  })
  return found.community ?? null
}

/** The outlines of the named communities, to shade on a map. */
export function communityOutlines(names: string[]) {
  const params = new URLSearchParams(names.map((name) => ['name', name]))
  return request<components['schemas']['CommunityOutlines']>(`/communities/outlines?${params}`, {
    auth: false,
  })
}

export function withdrawLeaderOffer() {
  return request<void>('/me/leader-offer', { method: 'DELETE' })
}

export function offerHome(home: HomeOfferIn) {
  return request<HomeOffer>('/me/home-offers', { method: 'POST', body: home })
}

/** Withdraw a home offer; if a group meets there, stop hosting it. */
export function withdrawHome(id: string) {
  return request<void>(`/me/home-offers/${id}`, { method: 'DELETE' })
}

/** The open offers of the ADMIN's church. */
export function fetchVolunteerBoard() {
  return request<VolunteerBoard>('/volunteers')
}

/** Start a home group from a volunteer leader and a volunteer home. */
export function pairVolunteers(
  leaderOfferId: string,
  homeOfferId: string,
  day: Day,
  groupName: string,
) {
  return request<{ group: { id: string; name: string } }>('/volunteers/pair', {
    method: 'POST',
    body: {
      leader_offer_id: leaderOfferId,
      home_offer_id: homeOfferId,
      day,
      group_name: groupName,
    },
  })
}

export function fetchMoves(page: number) {
  return request<Paged<MoveRequest>>(`/move-requests?${paging(page)}`)
}

/** Asking is the member's own agreement; the leaders of both groups must agree too. */
export function askToMove(homeGroupId: string) {
  return request<MoveRequest>('/move-requests', {
    method: 'POST',
    body: { home_group_id: homeGroupId },
  })
}

export function agreeToMove(id: string) {
  return request<MoveRequest>(`/move-requests/${id}/agree`, { method: 'POST' })
}

export function cancelMove(id: string) {
  return request<MoveRequest>(`/move-requests/${id}/cancel`, { method: 'POST' })
}

// ---- the OWNER's churches ----

export function fetchOwnerChurches(page: number) {
  return request<Paged<OwnerChurch>>(`/owner/churches?${paging(page)}`)
}

/** The link token is in the answer once; only its hash is kept. */
export function inviteAdmin(churchName: string, email: string) {
  return request<ChurchInvitationCreated>('/owner/churches', {
    method: 'POST',
    body: { church_name: churchName, email },
  })
}

export function fetchChurchInvitations(page: number) {
  return request<Paged<ChurchInvitation>>(`/owner/churches/invitations?${paging(page)}`)
}

export function cancelChurchInvitation(id: string) {
  return request<void>(`/owner/churches/invitations/${id}`, { method: 'DELETE' })
}

/** Closes the church, its groups and its members' accounts together; kept for the history. */
export function closeChurch(id: string) {
  return request<ChurchClosed>(`/owner/churches/${id}/close`, { method: 'POST' })
}

// ---- the handover of the OWNER role ----

export function fetchHandover() {
  return request<components['schemas']['HandoverCurrent']>('/owner/handover')
}

export type HandoverBody = components['schemas']['HandoverPropose']

export function proposeHandover(body: HandoverBody) {
  return request<Handover>('/owner/handover', { method: 'POST', body })
}

export function acceptHandover(id: string) {
  return request<HandoverAccepted>(`/owner/handover/${id}/accept`, { method: 'POST' })
}

export function cancelHandover(id: string) {
  return request<void>(`/owner/handover/${id}/cancel`, { method: 'POST' })
}

/** How many things wait for the person in each leader's menu (Leader, Admin, Owner). */
export function fetchToDo() {
  return request<components['schemas']['ToDo']>('/me/to-do')
}

// ---- an ADMIN asks the OWNER to let them hand over ----

export function fetchMyAdminHandover() {
  return request<components['schemas']['AdminHandoverCurrent']>('/admin-handover/mine')
}

export type AdminHandoverBody = components['schemas']['AdminHandoverAsk']

export function askAdminHandover(body: AdminHandoverBody) {
  return request<AdminHandover>('/admin-handover', { method: 'POST', body })
}

export function withdrawAdminHandover(id: string) {
  return request<void>(`/admin-handover/${id}/withdraw`, { method: 'POST' })
}

export function fetchAdminHandovers() {
  return request<components['schemas']['AdminHandoverList']>('/admin-handover')
}

export function acceptAdminHandover(id: string) {
  return request<void>(`/admin-handover/${id}/accept`, { method: 'POST' })
}

export function declineAdminHandover(id: string) {
  return request<void>(`/admin-handover/${id}/decline`, { method: 'POST' })
}

/** The OWNER replaces the ADMIN of another church with one of its members, in one step. */
export function replaceAdmin(
  churchId: string,
  successorId: string,
  formerAdminStatus: 'provider' | 'searcher',
) {
  return request<AdminChanged>(`/churches/${churchId}/admin`, {
    method: 'PUT',
    body: { successor_id: successorId, former_admin_status: formerAdminStatus },
  })
}

/** Who looked at whose number on a leader's screen, newest first. Never the number itself. */
export function fetchContactViews(page: number, filter: { viewerId?: string; personId?: string }) {
  const extra =
    (filter.viewerId ? `&viewer_id=${filter.viewerId}` : '') +
    (filter.personId ? `&person_id=${filter.personId}` : '')
  return request<Paged<ContactView>>(`/owner/contact-views?${paging(page)}${extra}`)
}

export type FormerLeaderStatus = components['schemas']['LeaderChange']['former_leader_status']

/** Replace the leader of a group, or hand on one's own, with a member of it. */
export function replaceLeader(
  groupId: string,
  successorId: string,
  formerLeaderStatus: FormerLeaderStatus,
) {
  return request<LeaderChanged>(`/home-groups/${groupId}/leader`, {
    method: 'PUT',
    body: { successor_id: successorId, former_leader_status: formerLeaderStatus },
  })
}

/** The leader closes their own group, being its last member, by joining another one. */
export function closeGroup(
  groupId: string,
  moveToGroupId: string,
  formerLeaderStatus: FormerLeaderStatus,
) {
  return request<GroupClosed>(`/home-groups/${groupId}/close`, {
    method: 'POST',
    body: { move_to_group_id: moveToGroupId, former_leader_status: formerLeaderStatus },
  })
}

/** An ADMIN or the OWNER move an admitted member to another open group of the church. */
export function movePerson(id: string, homeGroupId: string) {
  return request<Moved>(`/verifier/people/${id}/move`, {
    method: 'POST',
    body: { home_group_id: homeGroupId },
  })
}

/** A searcher asks to become a provider; they stay a searcher while they collect vouches. */
export function applyForProvider() {
  return request<PersonMe>('/me/apply-provider', { method: 'POST' })
}

export type GroupInvitationCreated = components['schemas']['GroupInvitationCreated']
export type GroupInvitationRow = components['schemas']['GroupInvitationSummary']

/** The links of the leader's group that still work (never their tokens). */
export function fetchGroupInvitations() {
  return request<components['schemas']['GroupInvitationList']>('/verifier/group-invitations')
}

/** Makes a link; its token comes back once and is not kept anywhere. */
export function makeGroupInvitation() {
  return request<GroupInvitationCreated>('/verifier/group-invitations', { method: 'POST' })
}

export function endGroupInvitation(id: string) {
  return request<void>(`/verifier/group-invitations/${id}`, { method: 'DELETE' })
}

export type GroupLocation = components['schemas']['GroupLocation']
type Meeting = components['schemas']['Meeting']

/** Where a home group meets; only its members, its leader, the ADMIN and the OWNER may read it. */
export function fetchGroupLocation(groupId: string) {
  return request<GroupLocation>(`/home-groups/${groupId}/location`)
}

/** How many the group holds; only its leader may set it. */
export function saveGroupCapacity(groupId: string, capacity: number) {
  return request<GroupLocation>(`/home-groups/${groupId}/capacity`, {
    method: 'PUT',
    body: { capacity },
  })
}

export function saveGroupMeeting(groupId: string, meeting: Meeting) {
  return request<GroupLocation>(`/home-groups/${groupId}/meeting`, {
    method: 'PUT',
    body: meeting,
  })
}

export function saveGroupArea(groupId: string, area: string) {
  return request<GroupLocation>(`/home-groups/${groupId}/area`, {
    method: 'PUT',
    body: { area },
  })
}

/** Where the group meets on a map; null removes it. Only its leader (D-59). */
export function saveGroupPin(groupId: string, pin: Pin | null) {
  return request<GroupLocation>(`/home-groups/${groupId}/pin`, {
    method: 'PUT',
    body: { pin },
  })
}

export function saveGroupLocation(groupId: string, location: string | null) {
  return request<GroupLocation>(`/home-groups/${groupId}/location`, {
    method: 'PUT',
    body: { location },
  })
}

// ---- a group leader asks to step down; the ADMIN appoints who leads next ----

export function fetchMyStepDown() {
  return request<components['schemas']['StepDownCurrent']>('/step-down-requests/mine')
}

export function askToStepDown(reason: string) {
  return request<StepDown>('/step-down-requests', {
    method: 'POST',
    body: { reason: reason.trim() || null },
  })
}

export function withdrawStepDown(id: string) {
  return request<void>(`/step-down-requests/${id}/withdraw`, { method: 'POST' })
}

export function fetchStepDowns() {
  return request<components['schemas']['StepDownList']>('/step-down-requests')
}

export function appointSuccessor(id: string, successorId: string, former: 'provider' | 'searcher') {
  return request<void>(`/step-down-requests/${id}/appoint`, {
    method: 'POST',
    body: { successor_id: successorId, former_leader_status: former },
  })
}

export function declineStepDown(id: string) {
  return request<void>(`/step-down-requests/${id}/decline`, { method: 'POST' })
}
