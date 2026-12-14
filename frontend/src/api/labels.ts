import type { components } from './schema.gen'
import { request } from './http'
import type { LabelCreate, LabelOut, LabelUpdate } from './types'

/** The OWNER also sees the inactive labels. */
export const listAllLabels = () => request<LabelOut[]>('/labels?include_inactive=true')

export const createLabel = (body: LabelCreate) =>
  request<LabelOut>('/labels', { method: 'POST', body })

export const updateLabel = (id: string, body: LabelUpdate) =>
  request<LabelOut>(`/labels/${id}`, { method: 'PATCH', body })

export type WaitingSuggestion = components['schemas']['SkillSuggestionWaiting']

/** Skills providers suggested, waiting for the OWNER (D-63). */
export const listSuggestions = () => request<WaitingSuggestion[]>('/labels/suggestions')

/** Adds the skill, under a corrected name if given, ticked for the person who suggested it. */
export const approveSuggestion = (id: string, labelName: string) =>
  request<LabelOut>(`/labels/suggestions/${id}/approve`, {
    method: 'POST',
    body: { label_name: labelName },
  })

export const declineSuggestion = (id: string) =>
  request<void>(`/labels/suggestions/${id}/decline`, { method: 'POST' })
