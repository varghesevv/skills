import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useContext, useState } from 'react'

import { fetchPlacements, LEADER_PAGE_SIZE, takeIntoMyGroup } from '../../../api/person'
import { t } from '../../../i18n'
import { formatDate } from '../../../shared/dates'
import { errorMessage } from '../../../shared/errors'
import { Alert, Pager, QueryBoundary } from '../../../shared/ui'
import { EmbeddedContext, usePageTitle } from '../../../shared/usePageTitle'

/**
 * People in the church who joined without choosing a group, for every leader of a group in it.
 * The first leader to take someone into their group wins: they then appear among that group's
 * applicants, and leave everyone's list here.
 */
export default function Placements() {
  usePageTitle(t('placements.title'))
  const embedded = useContext(EmbeddedContext)
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [done, setDone] = useState<string | null>(null)
  const list = useQuery({
    queryKey: ['placements', page],
    queryFn: () => fetchPlacements(page),
    refetchInterval: 60_000,
  })
  const take = useMutation({
    mutationFn: ({ id }: { id: string; name: string }) => takeIntoMyGroup(id),
    onSuccess: async (_, { name }) => {
      setDone(t('placements.taken', { name }))
      await queryClient.invalidateQueries({ queryKey: ['placements'] })
      await queryClient.invalidateQueries({ queryKey: ['applicants'] })
      await queryClient.invalidateQueries({ queryKey: ['to-do'] })
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: ['placements'] }),
  })
  return (
    <div className="container">
      <div className="card">
        <h1>{t('placements.title')}</h1>
        {!embedded && <p className="lead">{t('placements.lead')}</p>}
        {done && <Alert kind="success">{done}</Alert>}
        {take.error && (
          <Alert kind="error" focus>
            {errorMessage(take.error)}
          </Alert>
        )}
        <QueryBoundary query={list}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="muted">{t('placements.none')}</p>
            ) : (
              <>
                <ul className="plain-list">
                  {data.items.map((row) => (
                    <li key={row.id}>
                      <h2>{row.full_name}</h2>
                      <p>
                        {t('placements.area', { area: row.area })}
                        {' · '}
                        {t('leader.applicant.goal', {
                          goal: t(`vouch.page.goal.${row.requested_status ?? 'searcher'}`),
                        })}
                        {' · '}
                        {t('leader.applicant.applied', { date: formatDate(row.created_at) })}
                      </p>
                      {row.introduction && (
                        <blockquote
                          className="introduction"
                          aria-label={t('leader.introduction', { name: row.full_name })}
                        >
                          {row.introduction}
                        </blockquote>
                      )}
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={take.isPending}
                        onClick={() => {
                          setDone(null)
                          take.mutate({ id: row.id, name: row.full_name })
                        }}
                      >
                        {t('placements.take', { name: row.full_name })}
                      </button>
                    </li>
                  ))}
                </ul>
                <Pager
                  page={page}
                  pageSize={LEADER_PAGE_SIZE}
                  total={data.total}
                  onChange={(next) => {
                    setDone(null)
                    setPage(next)
                  }}
                />
              </>
            )
          }
        </QueryBoundary>
      </div>
    </div>
  )
}
