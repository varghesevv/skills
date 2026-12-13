import { request } from './http'
import type { SetupRequest, SetupView, VerificationConditionList } from './types'

/** The setup page (story S100): what the initial config created, with the one-time code. */
export function lookupSetup(code: string) {
  return request<SetupView>('/setup/lookup', { method: 'POST', body: { code }, auth: false })
}

export function completeSetup(body: SetupRequest) {
  return request<void>('/setup/complete', { method: 'POST', body, auth: false })
}

/** The conditions a verifier ticks before Admit, in order. */
export function fetchVerificationConditions() {
  return request<VerificationConditionList>('/verifier/conditions')
}

/** The same conditions for anyone who has joined: the Trust model panel lists them. */
export function fetchTrustConditions() {
  return request<VerificationConditionList>('/trust-model/conditions')
}
