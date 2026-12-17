import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { fetchAppConfig } from '../api/app'
import { fetchTrustConditions } from '../api/setup'
import { t, type StringKey } from '../i18n'
import { QueryBoundary } from '../shared/ui'
import { applyTerms } from '../terminology/terms'
import TrustTree from './TrustTree'

/** The rules of each role, from docs/verification.md, in plain words. */
const ROLES: { title: StringKey; rules: StringKey[] }[] = [
  {
    title: 'trustModel.everyone.title',
    rules: [
      'trustModel.everyone.1',
      'trustModel.everyone.2',
      'trustModel.everyone.3',
      'trustModel.everyone.4',
      'trustModel.everyone.5',
    ],
  },
  {
    title: 'trustModel.searcher.title',
    rules: ['trustModel.searcher.1', 'trustModel.searcher.2', 'trustModel.searcher.3'],
  },
  {
    title: 'trustModel.provider.title',
    rules: ['trustModel.provider.1', 'trustModel.provider.2', 'trustModel.provider.3'],
  },
  {
    title: 'trustModel.leader.title',
    rules: [
      'trustModel.leader.1',
      'trustModel.leader.2',
      'trustModel.leader.3',
      'trustModel.leader.4',
    ],
  },
  {
    title: 'trustModel.admin.title',
    rules: ['trustModel.admin.1', 'trustModel.admin.2', 'trustModel.admin.3'],
  },
  {
    title: 'trustModel.owner.title',
    rules: ['trustModel.owner.1', 'trustModel.owner.2'],
  },
]

/** The Trust model panel under the toolbar: the trust tree, the OWNER's conditions, then the rules of each role.
 *  It takes the focus when it opens, and Escape or Close puts it away. */
export default function TrustModel({ onClose }: { onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const conditions = useQuery({
    queryKey: ['trust-model', 'conditions'],
    queryFn: fetchTrustConditions,
    staleTime: Infinity,
  })
  // The opening line may come from initial.json (`mission-statement`); else the app's own.
  const appConfig = useQuery({
    queryKey: ['app-config'],
    queryFn: fetchAppConfig,
    staleTime: 300_000,
  })
  const mission = appConfig.data?.mission_statement
  useEffect(() => heading.current?.focus(), [])

  return (
    <main
      id="main"
      tabIndex={-1}
      className="trust-model"
      aria-labelledby="trust-model-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <div className="trust-model-inner">
        <div className="trust-model-head">
          <h2 id="trust-model-title" ref={heading} tabIndex={-1}>
            {t('trustModel.title')}
          </h2>
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            {t('trustModel.close')}
          </button>
        </div>
        <p className="lead">{mission ? applyTerms(mission) : t('trustModel.lead')}</p>

        <TrustTree />

        <section className="card trust-model-card" aria-labelledby="trust-model-conditions">
          <h3 id="trust-model-conditions">{t('trustModel.conditions.title')}</h3>
          <QueryBoundary query={conditions}>
            {(data) =>
              data.items.length === 0 ? (
                <p className="muted">{t('trustModel.conditions.none')}</p>
              ) : (
                <>
                  <h4>{t('trustModel.conditions.searcher')}</h4>
                  <ol className="trust-model-conditions">
                    {data.items
                      .filter((c) => c.applies_to === 'searcher')
                      .map((c) => (
                        <li key={c.position}>{c.wording}</li>
                      ))}
                  </ol>
                  {data.items.some((c) => c.applies_to === 'provider') && (
                    <>
                      <h4>{t('trustModel.conditions.provider')}</h4>
                      <ol className="trust-model-conditions">
                        {data.items
                          .filter((c) => c.applies_to === 'provider')
                          .map((c) => (
                            <li key={c.position}>{c.wording}</li>
                          ))}
                      </ol>
                    </>
                  )}
                </>
              )
            }
          </QueryBoundary>
          <p>{t('trustModel.conditions.lead')}</p>
        </section>

        <h3>{t('trustModel.roles.title')}</h3>
        <div className="trust-model-roles">
          {ROLES.map((role) => (
            <section key={role.title} className="card trust-model-card" aria-label={t(role.title)}>
              <h4>{t(role.title)}</h4>
              <ul>
                {role.rules.map((rule) => (
                  <li key={rule}>{t(rule)}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </main>
  )
}
