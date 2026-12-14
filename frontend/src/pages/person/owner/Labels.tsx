import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useContext, useState } from 'react'

import {
  approveSuggestion,
  createLabel,
  declineSuggestion,
  listAllLabels,
  listSuggestions,
  updateLabel,
  type WaitingSuggestion,
} from '../../../api/labels'
import type { LabelOut, LabelType } from '../../../api/types'
import { t, type StringKey } from '../../../i18n'
import { errorMessage } from '../../../shared/errors'
import { Alert, Badge, QueryBoundary, SelectField, TextField } from '../../../shared/ui'
import { EmbeddedContext, usePageTitle } from '../../../shared/usePageTitle'
import { labelNameSchema, validate } from '../../../shared/validation'

const LABELS_KEY = ['member', 'labels'] as const

const TYPES: { type: LabelType; title: StringKey }[] = [
  { type: 'skill', title: 'labels.skill' },
  { type: 'skill_level', title: 'adminLabels.skillLevel' },
  { type: 'language', title: 'labels.language' },
  { type: 'timing', title: 'labels.timing' },
]

function LabelRow({ item }: { item: LabelOut }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(item.label_name)
  const [nameError, setNameError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)

  const change = useMutation({
    mutationFn: (body: { label_name?: string; is_active?: boolean }) => updateLabel(item.id, body),
    onSuccess: async () => {
      setEditing(false)
      await queryClient.invalidateQueries({ queryKey: LABELS_KEY })
    },
    onError: (failure) => setError(errorMessage(failure)),
  })

  function saveName(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const result = validate(labelNameSchema, { label_name: name })
    if (!result.ok) {
      setNameError(result.errors.label_name)
      return
    }
    setNameError(undefined)
    change.mutate({ label_name: result.data.label_name })
  }

  return (
    <li className="card">
      {error && <Alert kind="error">{error}</Alert>}
      {editing ? (
        <form onSubmit={saveName} noValidate className="form-grid">
          <TextField
            label={t('adminLabels.name')}
            name={`name-${item.id}`}
            value={name}
            onChange={setName}
            error={nameError}
          />
          <div className="row-actions">
            <button type="submit" className="btn btn-primary" disabled={change.isPending}>
              {t('common.save')}
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                setEditing(false)
                setName(item.label_name)
                setNameError(undefined)
              }}
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="vouch-head">
            <h3>{item.label_name}</h3>
            {!item.is_active && <Badge tone="neutral">{t('adminLabels.inactive')}</Badge>}
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setEditing(true)}
              aria-label={`${t('adminLabels.rename')}: ${item.label_name}`}
            >
              {t('adminLabels.rename')}
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              disabled={change.isPending}
              onClick={() => {
                setError(null)
                change.mutate({ is_active: !item.is_active })
              }}
              aria-label={`${item.is_active ? t('adminLabels.deactivate') : t('adminLabels.activate')}: ${item.label_name}`}
            >
              {item.is_active ? t('adminLabels.deactivate') : t('adminLabels.activate')}
            </button>
          </div>
        </>
      )}
    </li>
  )
}

function AddLabel({ type }: { type: LabelType }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: createLabel,
    onSuccess: async () => {
      setName('')
      await queryClient.invalidateQueries({ queryKey: LABELS_KEY })
    },
    onError: (failure) => setError(errorMessage(failure)),
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const result = validate(labelNameSchema, { label_name: name })
    if (!result.ok) {
      setNameError(result.errors.label_name)
      return
    }
    setNameError(undefined)
    create.mutate({ label_name: result.data.label_name, label_type: type })
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card form-grid">
      <h2>{t('adminLabels.add')}</h2>
      {error && (
        <Alert kind="error" focus>
          {error}
        </Alert>
      )}
      <TextField
        label={t('adminLabels.newName')}
        name="new_label"
        value={name}
        onChange={setName}
        error={nameError}
      />
      <button type="submit" className="btn btn-primary" disabled={create.isPending}>
        {create.isPending ? t('common.saving') : t('adminLabels.addAction')}
      </button>
    </form>
  )
}

