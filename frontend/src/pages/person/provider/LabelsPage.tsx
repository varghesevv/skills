import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLayoutEffect, useRef, useState } from 'react'

import {
  getProfile,
  listLabels,
  listMySuggestions,
  replaceLabels,
  suggestSkill,
  withdrawSuggestion,
} from '../../../api/provider'
import type { ProviderProfile, LabelOut, LabelType } from '../../../api/types'
import { t, type StringKey } from '../../../i18n'
import { errorMessage } from '../../../shared/errors'
import { SkillIcon } from '../../../shared/SkillIcon'
import { groupSkills, skillPart } from '../../../shared/skillGroups'
import { Alert, QueryBoundary } from '../../../shared/ui'
import { usePageTitle } from '../../../shared/usePageTitle'
import { PROFILE_KEY } from './ProfilePage'

export const LABELS_KEY = ['labels'] as const

/** A group of this many skills or more opens and closes as a panel. */
const PANEL_FROM = 4

type GroupType = Exclude<LabelType, 'skill_level'>

const GROUPS: readonly { type: GroupType; title: StringKey }[] = [
  { type: 'skill', title: 'labels.skill' },
  { type: 'language', title: 'labels.language' },
  { type: 'timing', title: 'labels.timing' },
]
const ALL_TYPES: readonly GroupType[] = GROUPS.map((group) => group.type)

/** Standard, High, Expert first, in that order; any other level after them, by name. */
const LEVEL_ORDER = ['standard', 'high', 'expert']

export function sortLevels(levels: LabelOut[]): LabelOut[] {
  const rank = (label: LabelOut) => {
    const known = LEVEL_ORDER.indexOf(label.label_name.toLowerCase())
    return known === -1 ? LEVEL_ORDER.length : known
  }
  return [...levels].sort((a, b) => rank(a) - rank(b) || a.label_name.localeCompare(b.label_name))
}

// label id -> chosen level id (or null)
type Selection = Record<string, string | null>

function initialSelection(profile: ProviderProfile, available: LabelOut[]): Selection {
  // A label an admin has since switched off cannot be saved again, so it is dropped here.
  const activeIds = new Set(available.map((label) => label.id))
  const selection: Selection = {}
  for (const item of profile.labels) {
    if (activeIds.has(item.label.id)) {
      selection[item.label.id] = item.level && activeIds.has(item.level.id) ? item.level.id : null
    }
  }
  return selection
}

