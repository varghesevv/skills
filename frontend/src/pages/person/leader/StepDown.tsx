import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useContext, useState } from 'react'

import {
  appointSuccessor,
  askToStepDown,
  declineStepDown,
  fetchMyStepDown,
  fetchStepDowns,
  withdrawStepDown,
} from '../../../api/person'
import type { MemberRow, StepDown } from '../../../api/types'
import { t } from '../../../i18n'
import { formatDate } from '../../../shared/dates'
import { errorMessage, type ErrorWords } from '../../../shared/errors'
import {
  CutNote,
  SuccessorsFailed,
  SuccessorsLoading,
  useSuccessors,
} from '../../../shared/SuccessorPicker'
import { Alert, QueryBoundary, SelectField } from '../../../shared/ui'
import { EmbeddedContext, usePageTitle } from '../../../shared/usePageTitle'
import { statusWord } from '../../../shared/statusWord'

const MINE = ['step-down', 'mine'] as const
const OPEN = ['step-down', 'open'] as const

/** Where a step-down request needs other words than the shared ones. */
const WORDS: ErrorWords = {
  step_down_open: 'stepDown.error.open',
  not_open: 'stepDown.error.decided',
  request_stale: 'stepDown.error.stale',
  successor_not_member: 'stepDown.error.successor',
}

/** A group leader (a VERIFIER) asks the ADMIN to appoint who leads their group from now on, and
 *  keeps leading until it is decided (docs/verification.md, "Succession", point 5). */
export function StepDownPanel() {
  const queryClient = useQueryClient()
  const mine = useQuery({ queryKey: MINE, queryFn: fetchMyStepDown })
  const [reason, setReason] = useState('')
  const [asking, setAsking] = useState(false)
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['step-down'] })
  const ask = useMutation({
    mutationFn: () => askToStepDown(reason),
    onSuccess: async () => {
      setReason('')
      setAsking(false)
      await refresh()
    },
  })
  const withdraw = useMutation({
    mutationFn: (id: string) => withdrawStepDown(id),
    onSuccess: refresh,
  })
  const failure = ask.error ?? withdraw.error
  return (
    <section className="group-step-down" aria-labelledby="step-down">
      <h3 id="step-down">{t('stepDown.title')}</h3>
      {failure && (
        <Alert kind="error" focus>
          {errorMessage(failure, WORDS)}
        </Alert>
      )}
      <QueryBoundary query={mine}>
        {(data) =>
          data.request ? (
            <>
              <p>{t('stepDown.waiting', { date: formatDate(data.request.created_at) })}</p>
              <button
                type="button"
                className="btn btn-quiet"
                disabled={withdraw.isPending}
                onClick={() => withdraw.mutate(data.request!.id)}
              >
                {t('stepDown.withdraw')}
              </button>
            </>
          ) : asking ? (
            <form
              className="form-grid"
              onSubmit={(event) => {
                event.preventDefault()
                ask.mutate()
              }}
            >
              <label className="field span-2">
                <span className="field-label">{t('stepDown.reason')}</span>
                <textarea
                  maxLength={500}
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
                <span className="hint">{t('stepDown.reasonHint')}</span>
              </label>
              <div className="form-actions span-2">
                <button type="submit" className="btn btn-primary" disabled={ask.isPending}>
                  {t('stepDown.ask')}
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setAsking(false)}>
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          ) : (
            <>
              <p className="muted">{t('stepDown.explain')}</p>
              <button type="button" className="btn btn-quiet" onClick={() => setAsking(true)}>
                {t('stepDown.start')}
              </button>
            </>
          )
        }
      </QueryBoundary>
    </section>
  )
}

/** The ADMIN (or the OWNER) decides the leaders' requests to step down: appoint who leads the
 *  group from now on, or decline. */
