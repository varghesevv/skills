import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'

import { fetchMe } from '../../api/auth'
import {
  approveGroupRequest,
  askForGroup,
  declineGroupRequest,
  fetchGroupRequests,
  fetchMembers,
  LEADER_PAGE_SIZE,
} from '../../api/person'
import type { GroupRequest, MemberRow } from '../../api/types'
import { useAuth, usePerson } from '../../auth/AuthContext'
import { t } from '../../i18n'
import { LEADER_GROUP, PERSON_HOME } from '../../portals/config'
import { formatDate } from '../../shared/dates'
import { mapLink, placeName } from '../../shared/googleMap'
import {
  checkMeeting,
  EMPTY_MEETING,
  formatMeeting,
  type Meeting,
  type MeetingDraft,
  MeetingFields,
} from '../../shared/meeting'
import { errorMessage, type ErrorWords } from '../../shared/errors'
import { Alert, Pager, QueryBoundary, SelectField, TextField } from '../../shared/ui'
import { usePageTitle } from '../../shared/usePageTitle'
import { leadsOwnGroup } from './leads'

/** Offered when asking for a group; the requester may change it (1 to 1000). */
const DEFAULT_CAPACITY = '10'

/** Where a request needs other words than the shared ones. */
const WORDS: ErrorWords = {
  leader_unavailable: 'groupRequests.error.leader',
  group_name_taken: 'groupRequests.error.taken',
  request_open: 'groupRequests.error.open',
  successor_required: 'groupRequests.error.successor',
  leads_a_group: 'groupRequests.error.leads',
  not_open: 'groupRequests.error.decided',
  requester_unavailable: 'groupRequests.error.gone',
}

/** Start a home group: a member asks, and the ADMIN of the church decides (the OWNER only in their
 *  own church). An ADMIN or the OWNER start one at once, led by themselves or by a member of their
 *  church they name, and say who leads the group they lead now. A VERIFIER who leads a group steps
 *  down from it first (docs/verification.md, "Home group leaders", step 2; decision D-55). */
export default function GroupRequests() {
  const person = usePerson()
  usePageTitle(t('groupRequests.title'))
  if (person.status === 'pending' || person.status === 'revoked') {
    return <Navigate to={PERSON_HOME} replace />
  }
  const decides = person.status === 'admin' || person.status === 'owner'
  return (
    <div className="container">
      <div className="card">
        <h1>{t('groupRequests.title')}</h1>
        <p className="lead">{decides ? t('groupRequests.leadOwn') : t('groupRequests.lead')}</p>
        {!decides && leadsOwnGroup(person) ? (
          <Alert kind="info">
            <p>{t('groupRequests.stepDownFirst', { group: person.home_group?.name ?? '' })}</p>
            <Link to={LEADER_GROUP}>{t('groupRequests.toMyGroup')}</Link>
          </Alert>
        ) : (
          <AskForm decides={decides} />
        )}
      </div>
      <div className="card">
        <h2>{decides ? t('groupRequests.open') : t('groupRequests.yours')}</h2>
        <Requests decides={decides} />
      </div>
    </div>
  )
}

/** The requests waiting for the ADMIN (or the OWNER) to approve or deny, shown in the Home
 *  groups panel of the Admin page. */
export function NewGroupRequests() {
  return <Requests decides />
}

/** The admitted members of the caller's church who could be named to lead a new group: searchers
 *  and providers lead no group (from the first page of each list). */
function useNewLeaders(enabled: boolean, churchId: string) {
  return useQuery({
    queryKey: ['members', 'new-leaders', churchId],
    queryFn: async () => {
      const [searchers, providers] = await Promise.all([
        fetchMembers(1, 'searcher', undefined, churchId),
        fetchMembers(1, 'provider', undefined, churchId),
      ])
      return [...searchers.items, ...providers.items].sort((a, b) =>
        a.full_name.localeCompare(b.full_name),
      )
    },
    enabled,
  })
}

/** The members in the caller's scope who could lead a group, from the first page of the list. */
function useCandidates(enabled: boolean, groupId?: string) {
  return useQuery({
    queryKey: ['members', 1, '', groupId ?? ''],
    queryFn: () => fetchMembers(1, undefined, groupId),
    enabled,
    select: (data) => data.items,
  })
}

function candidateOptions(rows: MemberRow[] | undefined, none: boolean) {
  return [
    { value: '', label: none ? t('groupRequests.successorNone') : t('groupRequests.choose') },
    ...(rows ?? []).map((m) => ({
      value: m.id,
      label: m.home_group ? `${m.full_name} · ${m.home_group.name}` : m.full_name,
    })),
  ]
}

