import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useContext, useState } from 'react'

import {
  FEEDBACK_PAGE_SIZE,
  FEEDBACK_STATUSES,
  listFeedback,
  markFeedback,
  type FeedbackRead,
  type FeedbackStatus,
} from '../../../api/feedback'
import { t } from '../../../i18n'
import { formatDateTime } from '../../../shared/dates'
import { errorMessage } from '../../../shared/errors'
import { Alert, Pager, QueryBoundary, SelectField } from '../../../shared/ui'
import { EmbeddedContext, usePageTitle } from '../../../shared/usePageTitle'

/** What members said about the site, for the OWNER (D-65): newest first, with who sent it and
 *  from where. Marking one planned, done or won't do tells the sender. */
export default function FeedbackPage() {
  usePageTitle(t('ownerFeedback.title'))
  const embedded = useContext(EmbeddedContext)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<FeedbackStatus | ''>('new')
  const list = useQuery({
    queryKey: ['owner-feedback', page, status],
    queryFn: () => listFeedback(page, status),
  })
  return (
    <div className="container">
      <div className="card">
        <h1>{t('ownerFeedback.title')}</h1>
        {!embedded && <p className="lead">{t('ownerFeedback.lead')}</p>}
        <SelectField
          className="feedback-filter"
          label={t('ownerFeedback.show')}
          name="status"
          value={status}
          onChange={(value) => {
            setStatus(value as FeedbackStatus | '')
            setPage(1)
          }}
          options={[
            ...FEEDBACK_STATUSES.map((value) => ({
              value,
              label: t(`feedback.status.${value}`),
            })),
            { value: '', label: t('ownerFeedback.all') },
          ]}
        />
        <QueryBoundary query={list}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="muted">{t('ownerFeedback.none')}</p>
            ) : (
              <>
                <ul className="plain-list feedback-list">
                  {data.items.map((item) => (
                    <FeedbackRow key={item.id} item={item} />
                  ))}
                </ul>
                <Pager
                  page={page}
                  pageSize={FEEDBACK_PAGE_SIZE}
                  total={data.total}
                  onChange={setPage}
                />
              </>
            )
          }
        </QueryBoundary>
      </div>
    </div>
  )
}

function FeedbackRow({ item }: { item: FeedbackRead }) {
  const queryClient = useQueryClient()
  const mark = useMutation({
    mutationFn: (status: FeedbackStatus) => markFeedback(item.id, status),
    onSuccess: () => void queryClient.invalidateQueries(),
  })
  return (
    <li>
      <p className="feedback-meta">
        <span className={`feedback-kind feedback-kind-${item.kind}`}>
          {t(`feedback.kind.${item.kind}`)}
        </span>{' '}
        {t('ownerFeedback.from', {
          name: item.person.name || t('views.noName'),
          church: item.church.name,
        })}{' '}
        · <time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time>
        {item.page && <> · {t('ownerFeedback.onPage', { page: item.page })}</>}
      </p>
      <p className="feedback-text">{item.text}</p>
      {mark.isError && <Alert kind="error">{errorMessage(mark.error)}</Alert>}
      <SelectField
        className="feedback-mark"
        label={t('ownerFeedback.mark')}
        name={`status-${item.id}`}
        value={item.status}
        onChange={(value) => mark.mutate(value as FeedbackStatus)}
        options={FEEDBACK_STATUSES.map((value) => ({
          value,
          label: t(`feedback.status.${value}`),
        }))}
      />
    </li>
  )
}
