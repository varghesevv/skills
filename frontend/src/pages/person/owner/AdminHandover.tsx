import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { askAdminHandover, fetchMyAdminHandover, withdrawAdminHandover } from '../../../api/person'
import type { AdminHandover } from '../../../api/types'
import { usePerson } from '../../../auth/AuthContext'
import { t } from '../../../i18n'
import { errorMessage, type ErrorWords } from '../../../shared/errors'
import {
  SuccessorPicker,
  SuccessorsFailed,
  SuccessorsLoading,
  useSuccessors,
} from '../../../shared/SuccessorPicker'
import { Alert, QueryBoundary, SelectField, TextAreaField } from '../../../shared/ui'
import { usePageTitle } from '../../../shared/usePageTitle'
import { leadsOwnGroup } from '../leads'

const KEY = ['admin-handover', 'mine'] as const

/** Where asking to hand over needs other words than the shared ones. */
export const ADMIN_HANDOVER_WORDS: ErrorWords = {
  admin_handover_open: 'adminHandover.error.open',
  successor_required: 'adminHandover.error.leader',
  successor_not_member: 'adminHandover.error.member',
  invalid_choice: 'adminHandover.error.member',
  request_stale: 'adminHandover.error.stale',
  state_changed: 'adminHandover.error.stale',
  not_open: 'adminHandover.error.decided',
}

/** The role word of what the ADMIN becomes (provider or searcher). */
export const formerWord = (status: string): string => t(`status.${status as 'provider'}`)

/** An ADMIN asks the OWNER to let them hand over, naming the new ADMIN and, if they lead a group
 *  with others in it, its new leader. Nothing changes until the OWNER accepts. */
export default function AdminHandoverPage() {
  usePageTitle(t('adminHandover.title'))
  const isOwner = usePerson().status === 'owner'
  const mine = useQuery({ queryKey: KEY, queryFn: fetchMyAdminHandover, enabled: !isOwner })
  const [notice, setNotice] = useState<string | null>(null)
  return (
    <div className="container">
      <div className="card">
        <h1>{t('adminHandover.title')}</h1>
        <p className="lead">{t('adminHandover.lead')}</p>
        {notice && (
          <Alert kind="success" focus>
            {notice}
          </Alert>
        )}
        {isOwner ? (
          <p className="muted">{t('adminHandover.ownerInstead')}</p>
        ) : (
          <QueryBoundary query={mine}>
            {(data) =>
              data.request ? (
                <Waiting request={data.request} onNotice={setNotice} />
              ) : (
                <Ask onNotice={setNotice} />
              )
            }
          </QueryBoundary>
        )}
      </div>
    </div>
  )
}

/** What a request names, in a short list (for the ADMIN and for the OWNER). */
export function RequestSummary({ request }: { request: AdminHandover }) {
  return (
    <ul className="plain-list">
      <li>{t('adminHandover.summary.admin', { name: request.new_admin.name })}</li>
      {request.successor_leader && (
        <li>{t('adminHandover.summary.leader', { name: request.successor_leader.name })}</li>
      )}
      <li>
        {t('adminHandover.summary.former', {
          name: request.admin.name,
          status: formerWord(request.former_admin_status),
        })}
      </li>
      {request.reason && <li>{t('adminHandover.summary.reason', { reason: request.reason })}</li>}
    </ul>
  )
}

function Waiting({
  request,
  onNotice,
}: {
  request: AdminHandover
  onNotice: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const withdraw = useMutation({
    mutationFn: () => withdrawAdminHandover(request.id),
    onSuccess: async () => {
      onNotice(t('adminHandover.withdrawn'))
      await queryClient.invalidateQueries({ queryKey: KEY })
    },
  })
  return (
    <div>
      <h2>{t('adminHandover.waiting')}</h2>
      <RequestSummary request={request} />
      {withdraw.error && (
        <Alert kind="error" focus>
          {errorMessage(withdraw.error, ADMIN_HANDOVER_WORDS)}
        </Alert>
      )}
      <div className="form-actions">
        <button
          type="button"
          className="btn btn-quiet"
          disabled={withdraw.isPending}
          onClick={() => withdraw.mutate()}
        >
          {t('adminHandover.withdraw')}
        </button>
      </div>
    </div>
  )
}

function Ask({ onNotice }: { onNotice: (message: string) => void }) {
  const person = usePerson()
  const queryClient = useQueryClient()
  const [admin, setAdmin] = useState('')
  const [leader, setLeader] = useState('')
  const [former, setFormer] = useState<'provider' | 'searcher'>('provider')
  const [reason, setReason] = useState('')
  const leads = leadsOwnGroup(person)
  const admins = useSuccessors({ scope: { church: person.church.id }, leaveOut: person.id })
  const leaders = useSuccessors({
    scope: { group: person.home_group?.id },
    leaveOut: person.id,
    enabled: leads,
  })
  const ask = useMutation({
    mutationFn: () =>
      askAdminHandover({
        new_admin_id: admin,
        ...(leads && leader ? { successor_leader_id: leader } : {}),
        former_admin_status: former,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      }),
    onSuccess: async () => {
      onNotice(t('adminHandover.sent'))
      await queryClient.invalidateQueries({ queryKey: KEY })
    },
  })
  const loading = admins.query.isPending || (leads && leaders.query.isPending)
  const failed = [admins.query, ...(leads ? [leaders.query] : [])].find((q) => q.isError)
  const needsLeader = leads && leaders.choices.length > 0
  const ready = !!admin && (!needsLeader || !!leader) && !ask.isPending

  if (loading) return <SuccessorsLoading />
  if (failed) {
    return (
      <SuccessorsFailed
        error={failed.error}
        onRetry={() => {
          void admins.query.refetch()
          if (leads) void leaders.query.refetch()
        }}
      />
    )
  }
  if (admins.choices.length === 0) return <p className="muted">{t('adminHandover.alone')}</p>
  return (
    <form
      className="form-grid"
      aria-label={t('adminHandover.title')}
      onSubmit={(event) => {
        event.preventDefault()
        if (ready) ask.mutate()
      }}
    >
      {ask.error && (
        <Alert kind="error" focus>
          {errorMessage(ask.error, ADMIN_HANDOVER_WORDS)}
        </Alert>
      )}
      <SuccessorPicker
        successors={admins}
        label={t('adminHandover.newAdmin')}
        name="new-admin"
        value={admin}
        onChange={setAdmin}
        choose={t('handover.choose')}
        more="handover.more"
        wide
        status
        noteAfter
      />
      {leads && (
        <SuccessorPicker
          successors={leaders}
          label={t('adminHandover.newLeader')}
          name="new-leader"
          value={leader}
          onChange={setLeader}
          choose={t('handover.choose')}
          more="handover.more"
          nobody={<p className="hint span-2">{t('adminHandover.leaderAlone')}</p>}
          wide
          status
          noteAfter
        />
      )}
      <SelectField
        label={t('adminHandover.former')}
        name="former"
        value={former}
        onChange={(value) => setFormer(value as 'provider' | 'searcher')}
        options={[
          { value: 'provider', label: t('admin.groups.former.provider') },
          { value: 'searcher', label: t('admin.groups.former.searcher') },
        ]}
      />
      <TextAreaField
        className="span-2"
        label={t('adminHandover.reason')}
        name="reason"
        value={reason}
        onChange={setReason}
        maxLength={500}
        rows={3}
      />
      <div className="form-actions span-2">
        <button type="submit" className="btn btn-primary" disabled={!ready}>
          {t('adminHandover.submit')}
        </button>
      </div>
    </form>
  )
}
