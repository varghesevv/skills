// The signed-in provider's own pages (profile, skills, time away, ratings); searching for
// providers is in providers.ts. The API paths keep their older name (/freelancers/...).
import { request } from './http'
import type { components } from './schema.gen'
import type {
  ProviderLabel,
  ProviderProfile,
  LabelOut,
  LabelSelection,
  Page,
  ProfileUpdate,
  PublicRating,
  Unavailability,
} from './types'

export const RATINGS_PAGE_SIZE = 10

export const getProfile = () => request<ProviderProfile>('/freelancers/me')

export const updateProfile = (body: ProfileUpdate) =>
  request<ProviderProfile>('/freelancers/me', { method: 'PUT', body })

/** Where an address most likely is on a map, or null when it cannot be found (D-61). */
export const findPlace = (q: string) =>
  request<components['schemas']['Pin'] | null>(`/places/find?q=${encodeURIComponent(q)}`)

export const listLabels = () => request<LabelOut[]>('/labels')

export type SkillSuggestion = components['schemas']['SkillSuggestionOut']

/** The skills I suggested that still wait for the OWNER (D-63). */
export const listMySuggestions = () =>
  request<SkillSuggestion[]>('/freelancers/me/skill-suggestions')

export const suggestSkill = (name: string) =>
  request<SkillSuggestion>('/freelancers/me/skill-suggestions', {
    method: 'POST',
    body: { name },
  })

export const withdrawSuggestion = (id: string) =>
  request<void>(`/freelancers/me/skill-suggestions/${id}`, { method: 'DELETE' })

export const replaceLabels = (labels: LabelSelection[]) =>
  request<ProviderLabel[]>('/freelancers/me/labels', { method: 'PUT', body: { labels } })

export type Period = components['schemas']['UnavailabilityIn']

export const listUnavailability = () => request<Unavailability[]>('/freelancers/me/unavailability')

export const addUnavailability = (body: Period) =>
  request<Unavailability>('/freelancers/me/unavailability', { method: 'POST', body })

export const updateUnavailability = (id: string, body: Period) =>
  request<Unavailability>(`/freelancers/me/unavailability/${id}`, { method: 'PUT', body })

export const deleteUnavailability = (id: string) =>
  request<void>(`/freelancers/me/unavailability/${id}`, { method: 'DELETE' })

export const listRatings = (providerId: string, page: number) =>
  request<Page<PublicRating>>(
    `/freelancers/${providerId}/ratings?page=${page}&page_size=${RATINGS_PAGE_SIZE}`,
  )
