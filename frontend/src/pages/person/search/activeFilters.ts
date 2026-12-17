import type { IdName } from '../../../api/types'
import { t } from '../../../i18n'
import { formatDateTime, fromLocalInput } from '../../../shared/dates'
import { DEFAULT_RADIUS_KM, EMPTY_FILTERS, hasPin, type FilterValues } from './searchParams'

export type FilterChip = {
  key: string
  label: string
  /** The filters left after this one is removed. */
  without: (values: FilterValues) => FilterValues
}

function dateText(local: string): string {
  const iso = fromLocalInput(local)
  return iso ? formatDateTime(iso) : local
}

/** One chip per applied filter, so a single filter can be removed without opening the panel. */
export function activeChips(
  values: FilterValues,
  places: { churches: IdName[]; groups: IdName[]; currency: string },
): FilterChip[] {
  const chips: FilterChip[] = []
  const drop =
    (name: 'skills' | 'languages' | 'timings', value: string) =>
    (current: FilterValues): FilterValues => ({
      ...current,
      [name]: current[name].filter((item) => item !== value),
    })

  if (values.name.trim()) {
    chips.push({
      key: 'name',
      label: t('search.chip.name', { name: values.name.trim() }),
      without: (current) => ({ ...current, name: '' }),
    })
  }
  for (const skill of values.skills) {
    chips.push({ key: `skill:${skill}`, label: skill, without: drop('skills', skill) })
  }
  if (values.skillLevel) {
    chips.push({
      key: 'level',
      label: t('search.chip.level', { level: values.skillLevel }),
      without: (current) => ({ ...current, skillLevel: '' }),
    })
  }
  for (const [name, list] of [
    ['languages', values.languages],
    ['timings', values.timings],
  ] as const) {
    for (const item of list)
      chips.push({ key: `${name}:${item}`, label: item, without: drop(name, item) })
  }
  if (values.maxRate) {
    chips.push({
      key: 'rate',
      label: t('search.chip.maxRate', {
        rate: values.maxRate,
        // Every price is in the one currency of Skills, unless an old link names another.
        currency: values.currency.trim().toUpperCase() || places.currency,
      }),
      without: (current) => ({ ...current, maxRate: '', currency: '' }),
    })
  } else if (values.currency.trim()) {
    chips.push({
      key: 'currency',
      label: t('search.chip.currency', { currency: values.currency.trim().toUpperCase() }),
      without: (current) => ({ ...current, currency: '' }),
    })
  }
  if (values.negotiable) {
    chips.push({
      key: 'negotiable',
      label: t('search.negotiable'),
      without: (current) => ({ ...current, negotiable: false }),
    })
  }
  if (hasPin(values)) {
    chips.push({
      key: 'near',
      label: t('search.chip.near', { km: values.radiusKm }),
      without: (current) => ({
        ...current,
        nearLat: '',
        nearLng: '',
        radiusKm: DEFAULT_RADIUS_KM,
        sort: current.sort === 'distance' ? 'newest' : current.sort,
      }),
    })
  }
  if (values.availableFrom && values.availableTo) {
    chips.push({
      key: 'available',
      label: t('search.chip.available', {
        from: dateText(values.availableFrom),
        to: dateText(values.availableTo),
      }),
      without: (current) => ({ ...current, availableFrom: '', availableTo: '' }),
    })
  }
  if (values.minRating) {
    chips.push({
      key: 'rating',
      label: t('search.ratingAtLeast', {
        // "3 stars or more"; an older link may hold another number, shown as it is.
        rating: ['1', '2', '3', '4'].includes(values.minRating)
          ? t(`search.stars.${values.minRating as '1' | '2' | '3' | '4'}`)
          : values.minRating,
      }),
      without: (current) => ({ ...current, minRating: '' }),
    })
  }
  if (values.churchId) {
    const church = places.churches.find((item) => item.id === values.churchId)
    chips.push({
      key: 'church',
      label: t('search.chip.church', { name: church?.name ?? t('search.chip.placeUnknown') }),
      // The home group belongs to the church, so it goes with it.
      without: (current) => ({ ...current, churchId: '', homeGroupId: '' }),
    })
  }
  if (values.homeGroupId) {
    const group = places.groups.find((item) => item.id === values.homeGroupId)
    chips.push({
      key: 'group',
      label: t('search.chip.group', { name: group?.name ?? t('search.chip.placeUnknown') }),
      without: (current) => ({ ...current, homeGroupId: '' }),
    })
  }
  return chips
}

/** Everything cleared except how the results are sorted. */
export function clearedFilters(values: FilterValues): FilterValues {
  return { ...EMPTY_FILTERS, sort: values.sort }
}
