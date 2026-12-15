import { request } from './http'
import type { components } from './schema.gen'

export type FeedbackKind = components['schemas']['FeedbackIn']['kind']
export type FeedbackStatus = components['schemas']['FeedbackOut']['status']
export type Feedback = components['schemas']['FeedbackOut']
export type FeedbackRead = components['schemas']['FeedbackRead']
export type FeedbackList = components['schemas']['FeedbackList']

export const FEEDBACK_KINDS: FeedbackKind[] = ['bug', 'missing', 'idea']
export const FEEDBACK_STATUSES: FeedbackStatus[] = ['new', 'planned', 'done', 'wont']
export const FEEDBACK_PAGE_SIZE = 50

/** Tell the OWNER about a bug, a missing feature or an idea (D-65). */
export const sendFeedback = (body: { kind: FeedbackKind; text: string; page: string | null }) =>
  request<Feedback>('/me/feedback', { method: 'POST', body })

export const listMyFeedback = () => request<Feedback[]>('/me/feedback')

export const listFeedback = (page: number, status: FeedbackStatus | '') => {
  const query = new URLSearchParams({
    limit: String(FEEDBACK_PAGE_SIZE),
    offset: String((page - 1) * FEEDBACK_PAGE_SIZE),
  })
  if (status) query.set('status', status)
  return request<FeedbackList>(`/owner/feedback?${query}`)
}

export const markFeedback = (id: string, status: FeedbackStatus) =>
  request<Feedback>(`/owner/feedback/${id}`, { method: 'PATCH', body: { status } })
