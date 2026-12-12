import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  fetchGroupLocation,
  fetchHomeGroups,
  replaceLeader,
  saveGroupLocation,
  type FormerLeaderStatus,
} from '../../../api/person'
import type { HomeGroupSummary, MemberRow } from '../../../api/types'
import { usePerson } from '../../../auth/AuthContext'
import { t } from '../../../i18n'
import { PERSON_GROUP_REQUESTS } from '../../../portals/config'
import { errorMessage, type ErrorWords } from '../../../shared/errors'
import { SuccessorPicker, useSuccessors } from '../../../shared/SuccessorPicker'
import { mapEmbedUrl, mapLink, placeName } from '../../../shared/googleMap'
import { Alert, QueryBoundary, SelectField } from '../../../shared/ui'
import { usePageTitle } from '../../../shared/usePageTitle'

/** Where a change of leader needs other words than the shared ones. */
const WORDS: ErrorWords = {
  successor_not_member: 'admin.error.notMember',
  invalid_choice: 'admin.error.choice',
  status_not_allowed: 'leader.error.notAllowed',
  state_changed: 'leader.error.changed',
}

/** The open groups of the ADMIN's church (the OWNER's own church), each with a way to choose who
 *  leads it from now on. The old leader stays in the group, as a provider or a searcher, or keeps
 *  their status if they are an ADMIN or the OWNER handing on their own group. */