function AskForm({ decides }: { decides: boolean }) {
  const person = usePerson()
  const { setPerson } = useAuth()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [area, setArea] = useState('')
  const [capacity, setCapacity] = useState(DEFAULT_CAPACITY)
  const [capacityError, setCapacityError] = useState<string | undefined>()
  const [meeting, setMeeting] = useState<MeetingDraft>(EMPTY_MEETING)
  const [meetingError, setMeetingError] = useState<string | undefined>()
  const [successor, setSuccessor] = useState('')
  // Who leads the new group: '' for themselves, or a member of their church (the ADMIN only).
  const [leader, setLeader] = useState('')
  const [done, setDone] = useState<string | null>(null)
  const newLeaders = useNewLeaders(decides, person.church.id)
  // The group they lead: an ADMIN or the OWNER may belong to a group someone else leads. When they
  // name someone else to lead the new group, they stay where they are.
  const leads = decides && !leader && leadsOwnGroup(person)
  const candidates = useCandidates(decides && leadsOwnGroup(person), person.home_group?.id)
  const ask = useMutation({
    mutationFn: (when: Meeting) =>
      askForGroup(
        name.trim(),
        location.trim(),
        Number(capacity),
        when,
        area.trim(),
        leads && successor ? successor : undefined,
        leader || undefined,
      ),
    onSuccess: async (result) => {
      setName('')
      setLocation('')
      setArea('')
      setCapacity(DEFAULT_CAPACITY)
      setMeeting(EMPTY_MEETING)
      setSuccessor('')
      const named = (newLeaders.data ?? []).find((m) => m.id === leader)
      setLeader('')
      await queryClient.invalidateQueries({ queryKey: ['group-requests'] })
      await queryClient.invalidateQueries({ queryKey: ['members'] })
      if (result.group && named) {
        setDone(t('groupRequests.startedFor', { name: result.group.name, leader: named.full_name }))
      } else if (result.group) {
        setDone(t('groupRequests.started', { name: result.group.name }))
        // The group exists now: a failure to refresh who I am must not look like a failed start.
        try {
          setPerson(await fetchMe())
        } catch {
          /* the next page load shows the new group */
        }
      } else {
        setDone(t('groupRequests.asked'))
      }
    },
  })
  const own = (candidates.data ?? []).filter((m) => m.id !== person.id)
  // Someone must lead the group they leave, unless they are alone in it.
  const needsChoice = leads && (candidates.isPending || candidates.isError || own.length > 0)
  return (
    <form
      className="form-grid"
      onSubmit={(event) => {
        event.preventDefault()
        setDone(null)
        const holds = Number(capacity)
        const valid = /^\d+$/.test(capacity.trim()) && holds >= 1 && holds <= 1000
        setCapacityError(valid ? undefined : t('groupRequests.capacityError'))
        const when = checkMeeting(meeting)
        setMeetingError('error' in when ? when.error : undefined)
        const hasArea = area.trim().length >= 2
        if (name.trim().length >= 2 && location.trim() && hasArea && valid && 'meeting' in when) {
          ask.mutate(when.meeting)
        }
      }}
    >
      {done && (
        <Alert kind="success" focus>
          {done}
        </Alert>
      )}
      {ask.error && (
        <Alert kind="error" focus>
          {errorMessage(ask.error, WORDS)}
        </Alert>
      )}
      <TextField
        label={t('groupRequests.name')}
        name="group_name"
        value={name}
        onChange={setName}
        maxLength={200}
      />
      <TextField
        label={t('groupRequests.location')}
        name="location"
        value={location}
        onChange={setLocation}
        maxLength={500}
        hint={t('groupRequests.locationHint')}
      />
      <TextField
        label={t('groupRequests.area')}
        name="area"
        value={area}
        onChange={setArea}
        maxLength={120}
        hint={t('area.hint.new')}
      />
      <MeetingFields value={meeting} onChange={setMeeting} error={meetingError} />
      <TextField
        label={t('groupRequests.capacity')}
        name="capacity"
        value={capacity}
        onChange={setCapacity}
        inputMode="numeric"
        maxLength={4}
        hint={t('groupRequests.capacityHint')}
        error={capacityError}
      />
      {decides && (
        <SelectField
          label={t('groupRequests.leader')}
          name="leader"
          value={leader}
          onChange={setLeader}
          hint={t('groupRequests.leaderHint')}
          options={[
            { value: '', label: t('groupRequests.leaderMe') },
            ...(newLeaders.data ?? []).map((m) => ({
              value: m.id,
              label: m.home_group ? `${m.full_name} · ${m.home_group.name}` : m.full_name,
            })),
          ]}
        />
      )}
      {leads && candidates.isError && (
        <Alert kind="error">
          <p>{errorMessage(candidates.error)}</p>
          <button type="button" className="btn btn-quiet" onClick={() => void candidates.refetch()}>
            {t('common.retry')}
          </button>
        </Alert>
      )}
      {leads && own.length > 0 && (
        <SelectField
          label={t('groupRequests.successor')}
          name="successor"
          value={successor}
          onChange={setSuccessor}
          options={candidateOptions(own, false)}
        />
      )}
      <div className="form-actions span-2">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={
            ask.isPending ||
            name.trim().length < 2 ||
            area.trim().length < 2 ||
            (needsChoice && !successor)
          }
        >
          {decides ? t('groupRequests.submitOwn') : t('groupRequests.submit')}
        </button>
      </div>
    </form>
  )
}

