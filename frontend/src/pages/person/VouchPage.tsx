import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'

import { lookupVouchLink, vouchThroughLink } from '../../api/person'
import { usePerson } from '../../auth/AuthContext'
import { t } from '../../i18n'
import { PERSON_HOME } from '../../portals/config'
import { errorMessage, type ErrorWords } from '../../shared/errors'
import { Alert } from '../../shared/ui'
import { usePageTitle } from '../../shared/usePageTitle'
import { isChristian } from '../../shared/statusWord'

/** Where a vouch link needs other words than the shared ones. */
const WORDS: ErrorWords = {
  cannot_vouch_self: 'vouch.page.self',
  already_vouched: 'vouch.page.alreadyGeneric',
  not_found: 'vouch.page.bad',
  rate_limited: 'vouch.page.limit',
  not_admitted: 'vouch.page.notAdmitted',
}

/** The same, once the name of the person asking is known. */
function wordsFor(name: string): ErrorWords {
  return name ? { ...WORDS, already_vouched: 'vouch.page.already' } : WORDS
}

/** The page a vouch link opens: who asks, and one button to vouch. */
export default function VouchPage() {
  usePageTitle(t('vouch.page.title'))
  const { token = '' } = useParams()
  const person = usePerson()
  // Someone with a testimony vouches: a PROVIDER or above, or a searcher marked Christian. A plain
  // searcher need not have one (D-66, D-67).
  const admitted = isChristian(person)
  // The lookup is a POST (the token stays out of the address) and is run once per link. It is
  // not a query, so the token is never part of a cache key.
  const info = useMutation({ mutationFn: lookupVouchLink })
  const lookup = info.mutate
  useEffect(() => {
    if (admitted) lookup(token)
  }, [admitted, token, lookup])
  const queryClient = useQueryClient()
  const vouch = useMutation({
    mutationFn: () => vouchThroughLink(token),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vouches-given'] }),
  })

  if (!admitted) {
    return (
      <Card>
        <Alert kind="info">
          {person.status === 'revoked'
            ? t('revoked.text')
            : person.status === 'searcher'
              ? t('vouch.page.searcher')
              : t('vouch.page.notAdmitted')}
        </Alert>
      </Card>
    )
  }
  if (!info.isError && !info.isSuccess) {
    return (
      <Card>
        <p role="status" className="muted">
          {t('vouch.page.checking')}
        </p>
      </Card>
    )
  }
  if (info.isError) {
    return (
      <Card>
        <Alert kind="error">{errorMessage(info.error, WORDS)}</Alert>
      </Card>
    )
  }
  const data = info.data
  if (vouch.isSuccess) {
    return (
      <Card>
        <Alert kind="success">{t('vouch.page.done', { name: data.applicant_name })}</Alert>
      </Card>
    )
  }
  if (data.already_vouched) {
    return (
      <Card>
        <Alert kind="info">{t('vouch.page.already', { name: data.applicant_name })}</Alert>
      </Card>
    )
  }
  return (
    <Card>
      <p>
        {data.home_group_name
          ? t('vouch.page.text', {
              name: data.applicant_name,
              church: data.church_name,
              group: data.home_group_name,
              goal: t(`vouch.page.goal.${data.requested_status}`),
            })
          : t('vouch.page.textNoGroup', {
              name: data.applicant_name,
              church: data.church_name,
              goal: t(`vouch.page.goal.${data.requested_status}`),
            })}
      </p>
      <p className="hint">{t('vouch.page.warning')}</p>
      {vouch.isError && (
        <Alert kind="error" focus>
          {errorMessage(vouch.error, wordsFor(data.applicant_name), {
            name: data.applicant_name,
          })}
        </Alert>
      )}
      <button
        type="button"
        className="btn btn-primary"
        disabled={vouch.isPending}
        onClick={() => vouch.mutate()}
      >
        {vouch.isPending
          ? t('vouch.page.working')
          : t('vouch.page.submit', { name: data.applicant_name })}
      </button>
    </Card>
  )
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="container">
      <div className="card">
        <h1>{t('vouch.page.title')}</h1>
        {children}
        <p>
          <Link to={PERSON_HOME}>{t('vouch.page.home')}</Link>
        </p>
      </div>
    </div>
  )
}