function LabelsForm({
  profile,
  labels,
  types = ALL_TYPES,
}: {
  profile: ProviderProfile
  labels: LabelOut[]
  /** The kinds of label this form shows and saves. On the profile page each kind has its own
   *  panel: the languages are ticked with her details, the skills and the timings apart. */
  types?: readonly GroupType[]
}) {
  const queryClient = useQueryClient()
  const levels = sortLevels(labels.filter((label) => label.label_type === 'skill_level'))
  // Every skill has a level: the first (Standard) until the provider picks another.
  const firstLevel = levels[0]?.id ?? null
  const isSkill = (id: string) => labels.some((l) => l.id === id && l.label_type === 'skill')
  const [selection, setSelection] = useState(() => {
    const chosen = initialSelection(profile, labels)
    for (const id of Object.keys(chosen))
      if (isSkill(id) && chosen[id] === null) chosen[id] = firstLevel
    return chosen
  })
  // One level for all the provider's skills: the one most of their skills have, else the first.
  const [level, setLevelState] = useState<string | null>(() => {
    const counts = new Map<string, number>()
    for (const [id, chosen] of Object.entries(selection))
      if (isSkill(id) && chosen) counts.set(chosen, (counts.get(chosen) ?? 0) + 1)
    let best = firstLevel
    let most = 0
    for (const candidate of levels)
      if ((counts.get(candidate.id) ?? 0) > most) {
        best = candidate.id
        most = counts.get(candidate.id) ?? 0
      }
    return best
  })
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: () => {
      // Every skill is saved at the one level chosen at the bottom.
      const chosen = Object.entries(selection).map(([label_id, level_label_id]) => ({
        label_id,
        level_label_id: isSkill(label_id) ? level : level_label_id,
      }))
      // Saving replaces every label, so the kinds saved from the other panels go along as they
      // were last saved.
      const shown = (type: string | undefined) => types.some((kind) => kind === type)
      const current = queryClient.getQueryData<ProviderProfile>(PROFILE_KEY) ?? profile
      const kept = current.labels
        .filter((item) => !shown(item.label.label_type))
        .map((item) => ({ label_id: item.label.id, level_label_id: item.level?.id ?? null }))
      return replaceLabels([
        ...chosen.filter((item) => shown(labels.find((l) => l.id === item.label_id)?.label_type)),
        ...kept,
      ])
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: PROFILE_KEY })
      setSaved(true)
    },
    onError: (error) => setFormError(errorMessage(error)),
  })

  /** One tick, with a level to choose once ticked for a skill. A skill's icon when asked. */
  function item(label: LabelOut, withIcon: boolean) {
    const checked = label.id in selection
    const checkId = `label-${label.id}`
    const isSkill = label.label_type === 'skill'
    return (
      <li key={label.id} className="check-item">
        <div className="field field-check">
          <input
            id={checkId}
            type="checkbox"
            checked={checked}
            onChange={(event) => toggle(label.id, event.target.checked)}
          />
          <label htmlFor={checkId} className={isSkill ? 'skill-option' : undefined}>
            {withIcon && <SkillIcon name={label.label_name} />}
            {isSkill ? skillPart(label.label_name) : label.label_name}
          </label>
        </div>
      </li>
    )
  }

  const skillEntries = groupSkills(
    labels.filter((label) => label.label_type === 'skill'),
    (label) => label.label_name,
  )

  // A group of up to three skills (Real estate) is a row of ticks; a bigger one (IT) is a panel
  // that opens and closes, open from the start when one of its skills is ticked.
  const isPanel = (entry: (typeof skillEntries)[number]) =>
    entry.group !== null && entry.items.length > PANEL_FROM - 1
  const [openPanels, setOpenPanels] = useState<Set<string>>(
    () =>
      new Set(
        skillEntries
          .filter((entry) => isPanel(entry) && entry.items.some((label) => label.id in selection))
          .map((entry) => entry.group ?? ''),
      ),
  )

  // The suggest box, last in the list, is as wide as the first row group (Real estate).
  const firstGroup = skillEntries.find((entry) => entry.group !== null && !isPanel(entry))
  const groupRef = useRef<HTMLLIElement>(null)
  const [groupWidth, setGroupWidth] = useState<number>()
  useLayoutEffect(() => {
    const node = groupRef.current
    if (!node) return
    const measure = () => setGroupWidth(node.getBoundingClientRect().width)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  function skillGroup(entry: (typeof skillEntries)[number], Tag: 'li') {
    const group = entry.group ?? ''
    if (isPanel(entry)) {
      const chosen = entry.items.filter((label) => label.id in selection).length
      return (
        <li
          key={group}
          className="skill-panel"
          style={groupWidth ? { width: groupWidth } : undefined}
        >
          <details
            open={openPanels.has(group)}
            onToggle={(event) => {
              const open = event.currentTarget.open
              setOpenPanels((current) => {
                const next = new Set(current)
                if (open) next.add(group)
                else next.delete(group)
                return next
              })
            }}
          >
            <summary className="skill-option skill-group-name">
              <SkillIcon name={group} />
              {group}
              <span className="muted skill-panel-count">
                {chosen > 0
                  ? t('labels.panelChosen', { chosen, count: entry.items.length })
                  : t('labels.panelCount', { count: entry.items.length })}
              </span>
              <svg
                className="skill-panel-chevron"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <ul className="plain-list check-grid skill-panel-list">
              {entry.items.map((label) => item(label, false))}
            </ul>
          </details>
        </li>
      )
    }
    return (
      <Tag
        key={entry.group}
        className="skill-group"
        ref={entry === firstGroup ? groupRef : undefined}
      >
        <span className="skill-option skill-group-name">
          <SkillIcon name={entry.group ?? ''} />
          {entry.group}
        </span>
        <ul className="plain-list skill-group-list">
          {entry.items.map((label) => item(label, false))}
        </ul>
      </Tag>
    )
  }

  const skillsOnly = types.length === 1 && types[0] === 'skill'
  const timingsOnly = types.length === 1 && types[0] === 'timing'
  const saveButton = (
    <button type="submit" className="btn btn-primary" disabled={save.isPending}>
      {save.isPending ? t('common.saving') : t('common.save')}
    </button>
  )

  function toggle(id: string, checked: boolean) {
    setSaved(false)
    setSelection((current) => {
      const next = { ...current }
      // A provider offers one skill (D-64): ticking a skill unticks any other.
      if (checked && isSkill(id))
        for (const other of Object.keys(next)) if (isSkill(other)) delete next[other]
      if (checked) next[id] = isSkill(id) ? level : null
      else delete next[id]
      return next
    })
  }

  function setLevel(chosen: string) {
    setSaved(false)
    setLevelState(chosen === '' ? null : chosen)
  }

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault()
        setFormError(null)
        setSaved(false)
        save.mutate()
      }}
    >
      {formError && (
        <Alert kind="error" focus>
          {formError}
        </Alert>
      )}
      {saved && <Alert kind="success">{t('common.saved')}</Alert>}
      {/* Everyone who offers a skill has a pin (S118, D-68): the map is above, on her profile. */}
      {types.includes('skill') && types.length === 1 && !profile.pin && (
        <p className="field-hint">{t('labels.pinFirst')}</p>
      )}

      {GROUPS.filter((group) => types.includes(group.type)).map((group) => {
        const items = labels.filter((label) => label.label_type === group.type)
        const count = items.filter((label) => label.id in selection).length
        return (
          // Each panel's heading sits above it rather than on its border. The skills sit under the
          // section heading, so theirs is for screen readers only.
          <div key={group.type} className="label-group-wrap">
            <h3
              id={`label-group-${group.type}`}
              className={group.type === 'skill' ? 'sr-only' : 'label-group-heading'}
            >
              {t(group.title)} <span className="muted">({t('labels.selected', { count })})</span>
            </h3>
            <fieldset className="card label-group" aria-labelledby={`label-group-${group.type}`}>
              {items.length === 0 ? (
                <p className="muted">{t('labels.empty')}</p>
              ) : (
                <ul className="check-grid">
                  {group.type === 'skill' ? (
                    <>
                      {/* The single skills first, then the groups (Real estate, IT) below them. */}
                      {skillEntries
                        .filter((entry) => entry.group === null)
                        .map((entry) => item(entry.items[0], true))}
                      {skillEntries
                        .filter((entry) => entry.group !== null)
                        .sort((a, b) => Number(isPanel(a)) - Number(isPanel(b)))
                        .map((entry) => skillGroup(entry, 'li'))}
                      {/* Last, a box to suggest a skill missing from the list (D-63). */}
                      <li
                        className="suggest-skill-item"
                        style={groupWidth ? { width: groupWidth } : undefined}
                      >
                        <SuggestSkill />
                      </li>
                    </>
                  ) : (
                    items.map((label) => item(label, false))
                  )}
                </ul>
              )}
              {/* One level for every skill ticked, always shown below them. */}
              {group.type === 'skill' && levels.length > 0 && (
                <div className="skill-level-row">
                  <div className="field skill-level-field">
                    <label htmlFor="skill-level">{t('labels.skillLevel')}</label>
                    <select
                      id="skill-level"
                      value={level ?? ''}
                      onChange={(event) => setLevel(event.target.value)}
                    >
                      {levels.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  {/* In the skills panel alone, its Save sits beside the level. */}
                  {skillsOnly && saveButton}
                </div>
              )}
              {/* In the timings panel alone, its Save sits inside the panel, below the ticks. */}
              {timingsOnly && <div className="panel-save">{saveButton}</div>}
            </fieldset>
          </div>
        )
      })}

      {!(skillsOnly && levels.length > 0) && !timingsOnly && saveButton}
    </form>
  )
}

