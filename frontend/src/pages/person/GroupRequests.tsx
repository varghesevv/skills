import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useContext, useState } from 'react'
import { Navigate } from 'react-router-dom'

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
import { PERSON_HOME } from '../../portals/config'
import { formatDate } from '../../shared/dates'
import { mapLink, placeName } from '../../shared/googleMap'
import { errorMessage, type ErrorWords } from '../../shared/errors'
import { Alert, Pager, QueryBoundary, SelectField, TextField } from '../../shared/ui'
import { EmbeddedContext, usePageTitle } from '../../shared/usePageTitle'
import { leadsOwnGroup } from './leads'

/** Offered when asking for a group; the requester may change it (1 to 1000). */
const DEFAULT_CAPACITY = '10'

/** Where a request needs other words than the shared ones. */
const WORDS: ErrorWords = {
  group_name_taken: 'groupRequests.error.taken',
  request_open: 'groupRequests.error.open',
  successor_required: 'groupRequests.error.successor',
  not_open: 'groupRequests.error.decided',
  requester_unavailable: 'groupRequests.error.gone',
}

/** Start a home group: a member asks, and the ADMIN of the church (or the OWNER) decides. An ADMIN
 *  or the OWNER start one at once. Whoever leads a group now says who leads it from now on. */
export default function GroupRequests() {
  const person = usePerson()
  const embedded = useContext(EmbeddedContext)
  usePageTitle(t('groupRequests.title'))
  if (person.status === 'pending' || person.status === 'revoked') {
    return <Navigate to={PERSON_HOME} replace />
  }
  const decides = person.status === 'admin' || person.status === 'owner'
  if (decides && embedded) {
    // On the Admin page: just the people who ask to lead a new group, to approve or deny.
    return <Requests decides />
  }
  return (
    <div className="container">
      <div className="card">
        <h1>{t('groupRequests.title')}</h1>
        <p className="lead">{decides ? t('groupRequests.leadOwn') : t('groupRequests.lead')}</p>
        <AskForm decides={decides} />
      </div>
      <div className="card">
        <h2>{decides ? t('groupRequests.open') : t('groupRequests.yours')}</h2>
        <Requests decides={decides} />
      </div>
    </div>
  )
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
  const [capacity, setCapacity] = useState(DEFAULT_CAPACITY)
  const [capacityError, setCapacityError] = useState<string | undefined>()
  const [successor, setSuccessor] = useState('')
  const [done, setDone] = useState<string | null>(null)
  // The group they lead: an ADMIN or the OWNER may belong to a group someone else leads.
  const leads = decides && leadsOwnGroup(person)
  const candidates = useCandidates(leads, person.home_group?.id)
  const ask = useMutation({
    mutationFn: () =>
      askForGroup(
        name.trim(),
        location.trim(),
        Number(capacity),
        leads && successor ? successor : undefined,
      ),
    onSuccess: async (result) => {
      setName('')
      setLocation('')
      setCapacity(DEFAULT_CAPACITY)
      setSuccessor('')
      await queryClient.invalidateQueries({ queryKey: ['group-requests'] })
      await queryClient.invalidateQueries({ queryKey: ['members'] })
      if (result.group) {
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
        if (name.trim().length >= 2 && location.trim() && valid) ask.mutate()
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
        label={t('groupRequests.capacity')}
        name="capacity"
        value={capacity}
        onChange={setCapacity}
        inputMode="numeric"
        maxLength={4}
        hint={t('groupRequests.capacityHint')}
        error={capacityError}
      />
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
          disabled={ask.isPending || name.trim().length < 2 || (needsChoice && !successor)}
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

/** One person who asks to lead a new group: their name, where it will meet, Approve and Deny. When
 *  they lead a group now, someone must take it over first (docs/verification.md). */
function DecideRow({
  request,
  onDone,
}: {
  request: GroupRequest
  onDone: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const [successor, setSuccessor] = useState('')
  const candidates = useCandidates(request.requester_leads_a_group, request.requester_group?.id)
  // Someone must take over the group the requester leaves, unless they are its only member.
  const others = (candidates.data ?? []).filter((m) => m.id !== request.requester.id)
  const needsChoice =
    request.requester_leads_a_group &&
    (candidates.isPending || candidates.isError || others.length > 0)
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['group-requests'] })
    await queryClient.invalidateQueries({ queryKey: ['members'] })
    await queryClient.invalidateQueries({ queryKey: ['church-groups'] })
  }
  const approve = useMutation({
    mutationFn: () => approveGroupRequest(request.id, successor || undefined),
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
        </td>
        <td>{request.capacity ?? '—'}</td>
        <td className="request-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || (needsChoice && !successor)}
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
      {(request.requester_leads_a_group || failure) && (
        <tr className="request-more">
          <td colSpan={4}>
            {failure && (
              <Alert kind="error" focus>
                {errorMessage(failure, WORDS)}
              </Alert>
            )}
            {request.requester_leads_a_group && candidates.isError && (
              <Alert kind="error">
                <p>{errorMessage(candidates.error)}</p>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => void candidates.refetch()}
                >
                  {t('common.retry')}
                </button>
              </Alert>
            )}
            {request.requester_leads_a_group && (
              <SelectField
                label={t('groupRequests.successorOf', { name })}
                name={`successor-${request.id}`}
                value={successor}
                onChange={setSuccessor}
                options={candidateOptions(others, candidates.isSuccess && others.length === 0)}
              />
            )}
          </td>
        </tr>
      )}
    </>
  )
}
