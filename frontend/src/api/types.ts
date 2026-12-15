// Names for the shapes of the API's requests and responses. The shapes themselves come from
// schema.gen.ts, generated from docs/openapi.json (`npm run api:types`, ADR-0005), so a field the
// server renames, removes or retypes fails the type check where a screen uses it. Only the web app's
// own types (unions the server sends as plain strings, generic pages, and shapes the contract
// does not describe) are written here by hand.

import type { components, operations } from './schema.gen'

type Schemas = components['schemas']

/**
 * A schema type with some of its fields narrowed to the web app's own unions. The server
 * declares these fields as plain strings; the screens rely on the values it actually sends.
 * Each narrowed field must exist in the schema with a wider type, so a field the server renames
 * or removes still fails the type check.
 */
type Narrow<T, N extends { [K in keyof N]: K extends keyof T ? T[K] : never }> = Omit<T, keyof N> &
  N

// ---- statuses: the contract sends a person's status as a plain string ----

export type PersonStatus =
  'revoked' | 'pending' | 'searcher' | 'provider' | 'verifier' | 'admin' | 'owner'
// The statuses one may ask for, and the label types, are unions in the request bodies.
export type AppliedStatus = Schemas['SignupRequest']['requested_status']
export type LabelType = Schemas['LabelCreate']['label_type']

// ---- signing in and GET /me ----

export type TokenResponse = Schemas['TokenResponse']
export type IdName = Schemas['IdName']

/** GET /me for a person of the church trust model (docs/specification/04-api.md). */
export type PersonMe = Narrow<
  Schemas['PersonMeResponse'],
  { status: PersonStatus; requested_status: AppliedStatus | null }
>

// ---- vouching and notifications (docs/specification/04-api.md) ----

export type VouchLinkCurrent = Schemas['VouchLinkCurrent']
export type VouchLinkInfo = Schemas['VouchLinkInfo']
export type VouchReceived = Schemas['VouchReceived']
export type VouchGiven = Schemas['VouchGiven']
export type NotificationItem = Schemas['NotificationItem']
export type NotificationList = Schemas['NotificationList']

export type ChurchSummary = Schemas['ChurchSummary']
export type HomeGroupSummary = Schemas['HomeGroupSummary']
export type InvitationInfo = Schemas['GroupInvitationInfo']

export type SignupBody = Schemas['SignupRequest']

// ---- the provider pages (docs/specification/04-api.md) ----

/** The page envelope of the paged lists (the contract names one per item type, Page_X_). */
export type Page<T> = { items: T[]; total: number; page: number; page_size: number }

export type LabelOut = Narrow<Schemas['LabelOut'], { label_type: LabelType }>

export type ProviderLabel = Narrow<
  Schemas['FreelancerLabelOut'],
  { label: LabelOut; level?: LabelOut | null }
>

export type ProviderProfile = Narrow<Schemas['FreelancerMe'], { labels: ProviderLabel[] }>

export type ProfileUpdate = Schemas['FreelancerUpdate']

export type LabelSelection = Schemas['LabelSelection']

export type Unavailability = Schemas['UnavailabilityOut']

export type PublicRating = Schemas['PublicRating']

// ---- the search pages ----

export type SearchResult = Schemas['SearchResult']

export type GivenRating = Schemas['GivenRating']

export type ProviderPublic = Narrow<Schemas['FreelancerPublic'], { labels: ProviderLabel[] }>

export type RevealRequest = Schemas['RevealRequest']

export type RevealedMobile = Schemas['RevealedMobile']

// ---- organisation portal ----

export type ReportInfo = Schemas['ReportInfo']

// GET /reports/{name} is not described by the contract (its body depends on the report), so
// the shape of a report's data is the web app's own.
export type ReportCell = string | number | boolean | null

export type ReportData = {
  name: string
  title: string
  window: { from: string; to: string }
  row_count: number
  sections: { title: string; columns: string[]; rows: ReportCell[][] }[]
}

// ---- admin portal ----

export type ReportRun = Narrow<
  Schemas['ReportRunOut'],
  { status: 'running' | 'succeeded' | 'failed' }