/** The page alone, for a searcher who has asked to become a provider and chooses skills first. */
export default function LabelsPage() {
  usePageTitle(t('labels.title'))
  return (
    <>
      <h1>{t('labels.title')}</h1>
      <p className="lead">{t('labels.lead')}</p>
      <LabelsChoice />
    </>
  )
}

/** Skills and labels as a part of a provider's profile page, under its own heading. */
export function LabelsSection() {
  return (
    <section aria-labelledby="labels-heading" className="profile-section">
      <h2 id="labels-heading">{t('labels.title')}</h2>
      <LabelsChoice types={['skill']} />
    </section>
  )
}

/** The times of day she works, in a panel of their own further down her profile. */
export function TimingsSection() {
  return (
    <section className="profile-section">
      <LabelsChoice types={['timing']} />
    </section>
  )
}

function LabelsChoice({ types = ALL_TYPES }: { types?: readonly GroupType[] }) {
  const profile = useQuery({ queryKey: PROFILE_KEY, queryFn: getProfile })
  const labels = useQuery({ queryKey: LABELS_KEY, queryFn: listLabels })
  return (
    <>
      <QueryBoundary query={profile}>
        {(me) => (
          <QueryBoundary query={labels}>
            {(available) => (
              <LabelsForm key={me.id} profile={me} labels={available} types={types} />
            )}
          </QueryBoundary>
        )}
      </QueryBoundary>
    </>
  )
}

