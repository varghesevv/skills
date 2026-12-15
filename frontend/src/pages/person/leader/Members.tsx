import { useQuery } from '@tanstack/react-query'
import { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { fetchMembers, LEADER_PAGE_SIZE } from '../../../api/person'
import { t } from '../../../i18n'
import { LEADER_PERSON } from '../../../portals/config'
import { usePerson } from '../../../auth/AuthContext'
import { Pager, QueryBoundary } from '../../../shared/ui'
import { usePageTitle } from '../../../shared/usePageTitle'
import { ListScopeContext, useListGroupId } from './scope'
import { christianWord, statusWord } from '../../../shared/statusWord'

const FILTERS = ['searcher', 'provider', 'verifier', 'admin', 'owner'] as const
type Filter = (typeof FILTERS)[number]

/** How long typing pauses before the name is searched. */
const SEARCH_DELAY_MS = 300

/**
 * The admitted people in the leader's scope, by name; no numbers in the list. A church can have
 * thousands, so nothing is listed until a name is typed or a status is chosen.
 */
export default function Members() {
  usePageTitle(t('leader.members.title'))
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<Filter | ''>('')
  const [typed, setTyped] = useState('')
  const [name, setName] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => {
      setName(typed.trim())
      setPage(1)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [typed])
  const asked = name !== '' || status !== ''
  const groupId = useListGroupId()
  const person = usePerson()
  const leaderTab = useContext(ListScopeContext) === 'group'
  const list = useQuery({
    queryKey: ['members', page, status, groupId ?? '', name],
    queryFn: () => fetchMembers(page, status || undefined, groupId, undefined, name || undefined),
    enabled: asked,
  })
  // On the Leader tab everyone is in the leader's own group, so the group says nothing.
  const showGroup = !groupId && !(leaderTab || person.status === 'verifier')
  return (
    <div className="container">
      <div className="card">
        <h1>{t('leader.members.title')}</h1>
        <div className="members-controls">
          <div className="segmented" role="group" aria-label={t('leader.members.filter')}>
            {FILTERS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={status === value}
                onClick={() => {
                  // Pressing the chosen status again lets it go.
                  setStatus(status === value ? '' : value)
                  setPage(1)
                }}
              >
                <span className={`role-dot role-dot--${value}`} aria-hidden="true" />
                {t(`leader.members.show.${value}`)}
              </button>
            ))}
          </div>
          {/* A magnifying glass in place of a written label; the label is still read aloud. */}
          <div className="members-search">
            <svg
              className="members-search-icon"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="M15.5 15.5 20 20" />
            </svg>
            <input
              type="text"
              name="name"
              value={typed}
              maxLength={100}
              aria-label={t('leader.members.search')}
              autoComplete="off"
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
        </div>
        {asked && (
          <QueryBoundary query={list}>
            {(data) =>
              data.items.length === 0 ? (
                <p className="muted">
                  {name ? t('leader.members.noMatch', { name }) : t('leader.members.none')}
                </p>
              ) : (
                <>
                  <table className="data-table members-table">
                    <thead>
                      <tr>
                        <th scope="col">{t('leader.members.col.name')}</th>
                        {!status && <th scope="col">{t('leader.members.col.status')}</th>}
                        <th scope="col">{t('christian.label')}</th>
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
                          {/* With one status chosen, every row has it: the column says nothing. */}
                          {!status && (
                            <td>
                              <span className={`status-tag status-tag--${row.status}`}>
                                {statusWord(row)}
                              </span>
                            </td>
                          )}
                          <td>{christianWord(row)}</td>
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
        )}
      </div>
    </div>
  )
}
