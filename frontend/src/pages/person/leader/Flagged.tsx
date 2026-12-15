import { useQuery } from '@tanstack/react-query'
import { useContext, useState } from 'react'
import { Link } from 'react-router-dom'

import { fetchFlagged, LEADER_PAGE_SIZE } from '../../../api/person'
import { t } from '../../../i18n'
import { LEADER_PERSON } from '../../../portals/config'
import { Pager, QueryBoundary } from '../../../shared/ui'
import { EmbeddedContext, usePageTitle } from '../../../shared/usePageTitle'
import { useListGroupId } from './scope'
import { statusWord } from '../../../shared/statusWord'

/** People whose status was set by someone since revoked. They keep their access; a leader
 *  confirms each one from their own page. No numbers in the list. */
export default function Flagged() {
  usePageTitle(t('leader.flagged.title'))
  // In a panel of a tab, the sentence that explains the screen is behind the info icon instead.
  const embedded = useContext(EmbeddedContext)
  const [page, setPage] = useState(1)
  const groupId = useListGroupId()
  const list = useQuery({
    queryKey: ['flagged', page, groupId ?? ''],
    queryFn: () => fetchFlagged(page, groupId),
  })
  return (
    <div className="container">
      <div className="card">
        <h1>{t('leader.flagged.title')}</h1>
        {!embedded && <p className="lead">{t('leader.flagged.lead')}</p>}
        <QueryBoundary query={list}>
          {(data) =>
            data.items.length === 0 ? (
              <p className="muted">{t('leader.flagged.none')}</p>
            ) : (
              <>
                <ul className="plain-list">
                  {data.items.map((row) => (
                    <li key={row.id}>
                      <Link to={`${LEADER_PERSON}/${row.id}`}>{row.full_name}</Link>
                      {' · '}
                      {statusWord(row)}
                      {row.home_group && <> · {row.home_group.name}</>}
                      {' · '}
                      {t('leader.flagged.row', {
                        by: row.status_set_by?.name ?? t('leader.history.noone'),
                      })}
                    </li>
                  ))}
                </ul>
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