>

export type ReportSchedule = Schemas['ScheduleOut']

// ---- the screens of a leader (docs/specification/04-api.md, "Verifier") ----

export type Voucher = Schemas['Voucher']
export type ApplicantRow = Narrow<
  Schemas['ApplicantRow'],
  {
    /** pending, or searcher for a member who asks to become a provider */
    status: PersonStatus
    requested_status: AppliedStatus | null
  }
>
export type MemberRow = Narrow<Schemas['MemberRow'], { status: PersonStatus }>
export type RevokedRow = Schemas['RevokedRow']
export type FlaggedRow = Narrow<Schemas['FlaggedRow'], { status: PersonStatus }>
export type StatusResult = Narrow<Schemas['StatusResult'], { status: PersonStatus }>
export type MyVolunteering = Schemas['MyVolunteering']
export type LeaderOffer = Schemas['LeaderOfferOut']
export type HomeOffer = Schemas['HomeOfferOut']
export type VolunteerBoard = Schemas['VolunteerBoard']
export type HomeOfferIn = Schemas['HomeOfferIn']
export type MoveRequest = Schemas['MoveRequestOut']
export type OwnerChurch = Schemas['ChurchSummaryOwner']
export type ChurchInvitation = Schemas['ChurchInvitationSummary']
export type ChurchInvitationCreated = Schemas['ChurchInvitationCreated']
export type AdminInvitationInfo = Schemas['AdminInvitationInfo']
export type SetupView = Schemas['SetupView']
export type SetupPerson = Schemas['SetupPerson']
export type SetupRequest = Schemas['SetupRequest']
export type VerificationConditionList = Schemas['VerificationConditionList']
export type Handover = Schemas['HandoverOut']
export type HandoverAccepted = Schemas['HandoverAccepted']
export type AdminHandover = Schemas['AdminHandoverOut']
export type StepDown = Schemas['StepDownOut']
export type ContactView = Schemas['ContactViewOut']
/** The envelope of the leader's lists (the contract names one per item type, e.g. MemberList). */
export type Paged<T> = { items: T[]; total: number }
export type HistoryEntry = Schemas['HistoryEntry']
export type ChainLink = Narrow<Schemas['ChainLink'], { status: PersonStatus }>
export type PersonDetail = Narrow<
  Schemas['PersonDetail'],
  {
    status: PersonStatus
    requested_status: AppliedStatus | null
    chain_of_trust: ChainLink[]
  }
>
export type AdmitResult = Narrow<
  Schemas['AdmitResult'],
  { status: PersonStatus; requested_status: AppliedStatus | null }
>

// ---- the remaining bodies of the calls in api/*.ts ----

export type SignupResponse = Schemas['SignupResponse']
export type AdminInvitationAccept = Schemas['AdminInvitationAccept']
export type AdminAccepted = Schemas['AdminAccepted']
export type ApplicationUpdate = Schemas['ApplicationUpdate']
export type PersonUpdate = Schemas['PersonUpdate']
export type VouchCreated = Schemas['VouchCreated']
export type ChurchClosed = Schemas['ChurchClosed']
export type AdminChanged = Schemas['AdminChanged']
export type LeaderChanged = Schemas['LeaderChanged']
export type GroupClosed = Narrow<Schemas['GroupClosed'], { status: PersonStatus }>
export type Moved = Schemas['Moved']
export type ScheduleUpdate = Schemas['ScheduleUpdate']
export type LabelCreate = Schemas['LabelCreate']
export type LabelUpdate = Schemas['LabelUpdate']
export type ForgotPasswordRequest = Schemas['ForgotPasswordRequest']
/** The 202 body of POST /auth/forgot-password: an inline schema, so it has no name of its own. */
export type ForgotPasswordAccepted =
  operations['forgot_password_api_v1_auth_forgot_password_post']['responses'][202]['content']['application/json']
export type ResetPasswordRequest = Schemas['ResetPasswordRequest']
export type LoginRequest = Schemas['LoginRequest']
