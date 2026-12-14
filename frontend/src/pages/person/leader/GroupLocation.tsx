import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import {
  fetchGroupLocation,
  saveGroupArea,
  saveGroupCapacity,
  saveGroupLocation,
  saveGroupMeeting,
  saveGroupPin,
} from '../../../api/person'
import { t } from '../../../i18n'
import { errorMessage } from '../../../shared/errors'
import { mapEmbedUrl, mapLink, placeName } from '../../../shared/googleMap'
import {
  checkMeeting,
  draftOf,
  formatMeeting,
  type MeetingDraft,
  MeetingFields,
} from '../../../shared/meeting'
import { PinMap } from '../../../shared/PinMap'
import { placesLeft } from '../../../shared/places'
import { Alert, QueryBoundary } from '../../../shared/ui'

type GroupRef = { id: string; name: string }

/** Where the group meets, as a small Google map, and a way to change it for those who may. */
export function LocationPanel({ group }: { group: GroupRef }) {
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
            <GroupPin
              group={group}
              pin={data.pin ?? null}
              community={data.community ?? null}
              canEdit={data.can_edit}
            />
            {data.location && data.pin ? (
              // The pin already shows where it meets: one map is enough, and the link opens it.
              <p>
                <a href={mapLink(data.location)} target="_blank" rel="noreferrer noopener">
                  {placeName(data.location) ?? t('admin.groups.openMap')}
                </a>
              </p>
            ) : data.location ? (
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

/** The group's pin on a map: its members see it; its leader drags it, and each move is saved
 *  (D-59). */
function GroupPin({
  group,
  pin,
  community,
  canEdit,
}: {
  group: GroupRef
  pin: { lat: number; lng: number } | null
  community: string | null
  canEdit: boolean
}) {
  const queryClient = useQueryClient()
  const key = ['group-location', group.id]
  const save = useMutation({
    mutationFn: (next: { lat: number; lng: number } | null) => saveGroupPin(group.id, next),
    onSuccess: (result) => queryClient.setQueryData(key, result),
  })
  if (!pin && !canEdit) return null
  return (
    <div className="field group-pin">
      <p className="field-label">{t('group.pin')}</p>
      {canEdit && <p className="field-hint">{t('group.pinHint')}</p>}
      <PinMap
        value={pin}
        readOnly={!canEdit}
        onChange={(next) => save.mutate(next)}
        label={t('group.pin')}
      />
      {community && <p className="muted">{t('group.community', { community })}</p>}
      {save.isSuccess && (
        <p className="muted" role="status">
          {t('group.pinSaved')}
        </p>
      )}
      {save.error && <Alert kind="error">{errorMessage(save.error)}</Alert>}
      {canEdit && pin && (
        <button
          type="button"
          className="btn btn-quiet"
          disabled={save.isPending}
          onClick={() => save.mutate(null)}
        >
          {t('group.pinClear')}
        </button>
      )}
    </div>
  )
}

/** "Location: Deira" under the group's name, linking to Google Maps. */
export function GroupPlace({ group }: { group: GroupRef }) {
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

/** How many the group holds and how many places are left; its leader changes the capacity. */
export function CapacityPanel({ group }: { group: GroupRef }) {
  const queryClient = useQueryClient()
  const key = ['group-location', group.id]
  const where = useQuery({ queryKey: key, queryFn: () => fetchGroupLocation(group.id) })
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const save = useMutation({
    mutationFn: () => saveGroupCapacity(group.id, Number(draft)),
    onSuccess: (result) => {
      queryClient.setQueryData(key, result)
      void queryClient.invalidateQueries({ queryKey: ['church-groups'] })
      setEditing(false)
    },
  })
  return (
    <section className="group-capacity" aria-labelledby={`capacity-${group.id}`}>
      <h3 id={`capacity-${group.id}`}>{t('capacity.title')}</h3>
      <QueryBoundary query={where}>
        {(data) => (
          <>
            {data.capacity === null || data.capacity === undefined ? (
              <p className="muted">{t('capacity.none')}</p>
            ) : (
              <p>
                {t('capacity.of', { count: data.capacity })} ·{' '}
                <strong>{placesLeft(data.places_left)}</strong>
              </p>
            )}
            {data.can_edit &&
              (editing ? (
                <form
                  className="form-grid"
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
                    <span className="field-label">{t('capacity.label')}</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={1000}
                      required
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                    />
                    <span className="hint">{t('capacity.hint')}</span>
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
                    setDraft(data.capacity ? String(data.capacity) : '')
                    setEditing(true)
                  }}
                >
                  {data.capacity ? t('capacity.change') : t('capacity.set')}
                </button>
              ))}
          </>
        )}
      </QueryBoundary>
    </section>
  )
}

/** The public area the group meets in, which people choosing a group see; its leader sets it. */
export function AreaPanel({ group }: { group: GroupRef }) {
  const queryClient = useQueryClient()
  const key = ['group-location', group.id]
  const where = useQuery({ queryKey: key, queryFn: () => fetchGroupLocation(group.id) })
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const save = useMutation({
    mutationFn: () => saveGroupArea(group.id, draft),
    onSuccess: (result) => {
      queryClient.setQueryData(key, result)
      void queryClient.invalidateQueries({ queryKey: ['church-groups'] })
      setEditing(false)
    },
  })
  return (
    <section className="group-area" aria-labelledby={`area-${group.id}`}>
      <h3 id={`area-${group.id}`}>{t('area.title')}</h3>
      <QueryBoundary query={where}>
        {(data) => (
          <>
            {data.area ? (
              <p>{data.area}</p>
            ) : data.can_edit ? (
              // Every group advertises its area: remind the leader of a group from before.
              <Alert kind="info">{t('area.none')}</Alert>
            ) : (
              <p className="muted">{t('signup.group.noArea')}</p>
            )}
            {data.can_edit &&
              (editing ? (
                <form
                  className="form-grid"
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
                    <span className="field-label">{t('area.label')}</span>
                    <input
                      value={draft}
                      maxLength={120}
                      onChange={(event) => setDraft(event.target.value)}
                    />
                    <span className="hint">{t('area.hint')}</span>
                  </label>
                  <div className="form-actions span-2">
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={save.isPending || draft.trim().length < 2}
                    >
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
                    setDraft(data.area ?? '')
                    setEditing(true)
                  }}
                >
                  {data.area ? t('area.change') : t('area.set')}
                </button>
              ))}
          </>
        )}
      </QueryBoundary>
    </section>
  )
}

