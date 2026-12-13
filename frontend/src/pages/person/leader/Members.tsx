import { useQuery } from '@tanstack/react-query'
import { useContext, useState } from 'react'
import { Link } from 'react-router-dom'

import { fetchMembers, LEADER_PAGE_SIZE } from '../../../api/person'
import { t } from '../../../i18n'
import { LEADER_PERSON } from '../../../portals/config'
import { usePerson } from '../../../auth/AuthContext'
import { Pager, QueryBoundary } from '../../../shared/ui'
import { usePageTitle } from '../../../shared/usePageTitle'
import { ListScopeContext, useListGroupId } from './scope'

const FILTERS = ['searcher', 'provider', 'verifier', 'admin', 'owner'] as const
type Filter = (typeof FILTERS)[number]

/** The admitted people in the leader's scope, by name; no numbers in the list. */
export default function Members() {
  usePageTitle(t('leader.members.title'))
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<Filter | ''>('')
  const groupId = useListGroupId()
  const person = usePerson()
  const leaderTab = useContext(ListScopeContext) === 'group'
  const list = useQuery({
    queryKey: ['members', page, status, groupId ?? ''],
    queryFn: () => fetchMembers(page, status || undefined, groupId),
  })
  // On the Leader tab everyone is in the leader's own group, so the group says nothing.
  const showGroup = !groupId && !(leaderTab || person.status === 'verifier')
  return (
    <div className="container">
      <div className="card">
        <h1>{t('leader.members.title')}</h1>
        <div className="segmented" role="group" aria-label={t('leader.members.filter')}>
          {(['', ...FILTERS] as const).map((value) => (
            <button
              key={value || 'all'}
              type="button"
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value)
                setPage(1)
              }}
            >
              {value ? t(`leader.members.show.${value}`) : t('leader.members.all')}
            </button>
          ))}
        </div>
        <QueryBoundary query={list}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="muted">{t('leader.members.none')}</p>
            ) : (
              <>
                <table className="data-table members-table">
                  <thead>
                    <tr>
                      <th scope="col">{t('leader.members.col.name')}</th>
                      <th scope="col">{t('leader.members.col.status')}</th>
                      {showGroup && <th scope="col">{t('leader.members.col.group')}</th>}
                      <th scope="col">{t('leader.members.col.admittedBy')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <Link to={`${LEADER_PERSON}/${row.id}`}>{row.full_name}</Link>
                          {row.flagged_for_recheck && (
                            <>
                              {' '}
                              <span className="status-tag status-tag--recheck">
                                {t('leader.members.flagged')}
                              </span>
                            </>
                          )}
                        </td>
                        <td>
                          <span className={`status-tag status-tag--${row.status}`}>
                            {t(`status.${row.status}`)}
                          </span>
                        </td>
                        {showGroup && <td>{row.home_group?.name ?? '—'}</td>}
                        <td className="muted">{row.status_set_by?.name ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pager
                  page={page}
                  pageSize={LEADER_PAGE_SIZE}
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
