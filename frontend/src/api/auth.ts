import { request } from './http'
import type {
  ForgotPasswordAccepted,
  ForgotPasswordRequest,
  PersonMe,
  ResetPasswordRequest,
} from './types'

export function logoutRequest(refreshToken: string) {
  return request<void>('/auth/logout', {
    method: 'POST',
    body: { refresh_token: refreshToken },
    auth: false,
  })
}

export function forgotPasswordRequest(body: ForgotPasswordRequest) {
  return request<ForgotPasswordAccepted>('/auth/forgot-password', {
    method: 'POST',
    body,
    auth: false,
  })
}

export function resetPasswordRequest(body: ResetPasswordRequest) {
  return request<void>('/auth/reset-password', { method: 'POST', body, auth: false })
}

export function fetchMe() {
  return request<PersonMe>('/me')
}