function Requests({ decides }: { decides: boolean }) {
  const [page, setPage] = useState(1)
  const [done, setDone] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['group-requests', page],
    queryFn: () => fetchGroupRequests(page),
    refetchInterval: decides ? 60_000 : false,
  })
  return (
    <QueryBoundary query={list}>
      {(data) => (
        <>
          {done && (
            <Alert kind="success" focus>
              {done}
            </Alert>
          )}
          {data.items.length === 0 ? (
            <p className="muted">{t('groupRequests.none')}</p>
          ) : decides ? (
            <table className="request-table">
              <thead>
                <tr>
                  <th scope="col">{t('groupRequests.col.name')}</th>
                  <th scope="col">{t('groupRequests.col.location')}</th>
                  <th scope="col">{t('groupRequests.col.capacity')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('groupRequests.col.decide')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((request) => (
                  <DecideRow key={request.id} request={request} onDone={setDone} />
                ))}
              </tbody>
            </table>
          ) : (
            <ul className="plain-list">
              {data.items.map((request) => (
                <li key={request.id}>
                  <Row request={request} onDone={setDone} />
                </li>
              ))}
            </ul>
          )}
          <Pager page={page} pageSize={LEADER_PAGE_SIZE} total={data.total} onChange={setPage} />
        </>
      )}
    </QueryBoundary>
  )
}

function Row({ request }: { request: GroupRequest; onDone: (message: string) => void }) {
  return (
    <p>
      <strong>{request.group_name}</strong>
      {request.meeting && <> · {formatMeeting(request.meeting)}</>}
      {request.location && (
        <>
          {' · '}
          <a href={mapLink(request.location)} target="_blank" rel="noreferrer noopener">
            {t('groupRequests.where')}
          </a>
        </>
      )}
      {' · '}
      {t(`groupRequests.state.${request.state}`)}
      {' · '}
      <time dateTime={request.created_at}>{formatDate(request.created_at)}</time>
    </p>
  )
}

/** One person who asks to lead a new group: their name, where it will meet, Approve and Deny. One
 *  who came to lead a group after asking steps down from it first (docs/verification.md). */
function DecideRow({
  request,
  onDone,
}: {
  request: GroupRequest
  onDone: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const leads = request.requester_leads_a_group
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['group-requests'] })
    await queryClient.invalidateQueries({ queryKey: ['members'] })
    await queryClient.invalidateQueries({ queryKey: ['church-groups'] })
  }
  const approve = useMutation({
    mutationFn: () => approveGroupRequest(request.id),
    onSuccess: async (result) => {
      await refresh()
      onDone(t('groupRequests.approved', { name: result.group.name }))
    },
  })
  const deny = useMutation({
    mutationFn: () => declineGroupRequest(request.id),
    onSuccess: async () => {
      await refresh()
      onDone(t('groupRequests.denied', { name: request.requester.name }))
    },
  })
  const busy = approve.isPending || deny.isPending
  const failure = approve.error ?? deny.error
  const name = request.requester.name
  return (
    <>
      <tr>
        <td>{name}</td>
        <td>
          {request.location ? (
            <a href={mapLink(request.location)} target="_blank" rel="noreferrer noopener">
              {placeName(request.location) ?? t('admin.groups.openMap')}
            </a>
          ) : (
            '—'
          )}
          {request.meeting && (
            <>
              <br />
              <small>{formatMeeting(request.meeting)}</small>
            </>
          )}
        </td>
        <td>{request.capacity ?? '—'}</td>
        <td className="request-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || leads}
            aria-label={t('groupRequests.approveName', { name })}
            onClick={() => approve.mutate()}
          >
            {t('groupRequests.approveShort')}
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={busy}
            aria-label={t('groupRequests.denyName', { name })}
            onClick={() => deny.mutate()}
          >
            {t('groupRequests.deny')}
          </button>
        </td>
      </tr>
      {(leads || failure) && (
        <tr className="request-more">
          <td colSpan={4}>
            {failure && (
              <Alert kind="error" focus>
                {errorMessage(failure, WORDS)}
              </Alert>
            )}
            {leads && (
              <p className="muted">
                {t('groupRequests.leadsNow', { name, group: request.requester_group?.name ?? '' })}
              </p>
            )}
          </td>
        </tr>
      )}
    </>
  )
}