export default function Groups() {
  const person = usePerson()
  usePageTitle(t('admin.groups.title'))
  const [done, setDone] = useState<string | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['church-groups', person.church.id],
    queryFn: () => fetchHomeGroups(person.church.id),
  })
  return (
    <div className="container">
      <div className="card">
        <h1>{t('admin.groups.title')}</h1>
        {done && (
          <Alert kind="success" focus>
            {done}
          </Alert>
        )}
        <QueryBoundary query={list}>
          {(data) => {
            const group = data.items.find((g) => g.id === chosen)
            return (
              <div className="groups-split">
                <div className="group-grid">
                  {data.items.length === 0 ? (
                    <p className="muted">{t('admin.groups.none')}</p>
                  ) : (
                    <ul className="group-list" aria-label={t('admin.groups.title')}>
                      {data.items.map((g) => (
                        <li key={g.id}>
                          <button
                            type="button"
                            aria-pressed={g.id === chosen}
                            onClick={() => setChosen(g.id === chosen ? null : g.id)}
                          >
                            {g.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link className="group-add" to={PERSON_GROUP_REQUESTS}>
                    {t('admin.groups.add')}
                  </Link>
                </div>
                <div>
                  {group && (
                    <div className="group-detail-row">
                      <GroupRow key={group.id} group={group} onDone={setDone} />
                      <LocationPanel key={`where-${group.id}`} group={group} />
                    </div>
                  )}
                </div>
              </div>
            )
          }}
        </QueryBoundary>
      </div>
    </div>
  )
}

function GroupRow({
  group,
  onDone,
}: {
  group: HomeGroupSummary
  onDone: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [showNote, setShowNote] = useState(false)
  const noteId = useId()
  const [successor, setSuccessor] = useState('')
  const [former, setFormer] = useState<FormerLeaderStatus>('provider')
  // The leader is not a choice. The public list gives only their name, so a leader is told apart
  // from a namesake by their status; the server refuses anything else.
  const members = useSuccessors({
    scope: { group: group.id },
    leaveOut: (m) =>
      m.full_name === group.leader_name && ['verifier', 'admin', 'owner'].includes(m.status),
  })
  // Everyone in the group, the leader first.
  const isLeader = (m: MemberRow) =>
    m.full_name === group.leader_name && ['verifier', 'admin', 'owner'].includes(m.status)
  const everyone = members.query.data?.items ?? []
  const ordered = [...everyone.filter(isLeader), ...everyone.filter((m) => !isLeader(m))]
  const change = useMutation({
    mutationFn: () => replaceLeader(group.id, successor, formerValue),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['church-groups'] })
      await queryClient.invalidateQueries({ queryKey: ['members'] })
      setOpen(false)
      setSuccessor('')
      onDone(t('admin.groups.done', { leader: result.leader.name, group: result.group.name }))
    },
  })
  // What the leader can become depends on who they are: an ADMIN or the OWNER keep their status.
  const leader = members.replaced
  const keeps = leader?.status === 'admin' || leader?.status === 'owner'
  const formerOptions: FormerLeaderStatus[] = !leader
    ? ['provider', 'searcher', 'keep']
    : keeps
      ? ['keep']
      : ['provider', 'searcher']
  const formerValue = formerOptions.includes(former) ? former : formerOptions[0]
  return (
    <section className="group-detail" aria-label={group.name}>
      <div className="group-detail-heading">
        <h2>{t('admin.groups.name', { name: group.name })}</h2>
        <button
          type="button"
          className="info-button"
          aria-label={t('admin.groups.noteTitle')}
          aria-expanded={showNote}
          aria-controls={noteId}
          onClick={() => setShowNote(!showNote)}
        >
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10 9v5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            <circle cx="10" cy="6.25" r="1.1" fill="currentColor" />
          </svg>
        </button>
      </div>
      <GroupPlace group={group} />
      <div id={noteId} className="group-note" hidden={!showNote}>
        <h3>{t('admin.groups.noteTitle')}</h3>
        <p>{t('admin.groups.note')}</p>
      </div>
      <QueryBoundary query={members.query}>
        {() => (
          <ul className="member-list" aria-label={t('admin.groups.members', { group: group.name })}>
            {ordered.map((m) => (
              <li key={m.id} className={isLeader(m) ? 'member-leader' : undefined}>
                <span>{m.full_name}</span>
                {isLeader(m) && <span>{t('admin.groups.leaderLabel')}</span>}
              </li>
            ))}
          </ul>
        )}
      </QueryBoundary>
      {!open ? (
        <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>
          {t('admin.groups.replace', { group: group.name })}
        </button>
      ) : (
        <form
          className="form-grid"
          aria-label={t('admin.groups.replace', { group: group.name })}
          onSubmit={(event) => {
            event.preventDefault()
            if (successor) change.mutate()
          }}
        >
          {change.error && (
            <Alert kind="error" focus>
              {errorMessage(change.error, WORDS)}
            </Alert>
          )}
          <SuccessorPicker
            successors={members}
            label={t('admin.groups.successor')}
            name={`successor-${group.id}`}
            value={successor}
            onChange={setSuccessor}
            choose={t('admin.groups.choose')}
            more="admin.groups.more"
            nobody={<p className="muted span-2">{t('admin.groups.nobody')}</p>}
            wide
          />
          {members.query.isSuccess && members.choices.length > 0 && (
            <>
              <SelectField
                label={t('admin.groups.former')}
                name={`former-${group.id}`}
                value={formerValue}
                onChange={(value) => setFormer(value as FormerLeaderStatus)}
                options={formerOptions.map((value) => ({
                  value,
                  label: t(`admin.groups.former.${value}`),
                }))}
              />
              <div className="form-actions span-2">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={change.isPending || !successor}
                >
                  {t('admin.groups.submit')}
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>
                  {t('common.cancel')}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </section>
  )
}

/** Where the group meets, as a small Google map, and a way to change it for those who may. */
function LocationPanel({ group }: { group: HomeGroupSummary }) {
  const queryClient = useQueryClient()
  const key = ['group-location', group.id]
  const where = useQuery({ queryKey: key, queryFn: () => fetchGroupLocation(group.id) })
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const save = useMutation({
    mutationFn: () => saveGroupLocation(group.id, draft),
    onSuccess: (result) => {
      queryClient.setQueryData(key, result)
      setEditing(false)
    },
  })
  return (
    <section
      className="group-location"
      aria-label={t('admin.groups.location', { group: group.name })}
    >
      <h3>{t('admin.groups.locationTitle')}</h3>
      <QueryBoundary query={where}>
        {(data) => (
          <>
            {data.location ? (
              <>
                <iframe
                  className="group-map"
                  title={t('admin.groups.map', { group: group.name })}
                  src={mapEmbedUrl(data.location)}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </>
            ) : (
              <p className="muted">{t('admin.groups.noLocation')}</p>
            )}
            {data.can_edit &&
              (editing ? (
                <form
                  className="form-grid group-location-form"
                  onSubmit={(event) => {
                    event.preventDefault()
                    save.mutate()
                  }}
                >
                  {save.error && (
                    <Alert kind="error" focus>
                      {errorMessage(save.error)}
                    </Alert>
                  )}
                  <label className="field span-2">
                    <span className="field-label">{t('admin.groups.locationLabel')}</span>
                    <input
                      value={draft}
                      maxLength={500}
                      onChange={(event) => setDraft(event.target.value)}
                    />
                    <span className="hint">{t('admin.groups.locationHint')}</span>
                  </label>
                  <div className="form-actions span-2">
                    <button type="submit" className="btn btn-primary" disabled={save.isPending}>
                      {t('common.save')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => setEditing(false)}
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => {
                    setDraft(data.location ?? '')
                    setEditing(true)
                  }}
                >
                  {data.location ? t('admin.groups.changeLocation') : t('admin.groups.setLocation')}
                </button>
              ))}
          </>
        )}
      </QueryBoundary>
    </section>
  )
}

/** "Location: Deira" under the group's name, linking to Google Maps. */
function GroupPlace({ group }: { group: HomeGroupSummary }) {
  const where = useQuery({
    queryKey: ['group-location', group.id],
    queryFn: () => fetchGroupLocation(group.id),
  })
  const location = where.data?.location
  if (!where.isSuccess) return null
  return (
    <p className="group-place">
      {t('admin.groups.place')}{' '}
      {location ? (
        <a href={mapLink(location)} target="_blank" rel="noreferrer noopener">
          {placeName(location) ?? t('admin.groups.openMap')}
        </a>
      ) : (
        <span className="muted">{t('admin.groups.noPlace')}</span>
      )}
    </p>
  )
}
