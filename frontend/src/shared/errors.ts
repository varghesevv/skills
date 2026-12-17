import { ApiError } from '../api/http'
import { t, type StringKey } from '../i18n'
import type { FieldErrors } from './validation'

/**
 * The words for each code the server answers with: the one place to change an error message.
 * Every code of docs/specification/04-api.md has an entry (errors.test.ts reads that list), so a
 * new code cannot ship without words. A screen whose context needs other words for a code passes
 * an override to errorMessage instead of keeping a function of its own.
 *
 * The codes of the church trust model have only screen words: each screen that can meet one
 * passes its words, and anywhere else the code shows the generic message (`error.generic`).
 */
const MESSAGES = {
  // Sign in, accounts and passwords.
  invalid_credentials: 'error.invalidCredentials',
  too_many_attempts: 'error.tooManyAttempts',
  rate_limited: 'error.rateLimited',
  account_exists: 'error.accountExists',
  email_taken: 'error.emailTaken',
  invalid_password: 'error.invalidPassword', // secret-scan:allow (a message key)
  invalid_reset_token: 'error.invalidResetToken', // secret-scan:allow (a message key)
  invalid_setup_code: 'error.invalidSetupCode',
  account_revoked: 'error.accountRevoked',
  not_admitted: 'error.generic',

  // The older organisation model; the server may still answer with these.
  organisation_pending: 'error.organisationPending',
  organisation_rejected: 'error.organisationRejected',
  organisation_not_approved: 'error.orgNotApproved',
  vouch_not_pending: 'error.vouchDecided',

  // Joining, vouching and admitting.
  invalid_choice: 'error.invalidChoice',
  not_pending: 'error.notPending',
  not_applying: 'error.generic',
  not_searcher: 'error.generic',
  already_confirmed: 'error.generic',
  already_vouched: 'error.alreadyVouched',
  cannot_vouch_self: 'error.generic',
  not_enough_vouches: 'error.generic',
  conditions_not_confirmed: 'error.conditionsNotConfirmed',

  // Statuses a leader sets.
  status_not_allowed: 'error.generic',
  already_revoked: 'error.generic',
  not_revoked: 'error.generic',
  not_flagged: 'error.generic',
  successor_required: 'error.generic',
  successor_not_member: 'error.generic',
  state_changed: 'error.generic',
  leads_a_group: 'error.generic',
  leads_a_church: 'error.generic',

  // Churches, home groups, requests, moves and handovers.
  church_closed: 'error.generic',
  church_name_taken: 'error.generic',
  invitation_exists: 'error.generic',
  owner_church: 'error.generic',
  group_name_taken: 'error.generic',
  group_full: 'error.groupFull',
  not_waiting: 'error.notWaiting',
  not_placed: 'error.notPlaced',
  group_not_empty: 'error.generic',
  no_home_group: 'error.generic',
  request_open: 'error.generic',
  not_open: 'error.generic',
  requester_unavailable: 'error.generic',
  leader_unavailable: 'error.generic',
  // Volunteers (decision D-57).
  offer_closed: 'error.generic',
  host_not_admitted: 'error.generic',
  not_free: 'error.generic',
  home_in_use: 'error.generic',
  outside_home_window: 'meeting.error.outsideHome',
  already_agreed: 'error.generic',
  request_stale: 'error.generic',
  move_not_agreed: 'error.generic',
  handover_open: 'error.generic',
  admin_handover_open: 'error.generic',
  step_down_open: 'stepDown.error.open',

  // Providers, labels, ratings and reveals.
  reveal_limit_reached: 'error.revealLimit',
  unavailability_overlaps: 'error.overlap',
  already_suggested: 'error.alreadySuggested',
  one_skill: 'error.oneSkill',
  pin_required: 'error.pinRequired',
  availability_range: 'error.availabilityRange',
  unknown_label: 'error.labelProblem',
  invalid_level: 'error.labelProblem',
  duplicate_label: 'error.labelProblem',
  level_not_selectable: 'error.labelProblem',
  label_exists: 'error.labelExists',
  already_rated: 'error.alreadyRated',

  // Reports.
  invalid_schedule: 'error.invalidSchedule',
  report_error: 'error.reportWindow',
  report_window: 'error.reportWindow',

  // Any screen.
  validation_error: 'error.fixFields',
  not_found: 'error.notFound',
  // Answered as not_found by the server, so existence is not revealed.
  not_in_scope: 'error.generic',
  forbidden: 'error.forbidden',
  // Set by the client itself when the request never got an answer.
  network_error: 'error.network',
  service_unavailable: 'error.unavailable',
} as const satisfies Record<string, StringKey>

/** A code the server answers with that the table has words for. */
export type ErrorCode = keyof typeof MESSAGES

/** Words a screen uses instead of the table's, for the codes it names. */
export type ErrorWords = Partial<Record<ErrorCode, StringKey>>

/** Whether the table has words for a code; tests use it to check the API's list. */
export function hasWords(code: string): boolean {
  return Object.hasOwn(MESSAGES, code)
}

/**
 * A message safe to show a person. Never includes anything they typed. A screen passes `words`
 * where its context needs other words for a code, and `params` for any placeholder those words
 * have beyond {minutes}. A code the table does not know gets the generic message.
 */
export function errorMessage(
  error: unknown,
  words: ErrorWords = {},
  params: Record<string, string | number> = {},
): string {
  if (!(error instanceof ApiError) || !hasWords(error.code)) return t('error.generic')
  const code = error.code as ErrorCode
  const key = words[code] ?? MESSAGES[code]
  // Rate limits say when to try again; the other words have no {minutes} and ignore it.
  const minutes = Math.max(1, Math.ceil((error.retryAfter ?? 60) / 60))
  return t(key, { minutes, ...params })
}

/** Field-level messages from a 422 response, keyed by API field name. */
export function serverFieldErrors(error: unknown): FieldErrors {
  if (!(error instanceof ApiError) || error.code !== 'validation_error') return {}
  const fields = error.details.fields
  if (!Array.isArray(fields)) return {}
  const result: FieldErrors = {}
  for (const item of fields as { field?: unknown; message?: unknown }[]) {
    if (
      typeof item.field === 'string' &&
      typeof item.message === 'string' &&
      !(item.field in result)
    ) {
      result[item.field] = item.message
    }
  }
  return result
}
