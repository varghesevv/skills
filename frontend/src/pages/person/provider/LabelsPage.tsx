import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { getProfile, listLabels, replaceLabels } from '../../../api/provider'
import type { ProviderProfile, LabelOut, LabelType } from '../../../api/types'
import { t, type StringKey } from '../../../i18n'
import { errorMessage } from '../../../shared/errors'
import { SkillIcon } from '../../../shared/SkillIcon'
import { groupSkills, skillPart } from '../../../shared/skillGroups'
import { Alert, QueryBoundary } from '../../../shared/ui'
import { usePageTitle } from '../../../shared/usePageTitle'
import { PROFILE_KEY } from './ProfilePage'

export const LABELS_KEY = ['labels'] as const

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
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: () => {
      const chosen = Object.entries(selection).map(([label_id, level_label_id]) => ({
        label_id,
        level_label_id,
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
        {isSkill && checked && levels.length > 0 && (
          <select
            aria-label={t('labels.level', { skill: label.label_name })}
            value={selection[label.id] ?? firstLevel ?? ''}
            onChange={(event) => setLevel(label.id, event.target.value)}
          >
            {levels.map((level) => (
              <option key={level.id} value={level.id}>
                {level.label_name}
              </option>
            ))}
          </select>
        )}
      </li>
    )
  }

  function toggle(id: string, checked: boolean) {
    setSaved(false)
    setSelection((current) => {
      const next = { ...current }
      if (checked) next[id] = isSkill(id) ? firstLevel : null
      else delete next[id]
      return next
    })
  }

  function setLevel(id: string, level: string) {
    setSaved(false)
    setSelection((current) => ({ ...current, [id]: level === '' ? null : level }))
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
                  {group.type === 'skill'
                    ? groupSkills(items, (label) => label.label_name).map((entry) =>
                        entry.group === null ? (
                          item(entry.items[0], true)
                        ) : (
                          <li key={entry.group} className="skill-group">
                            <span className="skill-option skill-group-name">
                              <SkillIcon name={entry.group} />
                              {entry.group}
                            </span>
                            <ul className="plain-list skill-group-list">
                              {entry.items.map((label) => item(label, false))}
                            </ul>
                          </li>
                        ),
                      )
                    : items.map((label) => item(label, false))}
                </ul>
              )}
            </fieldset>
          </div>
        )
      })}

      <button type="submit" className="btn btn-primary" disabled={save.isPending}>
        {save.isPending ? t('common.saving') : t('common.save')}
      </button>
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
