import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

import { fetchHomeGroups } from '../../../api/person'
import type { IdName, LabelOut } from '../../../api/types'
import { t } from '../../../i18n'
import { PinMap } from '../../../shared/PinMap'
import { SelectField, TextField } from '../../../shared/ui'
import type { FieldErrors } from '../../../shared/validation'
import { sortLevels } from '../provider/LabelsPage'
import {
  hasPin,
  paramsFromValues,
  RADIUS_CHOICES_KM,
  validateFilters,
  type FilterValues,
} from './searchParams'

/** The distance round the pin: a slider that stops only at the distances that can be chosen. */
function RadiusSlider({ value, onChange }: { value: string; onChange: (km: string) => void }) {
  const id = useId()
  const index = Math.max(0, RADIUS_CHOICES_KM.indexOf(value as (typeof RADIUS_CHOICES_KM)[number]))
  const shown = t('search.radiusChoice', { km: RADIUS_CHOICES_KM[index] })
  return (
    <div className="field radius-slider">
      <div className="radius-slider-head">
        <label htmlFor={id}>{t('search.radius')}</label>
        <output htmlFor={id}>{shown}</output>
      </div>
      <input
        id={id}
        type="range"
        name="radius_km"
        min={0}
        max={RADIUS_CHOICES_KM.length - 1}
        step={1}
        value={index}
        aria-valuetext={shown}
        onChange={(event) => onChange(RADIUS_CHOICES_KM[Number(event.target.value)])}
      />
      <div className="radius-slider-stops" aria-hidden="true">
        {RADIUS_CHOICES_KM.map((km) => (
          <span key={km}>{km}</span>
        ))}
      </div>
    </div>
  )
}

/** A change of a typed value waits this long for the next key before the search is made. */
export const LIVE_DELAY_MS = 400

function CheckGroup({
  legend,
  options,
  selected,
  onChange,
  startOpen = false,
}: {
  legend: string
  options: string[]
  selected: string[]
  onChange: (next: string[]) => void
  startOpen?: boolean
}) {
  // A group starts open when it is the main one or already has choices; the rest can be opened.
  const [open, setOpen] = useState(startOpen || selected.length > 0)
  if (options.length === 0) return null
  return (
    <details
      className="filter-group"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        {legend}
        {selected.length > 0 && <span className="muted"> ({selected.length})</span>}
      </summary>
      <fieldset className="plain-fieldset">
        <legend className="sr-only">{legend}</legend>
        <ul className="plain-list">
          {options.map((name) => {
            const id = `filter-${legend}-${name}`
            return (
              <li key={name} className="field field-check">
                <input
                  id={id}
                  type="checkbox"
                  checked={selected.includes(name)}
                  onChange={(event) =>
                    onChange(
                      event.target.checked
                        ? [...selected, name]
                        : selected.filter((item) => item !== name),
                    )
                  }
                />
                <label htmlFor={id}>{name}</label>
              </li>
            )
          })}
        </ul>
      </fieldset>
    </details>
  )
}

const RATING_OPTIONS = [
  { value: '', label: t('search.anyRating') },
  // Averages are out of 5: a choice finds providers rated at least that many stars.
  ...([1, 2, 3, 4] as const).map((stars) => ({
    value: String(stars),
    label: t(`search.stars.${stars}`),
  })),
]