export default function StepDownRequests() {
  usePageTitle(t('stepDowns.title'))
  // In a panel of a tab, the sentence that explains the screen is behind the info icon instead.
  const embedded = useContext(EmbeddedContext)
  const list = useQuery({ queryKey: OPEN, queryFn: fetchStepDowns, refetchInterval: 60_000 })
  const [notice, setNotice] = useState<string | null>(null)
  return (
    <div className="container">
      <div className="card">
        <h1>{t('stepDowns.title')}</h1>
        {!embedded && <p className="lead">{t('stepDowns.lead')}</p>}
        {notice && (
          <Alert kind="success" focus>
            {notice}
          </Alert>
        )}
        <QueryBoundary query={list}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="muted">{t('stepDowns.none')}</p>
            ) : (
              <ul className="plain-list stack">
                {data.items.map((request) => (
                  <li key={request.id}>
                    <Decide request={request} onNotice={setNotice} />
                  </li>
                ))}
              </ul>
            )
          }
        </QueryBoundary>
      </div>
    </div>
  )
}

/** Who may lead the group: a member of it, or a searcher or provider of another group of the
 *  church, who moves in. The server decides in the end. */
function mayLead(member: MemberRow, request: StepDown) {
  if (member.id === request.leader.id) return false
  if (member.home_group?.id === request.group.id) return true
  return member.status === 'searcher' || member.status === 'provider'
}

function Decide({ request, onNotice }: { request: StepDown; onNotice: (message: string) => void }) {
  const queryClient = useQueryClient()
  const [successor, setSuccessor] = useState('')
  const [former, setFormer] = useState<'provider' | 'searcher'>('provider')
  const successors = useSuccessors({ scope: { church: request.church.id } })
  const choices = successors.choices.filter((m) => mayLead(m, request))
  const done = async (message: string) => {
    onNotice(message)
    // Statuses and groups changed: the members lists and the request list load again.
    await queryClient.invalidateQueries()
  }
  const appoint = useMutation({
    mutationFn: () => appointSuccessor(request.id, successor, former),
    onSuccess: () => {
      const chosen = choices.find((m) => m.id === successor)
      return done(
        t('stepDowns.appointed', { name: chosen?.full_name ?? '', group: request.group.name }),
      )
    },
  })
  const decline = useMutation({
    mutationFn: () => declineStepDown(request.id),
    onSuccess: () => done(t('stepDowns.declined', { name: request.leader.name })),
  })
  const busy = appoint.isPending || decline.isPending
  const failure = appoint.error ?? decline.error
  const options = [
    { value: '', label: t('stepDowns.choose') },
    ...choices.map((m) => ({
      value: m.id,
      label: [m.full_name, statusWord(m), m.home_group?.name].filter(Boolean).join(' · '),
    })),
  ]
  return (
    <section aria-label={request.leader.name}>
      <h2>{t('stepDowns.item', { name: request.leader.name, group: request.group.name })}</h2>
      <p className="muted">
        <time dateTime={request.created_at}>{formatDate(request.created_at)}</time>
      </p>
      {request.reason && <p>“{request.reason}”</p>}
      {failure && (
        <Alert kind="error" focus>
          {errorMessage(failure, WORDS)}
        </Alert>
      )}
      {successors.query.isPending && <SuccessorsLoading />}
      {successors.query.isError && (
        <SuccessorsFailed
          error={successors.query.error}
          onRetry={() => void successors.query.refetch()}
        />
      )}
      <div className="form-grid">
        <CutNote data={successors.query.data} more="stepDowns.more" wide />
        <SelectField
          label={t('stepDowns.successor', { group: request.group.name })}
          name={`successor-${request.id}`}
          value={successor}
          onChange={setSuccessor}
          options={options}
        />
        <SelectField
          label={t('stepDowns.former', { name: request.leader.name })}
          name={`former-${request.id}`}
          value={former}
          onChange={(value) => setFormer(value as 'provider' | 'searcher')}
          options={[
            { value: 'provider', label: t('status.provider') },
            { value: 'searcher', label: t('status.searcher') },
          ]}
        />
      </div>
      <p className="hint">{t('stepDowns.hint')}</p>
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || !successor}
          onClick={() => appoint.mutate()}
        >
          {t('stepDowns.appoint')}
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={busy}
          onClick={() => decline.mutate()}
        >
          {t('stepDowns.decline')}
        </button>
      </div>
    </section>
  )
}
