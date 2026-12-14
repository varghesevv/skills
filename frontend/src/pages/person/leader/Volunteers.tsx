import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { fetchVolunteerBoard, pairVolunteers } from '../../../api/person'
import type { HomeOffer, LeaderOffer } from '../../../api/types'
import { t } from '../../../i18n'
import { errorMessage, type ErrorWords } from '../../../shared/errors'
import { mapLink } from '../../../shared/googleMap'
import { formatMeeting } from '../../../shared/meeting'
import { Alert, QueryBoundary, SelectField, TextField } from '../../../shared/ui'
import { usePageTitle } from '../../../shared/usePageTitle'

/** Where pairing needs other words than the shared ones. */
const WORDS: ErrorWords = {
  offer_closed: 'volunteers.error.closed',
  leader_unavailable: 'volunteers.error.leader',
  host_not_admitted: 'volunteers.error.host',
  not_free: 'volunteers.error.notFree',
  group_name_taken: 'volunteers.error.taken',
}

function freeTimes(offer: LeaderOffer): string {
  return offer.availability.map(formatMeeting).join('; ')
}

/** The ADMIN pairs a volunteer leader with a volunteer home, starting a home group (the OWNER in
 *  their own church; docs/verification.md, "Volunteers"; decision D-57). */
export default function Volunteers() {
  usePageTitle(t('volunteers.title'))
  const board = useQuery({ queryKey: ['volunteers'], queryFn: fetchVolunteerBoard })
  const [done, setDone] = useState<string | null>(null)
  return (
    <div className="container">
      <div className="card">
        <h1>{t('volunteers.title')}</h1>
        <p className="lead">{t('volunteers.lead')}</p>
        {done && (
          <Alert kind="success" focus>
            {done}
          </Alert>
        )}
        <QueryBoundary query={board}>
          {(data) => {
            const leaders = new Map(data.leaders.map((l) => [l.id, l]))
            return (
              <>
                <h2>{t('volunteers.homes')}</h2>
                {data.homes.length === 0 ? (
                  <p className="muted">{t('volunteers.noHomes')}</p>
                ) : (
                  <ul className="plain-list volunteer-homes">
                    {data.homes.map(({ home, leader_offer_ids }) => (
                      <HomeRow
                        key={home.id}
                        home={home}
                        fitting={leader_offer_ids.flatMap((id) => leaders.get(id) ?? [])}
                        onDone={setDone}
                      />
                    ))}
                  </ul>
                )}
                <h2>{t('volunteers.leaders')}</h2>
                {data.leaders.length === 0 ? (
                  <p className="muted">{t('volunteers.noLeaders')}</p>
                ) : (
                  <ul className="plain-list volunteer-leaders">
                    {data.leaders.map((offer) => (
                      <li key={offer.id}>
                        <strong>{offer.person.name}</strong> ·{' '}
                        {t('volunteers.travels', {
                          area: offer.area,
                          km: String(offer.travel_km),
                        })}
                        <br />
                        <span className="muted">{freeTimes(offer)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )
          }}
        </QueryBoundary>
      </div>
    </div>
  )
}

function HomeRow({
  home,
  fitting,
  onDone,
}: {
  home: HomeOffer
  fitting: LeaderOffer[]
  onDone: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const [leader, setLeader] = useState('')
  const [name, setName] = useState('')
  const pair = useMutation({
    mutationFn: () => pairVolunteers(leader, home.id, name.trim()),
    onSuccess: async (result) => {
      const chosen = fitting.find((l) => l.id === leader)
      onDone(
        t('volunteers.paired', {
          group: result.group.name,
          leader: chosen?.person.name ?? '',
          host: home.host.name,
        }),
      )
      await queryClient.invalidateQueries({ queryKey: ['volunteers'] })
      await queryClient.invalidateQueries({ queryKey: ['members'] })
    },
  })
  return (
    <li className="volunteer-home">
      <p>
        <strong>{home.area}</strong> · {formatMeeting(home.slot)} ·{' '}
        {t('volunteer.home.holds', { n: String(home.capacity) })}
      </p>
      <p className="muted">
        {t('volunteers.host', { name: home.host.name })}{' '}
        <a href={mapLink(home.location)} target="_blank" rel="noreferrer">
          {t('volunteer.home.map')}
        </a>
      </p>
      {!home.host_admitted ? (
        <p className="muted">{t('volunteers.hostPending')}</p>
      ) : fitting.length === 0 ? (
        <p className="muted">{t('volunteers.nobodyFree')}</p>
      ) : (
        <form
          className="form-grid"
          aria-label={t('volunteers.pairFor', { area: home.area })}
          onSubmit={(event) => {
            event.preventDefault()
            if (leader && name.trim().length >= 2) pair.mutate()
          }}
        >
          {pair.error && (
            <Alert kind="error" focus>
              {errorMessage(pair.error, WORDS)}
            </Alert>
          )}
          <SelectField
            label={t('volunteers.leader')}
            name={`leader-${home.id}`}
            value={leader}
            onChange={setLeader}
            options={[
              { value: '', label: t('volunteers.chooseLeader') },
              ...fitting.map((offer) => ({
                value: offer.id,
                label: `${offer.person.name} · ${t('volunteers.travels', {
                  area: offer.area,
                  km: String(offer.travel_km),
                })}`,
              })),
            ]}
          />
          <TextField
            label={t('volunteers.groupName')}
            name={`group-name-${home.id}`}
            value={name}
            onChange={setName}
            maxLength={200}
          />
          <div className="form-actions span-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={pair.isPending || !leader || name.trim().length < 2}
            >
              {t('volunteers.start')}
            </button>
          </div>
        </form>
      )}
    </li>
  )
}