const SUGGESTIONS_KEY = ['skill-suggestions'] as const

/** A box to suggest a skill missing from the list, and the ones still waiting for the OWNER
 *  (D-63). It sits inside the skills form, so Enter suggests rather than saving the form. */
function SuggestSkill() {
  const queryClient = useQueryClient()
  const waiting = useQuery({ queryKey: SUGGESTIONS_KEY, queryFn: listMySuggestions })
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const suggest = useMutation({
    mutationFn: () => suggestSkill(name.trim()),
    onSuccess: async () => {
      setName('')
      await queryClient.invalidateQueries({ queryKey: SUGGESTIONS_KEY })
    },
    onError: (failure) => setError(errorMessage(failure)),
  })
  const withdraw = useMutation({
    mutationFn: withdrawSuggestion,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SUGGESTIONS_KEY }),
  })

  function send() {
    setError(null)
    if (name.trim().length < 2) return
    suggest.mutate()
  }

  return (
    <div className="suggest-skill">
      <div className="suggest-skill-row">
        <label htmlFor="suggest-skill" className="suggest-skill-label">
          {t('labels.suggest')}
        </label>
        <input
          id="suggest-skill"
          type="text"
          value={name}
          maxLength={100}
          placeholder={t('labels.suggestPlaceholder')}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'suggest-skill-error' : undefined}
          onChange={(event) => {
            setName(event.target.value)
            setError(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              send()
            }
          }}
        />
        <button
          type="button"
          className="btn btn-quiet"
          disabled={suggest.isPending || name.trim().length < 2}
          onClick={send}
        >
          {t('labels.suggestButton')}
        </button>
      </div>
      {error && (
        <p id="suggest-skill-error" className="field-error" role="alert">
          {error}
        </p>
      )}
      {(waiting.data ?? []).length > 0 && (
        <ul className="suggest-waiting">
          {(waiting.data ?? []).map((suggestion) => (
            <li key={suggestion.id}>
              <span>
                {suggestion.name} <span className="muted">({t('labels.suggestWaiting')})</span>
              </span>
              <button
                type="button"
                aria-label={t('labels.suggestWithdraw', { name: suggestion.name })}
                title={t('labels.suggestWithdraw', { name: suggestion.name })}
                onClick={() => withdraw.mutate(suggestion.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