const SUGGESTIONS_KEY = ['member', 'skill-suggestions'] as const

/** One suggested skill: its name, which the OWNER may correct, who suggested it, and Approve or
 *  Decline (D-63). */
function SuggestionRow({ item }: { item: WaitingSuggestion }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState(item.name)
  const [nameError, setNameError] = useState<string | undefined>()
  const [error, setError] = useState<string | null>(null)
  // The skills list and the number on the Owner tab change too.
  const refresh = () => queryClient.invalidateQueries()
  const approve = useMutation({
    mutationFn: (labelName: string) => approveSuggestion(item.id, labelName),
    onSuccess: refresh,
    onError: (failure) => setError(errorMessage(failure)),
  })
  const decline = useMutation({
    mutationFn: () => declineSuggestion(item.id),
    onSuccess: refresh,
    onError: (failure) => setError(errorMessage(failure)),
  })
  const busy = approve.isPending || decline.isPending

  function onApprove(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const result = validate(labelNameSchema, { label_name: name })
    if (!result.ok) {
      setNameError(result.errors.label_name)
      return
    }
    setNameError(undefined)
    approve.mutate(result.data.label_name)
  }

  return (
    <li className="card">
      {error && <Alert kind="error">{error}</Alert>}
      <form onSubmit={onApprove} noValidate className="form-grid">
        <TextField
          label={t('adminLabels.suggestedName')}
          name={`suggestion-${item.id}`}
          value={name}
          onChange={setName}
          error={nameError}
        />
        <p className="muted">
          {t('adminLabels.suggestedBy', { name: item.person.name, church: item.church.name })}
        </p>
        <div className="row-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {t('adminLabels.approve')}
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={busy}
            onClick={() => {
              setError(null)
              decline.mutate()
            }}
          >
            {t('adminLabels.decline')}
          </button>
        </div>
      </form>
    </li>
  )
}

/** The suggested skills waiting for the OWNER; nothing is shown when there are none. */
function Suggestions() {
  const query = useQuery({ queryKey: SUGGESTIONS_KEY, queryFn: listSuggestions })
  const items = query.data ?? []
  if (items.length === 0) return null
  return (
    <section aria-labelledby="suggested-heading" className="stack">
      <h2 id="suggested-heading">
        {t('adminLabels.suggested')} <span className="muted">({items.length})</span>
      </h2>
      <ul className="stack plain-list">
        {items.map((item) => (
          <SuggestionRow key={item.id} item={item} />
        ))}
      </ul>
    </section>
  )
}

export default function AdminLabelsPage() {
  usePageTitle(t('adminLabels.title'))
  // In a panel of a tab, the sentence that explains the screen is behind the info icon instead.
  const embedded = useContext(EmbeddedContext)
  const [type, setType] = useState<LabelType>('skill')
  const query = useQuery({ queryKey: LABELS_KEY, queryFn: listAllLabels })

  return (
    <>
      <h1>{t('adminLabels.title')}</h1>
      {!embedded && <p className="lead">{t('adminLabels.lead')}</p>}
      <Suggestions />
      <SelectField
        label={t('adminLabels.kind')}
        name="label_type"
        value={type}
        onChange={(value) => setType(value as LabelType)}
        options={TYPES.map((item) => ({ value: item.type, label: t(item.title) }))}
      />
      <QueryBoundary query={query}>
        {(labels) => {
          const shown = labels.filter((item) => item.label_type === type)
          return (
            <div className="stack">
              <AddLabel key={type} type={type} />
              {shown.length === 0 ? (
                <p className="muted">{t('labels.empty')}</p>
              ) : (
                <ul className="stack plain-list">
                  {shown.map((item) => (
                    <LabelRow key={`${item.id}-${item.label_name}`} item={item} />
                  ))}
                </ul>
              )}
            </div>
          )
        }}
      </QueryBoundary>
    </>
  )
}