/** When the group meets, which people choosing a group see; its leader sets it. */
export function MeetingPanel({ group }: { group: GroupRef }) {
  const queryClient = useQueryClient()
  const key = ['group-location', group.id]
  const where = useQuery({ queryKey: key, queryFn: () => fetchGroupLocation(group.id) })
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<MeetingDraft>(draftOf(null))
  const [error, setError] = useState<string | undefined>()
  const save = useMutation({
    mutationFn: (meeting: Parameters<typeof saveGroupMeeting>[1]) =>
      saveGroupMeeting(group.id, meeting),
    onSuccess: (result) => {
      queryClient.setQueryData(key, result)
      void queryClient.invalidateQueries({ queryKey: ['church-groups'] })
      setEditing(false)
    },
  })
  return (
    <section className="group-meeting" aria-labelledby={`meeting-${group.id}`}>
      <h3 id={`meeting-${group.id}`}>{t('meeting.title')}</h3>
      <QueryBoundary query={where}>
        {(data) => (
          <>
            {data.meeting ? (
              <p>{formatMeeting(data.meeting)}</p>
            ) : (
              <p className="muted">{t('meeting.none')}</p>
            )}
            {data.can_edit &&
              (editing ? (
                <form
                  className="form-grid"
                  onSubmit={(event) => {
                    event.preventDefault()
                    const checked = checkMeeting(draft)
                    if ('error' in checked) return setError(checked.error)
                    setError(undefined)
                    save.mutate(checked.meeting)
                  }}
                >
                  {save.error && (
                    <Alert kind="error" focus>
                      {errorMessage(save.error)}
                    </Alert>
                  )}
                  <MeetingFields value={draft} onChange={setDraft} error={error} />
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
                    setDraft(draftOf(data.meeting))
                    setError(undefined)
                    setEditing(true)
                  }}
                >
                  {data.meeting ? t('meeting.change') : t('meeting.set')}
                </button>
              ))}
          </>
        )}
      </QueryBoundary>
    </section>
  )
}
