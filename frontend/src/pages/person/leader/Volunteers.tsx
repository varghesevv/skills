import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { fetchVolunteerBoard, pairVolunteers } from '../../../api/person'
import type { HomeOffer, LeaderOffer, VolunteerBoard } from '../../../api/types'
import { t } from '../../../i18n'
import { errorMessage, type ErrorWords } from '../../../shared/errors'
import { mapLink } from '../../../shared/googleMap'
import { type Place, PlacesMap } from '../../../shared/maps'
import { type Day, formatFree, formatMeeting, type Meeting } from '../../../shared/meeting'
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
            const places = placesOf(data)
            return (
              <>
                {places.length > 0 && <PlacesMap places={places} label={t('volunteers.map')} />}
                <h2>{t('volunteers.homes')}</h2>
                {data.homes.length === 0 ? (
                  <p className="muted">{t('volunteers.noHomes')}</p>
                ) : (
                  <ul className="plain-list volunteer-homes">
                    {data.homes.map(({ home, leaders: matches }) => (
                      <HomeRow
                        key={home.id}
                        home={home}
                        fitting={matches.flatMap((match) => {
                          const offer = leaders.get(match.leader_offer_id)
                          return offer
                            ? match.meetings.map((meeting) => ({ offer, meeting, km: match.km }))
                            : []
                        })}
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

/** A leader free on one of a home's days while it is free, and the meeting the group would
 *  start with that day. */
type Fit = { offer: LeaderOffer; meeting: Meeting; km?: number | null }

/** Every pin of the board, for the ADMIN's map: homes waiting, leaders offering, and groups. */
function placesOf(data: VolunteerBoard): Place[] {
  const places: Place[] = []
  for (const { home } of data.homes) {
    if (home.pin)
      places.push({ pin: home.pin, label: `${home.area} · ${home.host.name}`, kind: 'home' })
  }
  for (const offer of data.leaders) {
    if (offer.pin) places.push({ pin: offer.pin, label: offer.person.name, kind: 'leader' })
  }
  for (const group of data.groups ?? []) {
    places.push({ pin: group.pin, label: group.name, kind: 'group' })
  }
  return places
}
const fitKey = (fit: Fit) => `${fit.offer.id}|${fit.meeting.day}`

function HomeRow({
  home,
  fitting,
  onDone,
}: {
  home: HomeOffer
  fitting: Fit[]
  onDone: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const [choice, setChoice] = useState('')
  const [name, setName] = useState('')
  const chosen = fitting.find((fit) => fitKey(fit) === choice)
  const pair = useMutation({
    mutationFn: (fit: Fit) =>
      pairVolunteers(fit.offer.id, home.id, fit.meeting.day as Day, name.trim()),
    onSuccess: async (result, fit) => {
      onDone(
        t('volunteers.paired', {
          group: result.group.name,
          leader: fit.offer.person.name,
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
        <strong>{home.area}</strong> · {formatFree(home.days, home.window)} ·{' '}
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
            if (chosen && name.trim().length >= 2) pair.mutate(chosen)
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
            value={choice}
            onChange={setChoice}
            hint={t('volunteers.leaderHint')}
            options={[
              { value: '', label: t('volunteers.chooseLeader') },
              ...fitting.map((fit) => ({
                value: fitKey(fit),
                label: [
                  fit.offer.person.name,
                  formatMeeting(fit.meeting),
                  t('volunteers.travels', {
                    area: fit.offer.area,
                    km: String(fit.offer.travel_km),
                  }),
                  ...(fit.km != null ? [t('volunteers.away', { km: String(fit.km) })] : []),
                ].join(' · '),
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
              disabled={pair.isPending || !chosen || name.trim().length < 2}
            >
              {t('volunteers.start')}
            </button>
          </div>
        </form>
      )}
    </li>
  )
}
