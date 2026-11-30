import type { ErrorWords } from '../../../shared/errors'

/** The words the leader's status screens use for the codes of a status change. */
export const LEADER_WORDS: ErrorWords = {
  not_enough_vouches: 'leader.error.notEnough',
  not_pending: 'leader.error.notPending',
  status_not_allowed: 'leader.error.notAllowed',
  already_revoked: 'leader.error.alreadyRevoked',
  not_revoked: 'leader.error.notRevoked',
  not_flagged: 'leader.error.notFlagged',
  successor_required: 'leader.error.successor',
  state_changed: 'leader.error.changed',
}
