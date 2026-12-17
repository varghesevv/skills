import { t } from '../../../i18n'
import { fromLocalInput, toLocalInput } from '../../../shared/dates'
import type { FieldErrors } from '../../../shared/validation'

export type SortKey = 'newest' | 'rating' | 'rate' | 'distance'

/** The distances a searcher can choose around their pin (story S115). */
export const RADIUS_CHOICES_KM = ['5', '10', '25', '50', '100'] as const

/** The distance looked within when a pin is first dropped. */
export const DEFAULT_RADIUS_KM = '10'

export type FilterValues = {
  skills: string[]
  skillMatch: 'any' | 'all'
  skillLevel: string
  languages: string[]
  timings: string[]
  maxRate: string
  currency: string
  negotiable: boolean
  availableFrom: string // value of a datetime-local input
  availableTo: string
  minRating: string
  churchId: string
  homeGroupId: string
  name: string
  /** The searcher's pin, as text so it goes to and from the address unchanged; '' when none. */
  nearLat: string
  nearLng: string
  radiusKm: string
  sort: SortKey
}

export const EMPTY_FILTERS: FilterValues = {
  skills: [],
  skillMatch: 'any',
  skillLevel: '',
  languages: [],
  timings: [],
  maxRate: '',
  currency: '',
  negotiable: false,
  availableFrom: '',
  availableTo: '',
  minRating: '',
  churchId: '',
  homeGroupId: '',
  name: '',
  nearLat: '',
  nearLng: '',
  radiusKm: DEFAULT_RADIUS_KM,
  sort: 'newest',
}

export function hasPin(values: Pick<FilterValues, 'nearLat' | 'nearLng'>): boolean {
  return values.nearLat !== '' && values.nearLng !== ''
}

const SORTS: readonly SortKey[] = ['newest', 'rating', 'rate', 'distance']

function coordinate(value: string | null, limit: number): string {
  const number = Number(value)
  return value && Number.isFinite(number) && Math.abs(number) <= limit ? value : ''
}

/** Read the filters back from the address bar, so a search can be shared and survives reloads. */
export function valuesFromParams(params: URLSearchParams): FilterValues {
  const sort = params.get('sort')
  const from = params.get('available_from')
  const to = params.get('available_to')
  return {
    skills: params.getAll('skill'),
    skillMatch: params.get('skill_match') === 'all' ? 'all' : 'any',
    skillLevel: params.get('skill_level') ?? '',
    languages: params.getAll('language'),
    timings: params.getAll('timing'),
    maxRate: params.get('max_rate') ?? '',
    currency: params.get('currency') ?? '',
    negotiable: params.get('negotiable') === 'true',
    availableFrom: from ? toLocalInput(from) : '',
    availableTo: to ? toLocalInput(to) : '',
    minRating: params.get('min_rating') ?? '',
    churchId: params.get('church_id') ?? '',
    homeGroupId: params.get('home_group_id') ?? '',
    name: params.get('name') ?? '',
    ...pinFromParams(params),
    sort: SORTS.find((key) => key === sort) ?? 'newest',
  }
}

function pinFromParams(params: URLSearchParams) {
  const nearLat = coordinate(params.get('near_lat'), 90)
  const nearLng = coordinate(params.get('near_lng'), 180)
  if (!nearLat || !nearLng) return { nearLat: '', nearLng: '', radiusKm: DEFAULT_RADIUS_KM }
  const radius = params.get('radius_km') ?? ''
  const radiusKm = RADIUS_CHOICES_KM.find((km) => km === radius) ?? DEFAULT_RADIUS_KM
  return { nearLat, nearLng, radiusKm }
}

/** Only non-default filters are written, which keeps addresses short. */
export function paramsFromValues(values: FilterValues): URLSearchParams {
  const params = new URLSearchParams()
  for (const skill of values.skills) params.append('skill', skill)
  if (values.skills.length > 1 && values.skillMatch === 'all') params.set('skill_match', 'all')
  if (values.skillLevel) params.set('skill_level', values.skillLevel)
  for (const language of values.languages) params.append('language', language)
  for (const timing of values.timings) params.append('timing', timing)
  if (values.maxRate.trim()) params.set('max_rate', values.maxRate.trim())
  if (values.currency.trim()) params.set('currency', values.currency.trim().toUpperCase())
  if (values.negotiable) params.set('negotiable', 'true')
  const from = fromLocalInput(values.availableFrom)
  const to = fromLocalInput(values.availableTo)
  if (from) params.set('available_from', from)
  if (to) params.set('available_to', to)
  if (values.minRating) params.set('min_rating', values.minRating)
  if (values.churchId) params.set('church_id', values.churchId)
  if (values.homeGroupId) params.set('home_group_id', values.homeGroupId)
  if (values.name.trim()) params.set('name', values.name.trim())
  const pin = hasPin(values)
  if (pin) {
    params.set('near_lat', values.nearLat)
    params.set('near_lng', values.nearLng)
    params.set('radius_km', values.radiusKm)
  }
  // Nearest first means nothing without a pin.
  if (values.sort !== 'newest' && (values.sort !== 'distance' || pin)) {
    params.set('sort', values.sort)
  }
  return params
}

/** The same rules the API enforces, so the person hears about them before searching. */
export function validateFilters(values: FilterValues): FieldErrors {
  const errors: FieldErrors = {}
  const hasRate = values.maxRate.trim() !== ''
  if (hasRate && !/^\d{1,8}(\.\d{1,2})?$/.test(values.maxRate.trim())) {
    errors.maxRate = t('validation.rate')
  }
  const from = fromLocalInput(values.availableFrom)
  const to = fromLocalInput(values.availableTo)
  if ((values.availableFrom === '') !== (values.availableTo === '')) {
    const missing = values.availableFrom === '' ? 'availableFrom' : 'availableTo'
    errors[missing] = t('search.needBothDates')
  } else if (from && to && new Date(from) >= new Date(to)) {
    errors.availableTo = t('validation.periodOrder')
  }
  return errors
}

/** The query string sent to the API for one page of results. */
export function apiQuery(params: URLSearchParams, page: number, pageSize: number): string {
  const query = new URLSearchParams(params)
  query.set('page', String(page))
  query.set('page_size', String(pageSize))
  return query.toString()
}

export function pageFromParams(params: URLSearchParams): number {
  const page = Number.parseInt(params.get('page') ?? '1', 10)
  return Number.isNaN(page) || page < 1 ? 1 : page
}

export function activeFilterCount(values: FilterValues): number {
  const singles = [
    values.skillLevel,
    values.maxRate,
    values.negotiable,
    values.availableFrom,
    values.minRating,
    values.churchId,
    values.homeGroupId,
    values.name.trim(),
    hasPin(values),
    values.maxRate ? '' : values.currency.trim(),
  ].filter(Boolean).length
  // The skills are chosen in the main panel, not under Filters, so they are not counted here.
  return values.languages.length + values.timings.length + singles
}
