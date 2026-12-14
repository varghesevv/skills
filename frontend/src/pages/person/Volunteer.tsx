import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { fetchMe } from '../../api/auth'
import {
  fetchMyVolunteering,
  offerHome,
  offerToLead,
  withdrawHome,
  withdrawLeaderOffer,
} from '../../api/person'
import type { HomeOffer, LeaderOffer } from '../../api/types'
import { useAuth, usePerson } from '../../auth/AuthContext'
import { t, type StringKey } from '../../i18n'
import { errorMessage } from '../../shared/errors'
import { mapLink } from '../../shared/googleMap'
import {
  checkMeeting,
  clock,
  type Day,
  EMPTY_MEETING,
  formatMeeting,
  type Meeting,
  type MeetingDraft,
  MeetingFields,
} from '../../shared/meeting'
import { Alert, CheckboxField, QueryBoundary, TextField } from '../../shared/ui'
import { usePageTitle } from '../../shared/usePageTitle'

/** Offered for a home; the host may change it (1 to 1000). */
const DEFAULT_CAPACITY = '10'

/** Volunteer to lead a home group, or offer your home for one; the church's ADMIN pairs leaders
 *  with homes (docs/verification.md, "Volunteers"; decision D-57). */
type Tab = 'lead' | 'home'
const TABS: readonly Tab[] = ['lead', 'home']

