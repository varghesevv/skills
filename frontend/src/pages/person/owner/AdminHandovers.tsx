import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useContext, useState } from 'react'

import { acceptAdminHandover, declineAdminHandover, fetchAdminHandovers } from '../../../api/person'
import type { AdminHandover } from '../../../api/types'
import { t } from '../../../i18n'
import { Confirm, useReturnFocus } from '../../../shared/Confirm'
import { formatDateTime } from '../../../shared/dates'
import { errorMessage } from '../../../shared/errors'
import { Alert, QueryBoundary } from '../../../shared/ui'
import { EmbeddedContext, usePageTitle } from '../../../shared/usePageTitle'
import { ADMIN_HANDOVER_WORDS, RequestSummary } from './AdminHandover'

const KEY = ['admin-handover', 'open'] as const

/** The OWNER decides the ADMINs' requests to hand over: accept (every appointment happens in one
 *  step) or decline (nothing changes). */
export default function AdminHandoversPage() {
  usePageTitle(t('adminHandovers.title'))
  // In a panel of a tab, the sentence that explains the screen is behind the info icon instead.
  const embedded = useContext(EmbeddedContext)
  const list = useQuery({ queryKey: KEY, queryFn: fetchAdminHandovers })
  const [notice, setNotice] = useState<string | null>(null)
  return (
    <div className="container">
      <div className="card">
        <h1>{t('adminHandovers.title')}</h1>
        {!embedded && <p className="lead">{t('adminHandovers.lead')}</p>}
        {notice && (
          <Alert kind="success" focus>
            {notice}
          </Alert>
        )}
        <QueryBoundary query={list}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="muted">{t('adminHandovers.none')}</p>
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

function Decide({
  request,
  onNotice,
}: {
  request: AdminHandover
  onNotice: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const acceptButton = useReturnFocus<HTMLButtonElement>(confirming)
  const done = async (message: string) => {
    onNotice(message)
    // Statuses and churches changed: the members lists and the request list load again.
    await queryClient.invalidateQueries()
  }
  const accept = useMutation({
    mutationFn: () => acceptAdminHandover(request.id),
    onSuccess: () =>
      done(
        t('adminHandovers.accepted', {
          name: request.new_admin.name,
          church: request.church.name,
        }),
      ),
  })
  const decline = useMutation({
    mutationFn: () => declineAdminHandover(request.id),
    onSuccess: () => done(t('adminHandovers.declined', { name: request.admin.name })),
  })
  const busy = accept.isPending || decline.isPending
  const failure = accept.error ?? decline.error
  return (
    <section aria-label={request.admin.name}>
      <h2>{t('adminHandovers.item', { name: request.admin.name, church: request.church.name })}</h2>
      <p className="muted">
        <time dateTime={request.created_at}>{formatDateTime(request.created_at)}</time>
      </p>
      <RequestSummary request={request} />
      {failure && (
        <Alert kind="error" focus>
          {errorMessage(failure, ADMIN_HANDOVER_WORDS)}
        </Alert>
      )}
      {!confirming ? (
        <div className="form-actions">
          <button
            ref={acceptButton}
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => setConfirming(true)}
          >
            {t('adminHandovers.accept')}
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={busy}
            onClick={() => decline.mutate()}
          >
            {t('adminHandovers.decline')}
          </button>
        </div>
      ) : (
        <Confirm
          label={t('adminHandovers.accept')}
          warning={t('adminHandovers.acceptWarning', {
            name: request.admin.name,
            successor: request.new_admin.name,
          })}
          confirmLabel={t('adminHandovers.acceptConfirm')}
          busy={busy}
          onConfirm={() => accept.mutate()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  )
}
