import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'

import { FEEDBACK_KINDS, listMyFeedback, sendFeedback, type FeedbackKind } from '../../api/feedback'
import { t } from '../../i18n'
import { formatDateTime } from '../../shared/dates'
import { errorMessage } from '../../shared/errors'
import { previousPage } from '../../shared/lastPage'
import { Alert, QueryBoundary, SelectField, TextAreaField } from '../../shared/ui'
import { usePageTitle } from '../../shared/usePageTitle'

const MAX = 2000

/** A member tells the OWNER about a bug, a missing feature or an idea (D-65), and sees what
 *  became of what they sent. The page they came from goes with it. */
export default function SendFeedback() {
  usePageTitle(t('feedback.title'))
  const queryClient = useQueryClient()
  const [page] = useState(() => previousPage() || null)
  const [kind, setKind] = useState<FeedbackKind>('bug')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const mine = useQuery({ queryKey: ['my-feedback'], queryFn: listMyFeedback })
  const send = useMutation({
    mutationFn: () => sendFeedback({ kind, text: text.trim(), page }),
    onSuccess: () => {
      setText('')
      setSent(true)
      void queryClient.invalidateQueries({ queryKey: ['my-feedback'] })
    },
    onError: (e) => setError(errorMessage(e)),
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSent(false)
    if (text.trim().length < 3) {
      setError(t('feedback.tooShort'))
      return
    }
    setError(null)
    send.mutate()
  }

  return (
    <div className="container">
      <h1>{t('feedback.title')}</h1>
      <p className="lead">{t('feedback.lead')}</p>
      <form onSubmit={onSubmit} noValidate className="card form-grid">
        {sent && (
          <Alert kind="success" focus>
            {t('feedback.sent')}
          </Alert>
        )}
        <SelectField
          label={t('feedback.kind')}
          name="kind"
          value={kind}
          onChange={(value) => setKind(value as FeedbackKind)}
          options={FEEDBACK_KINDS.map((value) => ({
            value,
            label: t(`feedback.kind.${value}`),
          }))}
        />
        <TextAreaField
          label={t(`feedback.text.${kind}`)}
          name="text"
          rows={6}
          maxLength={MAX}
          value={text}
          onChange={(value) => {
            setSent(false)
            setError(null)
            setText(value)
          }}
          error={error ?? undefined}
          hint={t('feedback.count', { count: text.length, max: MAX })}
        />
        {page && <p className="field-hint">{t('feedback.page', { page })}</p>}
        <button type="submit" className="btn btn-primary" disabled={send.isPending}>
          {send.isPending ? t('feedback.sending') : t('feedback.send')}
        </button>
      </form>
      <section className="card" aria-labelledby="my-feedback">
        <h2 id="my-feedback">{t('feedback.mine')}</h2>
        <QueryBoundary query={mine}>
          {(items) =>
            items.length === 0 ? (
              <p className="muted">{t('feedback.mineNone')}</p>
            ) : (
              <ul className="plain-list feedback-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <p className="feedback-meta">
                      <span className={`feedback-status feedback-status-${item.status}`}>
                        {t(`feedback.status.${item.status}`)}
                      </span>{' '}
                      {t(`feedback.kind.${item.kind}`)} ·{' '}
                      <time dateTime={item.created_at}>{formatDateTime(item.created_at)}</time>
                    </p>
                    <p className="feedback-text">{item.text}</p>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryBoundary>
      </section>
    </div>
  )
}