export default function Volunteer() {
  const person = usePerson()
  usePageTitle(t('volunteer.title'))
  const mine = useQuery({ queryKey: ['volunteering'], queryFn: fetchMyVolunteering })
  const member = person.status === 'searcher' || person.status === 'provider'
  const pending = person.status === 'pending'
  const leads = !member && !pending
  // The tab is in the address (?tab=home), so a link or a reload opens the same one. An applicant
  // can only offer a home, so theirs opens on Home.
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab')
  const tab: Tab = asked === 'lead' || asked === 'home' ? asked : pending ? 'home' : 'lead'
  const choose = (next: Tab) => setParams(next === 'lead' ? {} : { tab: next }, { replace: true })
  return (
    <div className="container">
      <div className="card">
        <h1>{t('volunteer.title')}</h1>
        <p className="lead">{t('volunteer.lead')}</p>
      </div>
      <div className="card tabbed">
        <div
          className="tabs"
          role="tablist"
          aria-label={t('volunteer.title')}
          onKeyDown={(event) => {
            // Left and right arrows move between the tabs, as for any tab list.
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            const next = TABS[(TABS.indexOf(tab) + 1) % TABS.length]
            choose(next)
            document.getElementById(`volunteer-tab-${next}`)?.focus()
          }}
        >
          {TABS.map((value) => (
            <button
              key={value}
              id={`volunteer-tab-${value}`}
              type="button"
              role="tab"
              aria-selected={tab === value}
              aria-controls={`volunteer-panel-${value}`}
              tabIndex={tab === value ? 0 : -1}
              onClick={() => choose(value)}
            >
              {t(`volunteer.tab.${value}`)}
            </button>
          ))}
        </div>
        <QueryBoundary query={mine}>
          {(data) => (
            <div
              className="tab-panel"
              role="tabpanel"
              id={`volunteer-panel-${tab}`}
              aria-labelledby={`volunteer-tab-${tab}`}
            >
              {tab === 'lead' ? (
                <>
                  <h2>{t('volunteer.lead.title')}</h2>
                  {member ? (
                    <LeaderForm offer={data.leader_offer} />
                  ) : (
                    <p className="muted">
                      {leads ? t('volunteer.lead.leader') : t('volunteer.lead.pending')}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <h2>{t('volunteer.home.title')}</h2>
                  {leads ? (
                    <p className="muted">{t('volunteer.home.leader')}</p>
                  ) : (
                    <>
                      <p className="muted">{t('volunteer.home.text')}</p>
                      <Homes homes={data.home_offers} pending={pending} />
                      <HomeForm />
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </QueryBoundary>
      </div>
    </div>
  )
}

/** The weekdays a leader may offer; one start and finish time for all of them. */
const WEEKDAYS: readonly Day[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']

function LeaderForm({ offer }: { offer: LeaderOffer | null }) {
  const queryClient = useQueryClient()
  const first = offer?.availability[0]
  const [days, setDays] = useState<Day[]>(offer ? offer.availability.map((m) => m.day) : [])
  const [starts, setStarts] = useState(first ? clock(first.starts) : '')
  const [ends, setEnds] = useState(first ? clock(first.ends) : '')
  const [area, setArea] = useState(offer?.area ?? '')
  const [km, setKm] = useState(offer ? String(offer.travel_km) : '10')
  const [timeError, setTimeError] = useState<string | undefined>()
  const [kmError, setKmError] = useState<string | undefined>()
  const [done, setDone] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: (free: Meeting[]) => offerToLead(free, area.trim(), Number(km)),
    onSuccess: async () => {
      setDone(offer ? t('volunteer.lead.changed') : t('volunteer.lead.made'))
      await queryClient.invalidateQueries({ queryKey: ['volunteering'] })
    },
  })
  const withdraw = useMutation({
    mutationFn: withdrawLeaderOffer,
    onSuccess: async () => {
      setDone(t('volunteer.lead.withdrawn'))
      setDays([])
      setStarts('')
      setEnds('')
      setArea('')
      setKm('10')
      await queryClient.invalidateQueries({ queryKey: ['volunteering'] })
    },
  })
  const failure = save.error ?? withdraw.error
  return (
    <form
      className="form-grid"
      onSubmit={(event) => {
        event.preventDefault()
        setDone(null)
        const timeOk = days.length > 0 && starts !== '' && ends !== '' && ends > starts
        setTimeError(
          timeOk
            ? undefined
            : days.length === 0 || !starts || !ends
              ? t('volunteer.lead.timeNeeded')
              : t('meeting.endsFirst'),
        )
        const distance = Number(km)
        const kmOk = /^\d+$/.test(km.trim()) && distance >= 1 && distance <= 100
        setKmError(kmOk ? undefined : t('volunteer.lead.kmError'))
        if (timeOk && kmOk && area.trim().length >= 2) {
          // One weekly time for each day ticked, in the order of the week.
          save.mutate(
            WEEKDAYS.filter((d) => days.includes(d)).map((day) => ({ day, starts, ends })),
          )
        }
      }}
    >
      {done && (
        <Alert kind="success" focus>
          {done}
        </Alert>
      )}
      {failure && (
        <Alert kind="error" focus>
          {errorMessage(failure)}
        </Alert>
      )}
      <p className="muted span-2">{offer ? t('volunteer.lead.open') : t('volunteer.lead.text')}</p>
      <fieldset className="span-2 meeting-fields">
        <legend>{t('volunteer.lead.when')}</legend>
        <div className="weekday-row">
          {WEEKDAYS.map((day) => (
            <CheckboxField
              key={day}
              label={t(`meeting.day.${day}` as StringKey)}
              name={`free_${day}`}
              checked={days.includes(day)}
              onChange={(on) => setDays(on ? [...days, day] : days.filter((d) => d !== day))}
            />
          ))}
        </div>
        <div className="meeting-row">
          <TextField
            label={t('meeting.starts')}
            name="free_starts"
            type="time"
            value={starts}
            onChange={setStarts}
          />
          <TextField
            label={t('meeting.ends')}
            name="free_ends"
            type="time"
            value={ends}
            onChange={setEnds}
            error={timeError}
          />
        </div>
      </fieldset>
      <TextField
        label={t('volunteer.lead.area')}
        name="leader_area"
        value={area}
        onChange={setArea}
        maxLength={120}
        hint={t('volunteer.lead.areaHint')}
      />
      <TextField
        label={t('volunteer.lead.km')}
        name="travel_km"
        value={km}
        onChange={setKm}
        inputMode="numeric"
        maxLength={3}
        error={kmError}
      />
      <div className="form-actions span-2">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={save.isPending || area.trim().length < 2}
        >
          {offer ? t('volunteer.lead.change') : t('volunteer.lead.offer')}
        </button>
        {offer && (
          <button
            type="button"
            className="btn btn-quiet"
            disabled={withdraw.isPending}
            onClick={() => withdraw.mutate()}
          >
            {t('volunteer.lead.withdraw')}
          </button>
        )}
      </div>
    </form>
  )
}

function Homes({ homes, pending }: { homes: HomeOffer[]; pending: boolean }) {
  const queryClient = useQueryClient()
  const { setPerson } = useAuth()
  const [done, setDone] = useState<string | null>(null)
  const withdraw = useMutation({
    mutationFn: (home: HomeOffer) => withdrawHome(home.id),
    onSuccess: async (_, home) => {
      setDone(home.group ? t('volunteer.home.stopped') : t('volunteer.home.withdrawn'))
      await queryClient.invalidateQueries({ queryKey: ['volunteering'] })
      try {
        setPerson(await fetchMe())
      } catch {
        /* the next page load shows the new host status */
      }
    },
  })
  if (homes.length === 0 && !done) return null
  return (
    <>
      {done && (
        <Alert kind="success" focus>
          {done}
        </Alert>
      )}
      {withdraw.error && (
        <Alert kind="error" focus>
          {errorMessage(withdraw.error)}
        </Alert>
      )}
      <ul className="plain-list home-offers">
        {homes.map((home) => (
          <li key={home.id} className="home-offer">
            <p>
              <strong>{home.area}</strong> · {formatMeeting(home.slot)} ·{' '}
              {t('volunteer.home.holds', { n: String(home.capacity) })}
            </p>
            <p className="muted">
              {home.group
                ? t('volunteer.home.inUse', { group: home.group.name })
                : pending
                  ? t('volunteer.home.waitsAdmitted')
                  : t('volunteer.home.waits')}
            </p>
            <a href={mapLink(home.location)} target="_blank" rel="noreferrer">
              {t('volunteer.home.map')}
            </a>{' '}
            <button
              type="button"
              className="btn btn-quiet"
              disabled={withdraw.isPending}
              onClick={() => withdraw.mutate(home)}
            >
              {home.group ? t('volunteer.home.stop') : t('volunteer.home.withdraw')}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

/** The fields of a home offer, also asked when joining. */
export function HomeFields({
  value,
  onChange,
  errors,
}: {
  value: HomeDraft
  onChange: (value: HomeDraft) => void
  errors: { slot?: string; capacity?: string }
}) {
  return (
    <>
      <TextField
        label={t('volunteer.home.location')}
        name="home_location"
        value={value.location}
        onChange={(location) => onChange({ ...value, location })}
        maxLength={500}
        hint={t('volunteer.home.locationHint')}
      />
      <TextField
        label={t('volunteer.home.area')}
        name="home_area"
        value={value.area}
        onChange={(area) => onChange({ ...value, area })}
        maxLength={120}
        hint={t('area.hint.new')}
      />
      <MeetingFields
        legend={t('volunteer.home.when')}
        prefix="home"
        value={value.slot}
        onChange={(slot) => onChange({ ...value, slot })}
        error={errors.slot}
      />
      <TextField
        label={t('volunteer.home.capacity')}
        name="home_capacity"
        value={value.capacity}
        onChange={(capacity) => onChange({ ...value, capacity })}
        inputMode="numeric"
        maxLength={4}
        hint={t('volunteer.home.capacityHint')}
        error={errors.capacity}
      />
    </>
  )
}

export type HomeDraft = { location: string; area: string; slot: MeetingDraft; capacity: string }
export const EMPTY_HOME: HomeDraft = {
  location: '',
  area: '',
  slot: EMPTY_MEETING,
  capacity: DEFAULT_CAPACITY,
}

/** The home to send, or the reasons it cannot be sent yet. */
export function checkHome(draft: HomeDraft) {
  const holds = Number(draft.capacity)
  const capacityOk = /^\d+$/.test(draft.capacity.trim()) && holds >= 1 && holds <= 1000
  const when = checkMeeting(draft.slot)
  const errors = {
    slot: 'error' in when ? when.error : undefined,
    capacity: capacityOk ? undefined : t('volunteer.home.capacityError'),
  }
  const ready =
    draft.location.trim() !== '' && draft.area.trim().length >= 2 && capacityOk && 'meeting' in when
  return {
    errors,
    home:
      ready && 'meeting' in when
        ? {
            location: draft.location.trim(),
            area: draft.area.trim(),
            slot: when.meeting,
            capacity: holds,
          }
        : null,
  }
}

function HomeForm() {
  const queryClient = useQueryClient()
  const { setPerson } = useAuth()
  const [draft, setDraft] = useState<HomeDraft>(EMPTY_HOME)
  const [errors, setErrors] = useState<{ slot?: string; capacity?: string }>({})
  const [done, setDone] = useState<string | null>(null)
  const add = useMutation({
    mutationFn: offerHome,
    onSuccess: async () => {
      setDone(t('volunteer.home.made'))
      setDraft(EMPTY_HOME)
      await queryClient.invalidateQueries({ queryKey: ['volunteering'] })
      try {
        setPerson(await fetchMe())
      } catch {
        /* the next page load shows the new host status */
      }
    },
  })
  return (
    <form
      className="form-grid"
      onSubmit={(event) => {
        event.preventDefault()
        setDone(null)
        const checked = checkHome(draft)
        setErrors(checked.errors)
        if (checked.home) add.mutate(checked.home)
      }}
    >
      <h3 className="span-2">{t('volunteer.home.add')}</h3>
      {done && (
        <Alert kind="success" focus>
          {done}
        </Alert>
      )}
      {add.error && (
        <Alert kind="error" focus>
          {errorMessage(add.error)}
        </Alert>
      )}
      <HomeFields value={draft} onChange={setDraft} errors={errors} />
      <div className="form-actions span-2">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={add.isPending || draft.area.trim().length < 2 || !draft.location.trim()}
        >
          {t('volunteer.home.offer')}
        </button>
      </div>
    </form>
  )
}