export default function FilterForm({
  labels,
  churches,
  initial,
  onApply,
  live = false,
}: {
  labels: LabelOut[]
  churches: IdName[]
  initial: FilterValues
  onApply: (values: FilterValues) => void
  /** Apply as the person changes a control (docs/design-system.md, section 2.3), on desktop. */
  live?: boolean
}) {
  const [values, setValues] = useState(initial)
  const latest = useRef(values)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // The last filters this form applied itself, so that the address coming back is not mistaken
  // for a change made elsewhere (a chip, "clear all") that the form must show.
  const applied = useRef(paramsFromValues(initial).toString())
  const initialKey = paramsFromValues(initial).toString()
  useEffect(() => {
    if (initialKey === applied.current) return
    applied.current = initialKey
    clearTimeout(timer.current)
    latest.current = initial
    setValues(initial)
    setErrors({})
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new address matters
  }, [initialKey])
  useEffect(() => () => clearTimeout(timer.current), [])
  const [errors, setErrors] = useState<FieldErrors>({})
  // The groups of the chosen church; the filter is optional, so a failed load only hides it.
  const groups = useQuery({
    queryKey: ['church-groups', values.churchId],
    queryFn: () => fetchHomeGroups(values.churchId),
    enabled: values.churchId !== '',
  })

  const names = (type: LabelOut['label_type']) =>
    labels.filter((label) => label.label_type === type).map((label) => label.label_name)
  const levels = sortLevels(labels.filter((label) => label.label_type === 'skill_level'))

  function submit(next: FilterValues) {
    const found = validateFilters(next)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    applied.current = paramsFromValues(next).toString()
    onApply(next)
  }

  /** Takes the new values; in live mode also makes the search, at once or after a pause. */
  function change(next: FilterValues, typed: boolean) {
    latest.current = next
    setValues(next)
    if (!live) return
    clearTimeout(timer.current)
    if (typed) timer.current = setTimeout(() => submit(latest.current), LIVE_DELAY_MS)
    else submit(next)
  }

  function set<K extends keyof FilterValues>(name: K, value: FilterValues[K]) {
    const typed =
      typeof value === 'string' && ['maxRate', 'availableFrom', 'availableTo'].includes(name)
    change({ ...latest.current, [name]: value }, typed)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    clearTimeout(timer.current)
    submit(values)
  }

  // Below 1024px the filters apply from this button, kept in view while scrolling. Clear filters
  // sits beside the Filters heading (SearchPage).
  const actions = live ? null : (
    <div className="row-actions">
      <button type="submit" className="btn btn-primary">
        {t('search.apply')}
      </button>
    </div>
  )

  return (
    <form onSubmit={onSubmit} noValidate className="stack">
      {actions && <div className="filter-actions-top">{actions}</div>}
      {/* Skill level and the most per hour share a row, to keep the filters short. */}
      <div className="field-pair">
        <SelectField
          label={t('search.skillLevel')}
          name="skill_level"
          value={values.skillLevel}
          onChange={(value) => set('skillLevel', value)}
          options={[
            { value: '', label: t('search.anyLevel') },
            ...levels.map((level) => ({ value: level.label_name, label: level.label_name })),
          ]}
        />
        <TextField
          label={t('search.maxRate')}
          name="max_rate"
          inputMode="decimal"
          value={values.maxRate}
          onChange={(value) => set('maxRate', value)}
          error={errors.maxRate}
        />
      </div>
      <fieldset className="plain-fieldset map-filter">
        <legend>{t('search.location')}</legend>
        <p className="field-hint">{t('search.locationHint')}</p>
        <PinMap
          label={t('map.instructions')}
          hideEmpty
          value={
            hasPin(values) ? { lat: Number(values.nearLat), lng: Number(values.nearLng) } : null
          }
          radiusKm={Number(values.radiusKm) || undefined}
          onChange={(pin) =>
            change(
              {
                ...latest.current,
                nearLat: String(Math.round(pin.lat * 1e6) / 1e6),
                nearLng: String(Math.round(pin.lng * 1e6) / 1e6),
                // Nearest first once there is a pin: there is no other sort to choose here.
                sort: 'distance',
              },
              false,
            )
          }
        />
        {hasPin(values) && (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() =>
              change(
                {
                  ...latest.current,
                  nearLat: '',
                  nearLng: '',
                  sort: latest.current.sort === 'distance' ? 'newest' : latest.current.sort,
                },
                false,
              )
            }
          >
            {t('map.clear')}
          </button>
        )}
      </fieldset>
      {hasPin(values) && (
        <RadiusSlider value={values.radiusKm} onChange={(value) => set('radiusKm', value)} />
      )}
      <CheckGroup
        legend={t('labels.language')}
        options={names('language')}
        selected={values.languages}
        onChange={(next) => set('languages', next)}
      />
      <CheckGroup
        legend={t('labels.timing')}
        options={names('timing')}
        selected={values.timings}
        onChange={(next) => set('timings', next)}
      />
      <TextField
        label={t('search.availableFrom')}
        name="available_from"
        type="datetime-local"
        value={values.availableFrom}
        onChange={(value) => set('availableFrom', value)}
        error={errors.availableFrom}
      />
      <TextField
        label={t('search.availableTo')}
        name="available_to"
        type="datetime-local"
        value={values.availableTo}
        onChange={(value) => set('availableTo', value)}
        error={errors.availableTo}
      />
      <SelectField
        label={t('search.minRating')}
        name="min_rating"
        value={values.minRating}
        onChange={(value) => set('minRating', value)}
        options={RATING_OPTIONS}
      />
      {churches.length > 0 && (
        <SelectField
          label={t('search.church')}
          name="church_id"
          value={values.churchId}
          onChange={(value) =>
            change({ ...latest.current, churchId: value, homeGroupId: '' }, false)
          }
          options={[
            { value: '', label: t('search.anyChurch') },
            ...churches.map((item) => ({ value: item.id, label: item.name })),
          ]}
        />
      )}
      {values.churchId && groups.data && groups.data.items.length > 0 && (
        <SelectField
          label={t('search.group')}
          name="home_group_id"
          value={values.homeGroupId}
          onChange={(value) => set('homeGroupId', value)}
          options={[
            { value: '', label: t('search.anyGroup') },
            ...groups.data.items.map((item) => ({ value: item.id, label: item.name })),
          ]}
        />
      )}
      {!live && actions}
    </form>
  )
}
