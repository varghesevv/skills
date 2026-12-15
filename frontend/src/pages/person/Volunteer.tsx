import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useId, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { fetchMe } from '../../api/auth'
import {
  fetchMyVolunteering,
  offerHome,
  communityAt,
  offerToLead,
  withdrawHome,
  withdrawLeaderOffer,
} from '../../api/person'
import type { HomeOffer, LeaderOffer } from '../../api/types'
import { useAuth, usePerson } from '../../auth/AuthContext'
import { t, type StringKey } from '../../i18n'
import { errorMessage } from '../../shared/errors'
import { mapLink } from '../../shared/googleMap'
import { type Pin, PinMap } from '../../shared/PinMap'
import { clock, type Day, formatFree, type Meeting } from '../../shared/meeting'
import { Alert, CheckboxField, QueryBoundary, SelectField, TextField } from '../../shared/ui'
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
  // Only a provider or a Christian searcher offers to lead: a plain searcher need not have a
  // testimony (D-66, D-67).
  const mayLead =
    person.status === 'provider' || (person.status === 'searcher' && person.testimony_confirmed)
  // The tab is in the address (?tab=home), so a link or a reload opens the same one. An applicant
  // or a searcher can only offer a home, so theirs opens on Home.
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab')
  const opens: Tab = mayLead || leads ? 'lead' : 'home'
  const tab: Tab = asked === 'lead' || asked === 'home' ? asked : opens
  // The tab a person opens on needs no ?tab; any other is named. (Dropping ?tab for Lead sent an
  // applicant, who opens on Home, straight back to Home.)
  const choose = (next: Tab) => setParams(next === opens ? {} : { tab: next }, { replace: true })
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
                  {mayLead ? (
                    <LeaderForm offer={data.leader_offer} />
                  ) : (
                    <p className="muted">
                      {leads
                        ? t('volunteer.lead.leader')
                        : person.status === 'searcher'
                          ? t('volunteer.lead.searcher')
                          : t('volunteer.lead.pending')}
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
                      <HomeForm />
                      {data.home_offers.length > 0 && (
                        <section aria-labelledby="your-homes" className="your-homes">
                          <h3 id="your-homes">{t('volunteer.home.yours')}</h3>
                          <Homes homes={data.home_offers} pending={pending} />
                        </section>
                      )}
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

/** The weekdays a leader or a home may offer; one start and finish time for all of them. */
const WEEKDAYS: readonly Day[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']

/** Every half hour from one clock time to another, both included: ["18:00", "18:30", ...]. */
function halfHours(from: number, to: number): string[] {
  return Array.from({ length: (to - from) * 2 + 1 }, (_, i) => {
    const minutes = from * 60 + i * 30
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 ? '30' : '00'}`
  })
}

/** Evening times only: a start from 18:00 to 21:00 and a finish from 19:00 to 22:00. */
const STARTS = halfHours(18, 21)
const ENDS = halfHours(19, 22)
const asOption = (time: string) => ({ value: time, label: time })

/** One weekly time for each day ticked, in the order of the week, or why it cannot be sent. */
export function checkWeekdays(
  days: readonly Day[],
  starts: string,
  ends: string,
): { meetings: Meeting[] } | { error: string } {
  if (days.length === 0 || !starts || !ends) return { error: t('volunteer.timeNeeded') }
  if (ends <= starts) return { error: t('meeting.endsFirst') }
  return {
    meetings: WEEKDAYS.filter((d) => days.includes(d)).map((day) => ({ day, starts, ends })),
  }
}

/** Monday to Friday tick boxes, then one start and finish time. */
function WeekdayTimes({
  legend,
  hint,
  after,
  startsLabel,
  endsLabel,
  prefix,
  days,
  starts,
  ends,
  error,
  onChange,
}: {
  legend: string
  hint?: string
  prefix: string
  days: readonly Day[]
  starts: string
  ends: string
  error?: string
  onChange: (value: { days: Day[]; starts: string; ends: string }) => void
  /** More fields below Finishes, in the same column. */
  after?: ReactNode
  /** Other labels for Starts and Finishes. */
  startsLabel?: string
  endsLabel?: string
}) {
  const value = { days: [...days], starts, ends }
  return (
    <fieldset className="span-2 meeting-fields">
      <legend>{legend}</legend>
      {hint && <p className="hint">{hint}</p>}
      <div className="when-split">
        <div className="weekday-row">
          {WEEKDAYS.map((day) => (
            <CheckboxField
              key={day}
              label={t(`meeting.day.${day}` as StringKey)}
              name={`${prefix}_${day}`}
              checked={days.includes(day)}
              onChange={(on) =>
                onChange({
                  ...value,
                  days: on ? [...days, day] : days.filter((d) => d !== day),
                })
              }
            />
          ))}
        </div>
        <div className="meeting-row">
          <SelectField
            label={startsLabel ?? t('meeting.starts')}
            name={`${prefix}_starts`}
            value={starts}
            onChange={(next) => onChange({ ...value, starts: next })}
            options={[{ value: '', label: t('meeting.chooseTime') }, ...STARTS.map(asOption)]}
          />
          <SelectField
            label={endsLabel ?? t('meeting.ends')}
            name={`${prefix}_ends`}
            value={ends}
            onChange={(next) => onChange({ ...value, ends: next })}
            options={[{ value: '', label: t('meeting.chooseTime') }, ...ENDS.map(asOption)]}
            error={error}
          />
          {after}
        </div>
      </div>
    </fieldset>
  )
}

function LeaderForm({ offer }: { offer: LeaderOffer | null }) {
  const queryClient = useQueryClient()
  const first = offer?.availability[0]
  const [days, setDays] = useState<Day[]>(offer ? offer.availability.map((m) => m.day) : [])
  // Offered unless the leader changes them, as for a home.
  const [starts, setStarts] = useState(first ? clock(first.starts) : '20:00')
  const [ends, setEnds] = useState(first ? clock(first.ends) : '22:00')
  const [area, setArea] = useState(offer?.area ?? '')
  const [areaFromPin, setAreaFromPin] = useState('')
  const [pin, setPin] = useState<Pin | null>(offer?.pin ?? null)
  const named = useAreaFromPin()
  const [km, setKm] = useState(offer ? String(offer.travel_km) : '10')
  const [timeError, setTimeError] = useState<string | undefined>()
  const [kmError, setKmError] = useState<string | undefined>()
  const [done, setDone] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: (free: Meeting[]) => offerToLead(free, area.trim(), Number(km), pin),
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
      setStarts('20:00')
      setEnds('22:00')
      setArea('')
      setPin(null)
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
        const when = checkWeekdays(days, starts, ends)
        setTimeError('error' in when ? when.error : undefined)
        const distance = Number(km)
        const kmOk = /^\d+$/.test(km.trim()) && distance >= 1 && distance <= 100
        setKmError(kmOk ? undefined : t('volunteer.lead.kmError'))
        if ('meetings' in when && kmOk && area.trim().length >= 2) save.mutate(when.meetings)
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
      {/* As the Home tab: where they live on the left, when they are free on the right. */}
      <div className="home-split span-2">
        <div className="form-grid">
          <div className="field">
            <p className="field-label">{t('volunteer.lead.pin')}</p>
            <p className="field-hint">{t('volunteer.lead.pinHint')}</p>
            <PinMap
              value={pin}
              onChange={(next) => {
                setPin(next)
                named(next, area, areaFromPin, (found) => {
                  setArea(found)
                  setAreaFromPin(found)
                })
              }}
              label={t('volunteer.lead.pin')}
            />
          </div>
          <TextField
            label={t('volunteer.lead.area')}
            name="leader_area"
            value={area}
            onChange={setArea}
            maxLength={120}
            hint={
              areaFromPin && area === areaFromPin
                ? t('volunteer.home.areaFromPin')
                : t('volunteer.lead.areaHint')
            }
          />
        </div>
        <div className="form-grid">
          <WeekdayTimes
            legend={t('volunteer.lead.when')}
            hint={t('volunteer.home.whenHint')}
            startsLabel={t('volunteer.home.earliest')}
            endsLabel={t('volunteer.home.latest')}
            prefix="free"
            days={days}
            starts={starts}
            ends={ends}
            error={timeError}
            onChange={(next) => {
              setDays(next.days)
              setStarts(next.starts)
              setEnds(next.ends)
            }}
            after={
              <Counter
                label={t('volunteer.lead.km')}
                name="travel_km"
                value={km}
                onChange={setKm}
                min={1}
                max={100}
                error={kmError}
              />
            }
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
        </div>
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
              <strong>{home.area}</strong> · {formatFree(home.days, home.window)} ·{' '}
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

/** A number with a − and a + button either side; the number can also be typed. */
function Counter({
  label,
  name,
  value,
  onChange,
  min,
  max,
  error,
}: {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  min: number
  max: number
  error?: string
}) {
  const id = useId()
  const now = Number(value)
  const step = (by: number) =>
    onChange(String(Math.min(max, Math.max(min, (Number.isFinite(now) ? now : min) + by))))
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="counter">
        <button
          type="button"
          className="btn"
          aria-label={t('common.less', { what: label })}
          onClick={() => step(-1)}
          disabled={now <= min}
        >
          −
        </button>
        <input
          id={id}
          name={name}
          value={value}
          inputMode="numeric"
          maxLength={4}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button
          type="button"
          className="btn"
          aria-label={t('common.more', { what: label })}
          onClick={() => step(1)}
          disabled={now >= max}
        >
          +
        </button>
      </div>
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

/** Fills in an area from a dropped pin: the community it falls in, unless the person typed
 *  their own area (an empty one, or one the last pin filled in, is replaced). */
export function useAreaFromPin() {
  const asked = useRef(0)
  return (pin: Pin, area: string, fromPin: string, fill: (area: string) => void) => {
    if (area.trim() !== '' && area !== fromPin) return
    const ask = ++asked.current
    communityAt(pin)
      .then((community) => {
        // Only the latest pin counts, and only a named one.
        if (community && ask === asked.current) fill(community)
      })
      .catch(() => {
        /* no name: the person types their area */
      })
  }
}

/** The fields of a home offer, also asked when joining. */
export function HomeFields({
  value,
  onChange,
  errors,
  part,
}: {
  value: HomeDraft
  onChange: (value: HomeDraft) => void
  errors: { slot?: string; capacity?: string }
  /** Only where the home is, or only when it is free and how many it holds; both when left out. */
  part?: 'place' | 'when'
}) {
  const place = part !== 'when'
  const when = part !== 'place'
  const latest = useRef(value)
  latest.current = value
  const named = useAreaFromPin()
  return (
    <>
      {place && (
        <>
          <TextField
            label={t('volunteer.home.location')}
            name="home_location"
            value={value.location}
            onChange={(location) => onChange({ ...value, location })}
            maxLength={500}
            hint={t('volunteer.home.locationHint')}
          />
          <div className="field">
            <p className="field-hint">{t('volunteer.home.pinHint')}</p>
            <PinMap
              value={value.pin}
              onChange={(pin) => {
                onChange({ ...latest.current, pin })
                // Names the community on our own server; the host can still change it (D-59).
                named(pin, latest.current.area, latest.current.areaFromPin, (area) =>
                  onChange({ ...latest.current, area, areaFromPin: area }),
                )
              }}
              label={t('volunteer.home.pin')}
            />
          </div>
          <TextField
            label={t('volunteer.home.area')}
            name="home_area"
            value={value.area}
            onChange={(area) => onChange({ ...value, area })}
            maxLength={120}
            hint={
              value.areaFromPin && value.area === value.areaFromPin
                ? t('volunteer.home.areaFromPin')
                : t('area.hint.new')
            }
          />
        </>
      )}
      {when && (
        <>
          <WeekdayTimes
            legend={t('volunteer.home.when')}
            hint={t('volunteer.home.whenHint')}
            startsLabel={t('volunteer.home.earliest')}
            endsLabel={t('volunteer.home.latest')}
            prefix="home"
            days={value.days}
            starts={value.starts}
            ends={value.ends}
            error={errors.slot}
            onChange={(when) => onChange({ ...value, ...when })}
            after={
              <Counter
                label={t('volunteer.home.capacity')}
                name="home_capacity"
                value={value.capacity}
                onChange={(capacity) => onChange({ ...value, capacity })}
                min={1}
                max={1000}
                error={errors.capacity}
              />
            }
          />
        </>
      )}
    </>
  )
}

export type HomeDraft = {
  location: string
  /** Where on the map; seen by the same people as the address (D-59). */
  pin: Pin | null
  area: string
  /** The community the pin named, while the area still says it; not sent. */
  areaFromPin: string
  days: Day[]
  starts: string
  ends: string
  capacity: string
}
export const EMPTY_HOME: HomeDraft = {
  location: '',
  pin: null,
  area: '',
  areaFromPin: '',
  days: [],
  // Offered unless the host changes them.
  starts: '20:00',
  ends: '22:00',
  capacity: DEFAULT_CAPACITY,
}

/** The home to send, or the reasons it cannot be sent yet. */
export function checkHome(draft: HomeDraft) {
  const holds = Number(draft.capacity)
  const capacityOk = /^\d+$/.test(draft.capacity.trim()) && holds >= 1 && holds <= 1000
  const when = checkWeekdays(draft.days, draft.starts, draft.ends)
  const errors = {
    slot: 'error' in when ? when.error : undefined,
    capacity: capacityOk ? undefined : t('volunteer.home.capacityError'),
  }
  const ready = draft.location.trim() !== '' && draft.area.trim().length >= 2 && capacityOk
  return {
    errors,
    home:
      ready && 'meetings' in when
        ? {
            location: draft.location.trim(),
            pin: draft.pin,
            area: draft.area.trim(),
            days: when.meetings.map((m) => m.day),
            window: { starts: draft.starts, ends: draft.ends },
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
      {/* Two columns on a wide screen: where the home is, and when it is free. */}
      <div className="home-split span-2">
        <div className="form-grid">
          <HomeFields value={draft} onChange={setDraft} errors={errors} part="place" />
        </div>
        <div className="form-grid">
          <HomeFields value={draft} onChange={setDraft} errors={errors} part="when" />
          <div className="form-actions span-2">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={add.isPending || draft.area.trim().length < 2 || !draft.location.trim()}
            >
              {t('volunteer.home.offer')}
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}
