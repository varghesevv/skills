import { useQuery } from '@tanstack/react-query'

import { fetchVouchesReceived } from '../../api/person'
import { t } from '../../i18n'
import { formatDateTime } from '../../shared/dates'
import { QueryBoundary } from '../../shared/ui'
import { usePageTitle } from '../../shared/usePageTitle'

/** Who vouched for me, from the Vouches icon in the top bar. One that no longer counts says so. */
export default function VouchesReceived() {
  usePageTitle(t('vouch.received.title'))
  const received = useQuery({
    queryKey: ['vouches-received'],
    queryFn: fetchVouchesReceived,
    refetchInterval: 60_000,
  })
  return (
    <div className="container">
      <section className="card" aria-labelledby="vouch-received-title">
        <h1 id="vouch-received-title">{t('vouch.received.title')}</h1>
        <QueryBoundary query={received}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="muted">{t('vouch.received.none')}</p>
            ) : (
              <ul className="plain-list">
                {data.items.map((vouch) => (
                  <li key={vouch.id}>
                    {t('vouch.received.from', {
                      name: vouch.voucher_name,
                      church: vouch.church_name,
                    })}
                    {' · '}
                    <time dateTime={vouch.created_at}>{formatDateTime(vouch.created_at)}</time>
                    {!vouch.live && <> · {t('vouch.received.notCounting')}</>}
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
