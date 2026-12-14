import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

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
import { t } from '../../i18n'
import { errorMessage } from '../../shared/errors'
import { mapLink } from '../../shared/googleMap'
import {
  checkMeeting,
  draftOf,
  EMPTY_MEETING,
  formatMeeting,
  type Meeting,
  type MeetingDraft,
  MeetingFields,
} from '../../shared/meeting'
import { Alert, QueryBoundary, TextField } from '../../shared/ui'
import { usePageTitle } from '../../shared/usePageTitle'

/** Offered for a home; the host may change it (1 to 1000). */
const DEFAULT_CAPACITY = '10'

/** Volunteer to lead a home group, or offer your home for one; the church's ADMIN pairs leaders
 *  with homes (docs/verification.md, "Volunteers"; decision D-57). */
export default function Volunteer() {
  const person = usePerson()
  usePageTitle(t('volunteer.title'))
  const mine = useQuery({ queryKey: ['volunteering'], queryFn: fetchMyVolunteering })
  const member = person.status === 'searcher' || person.status === 'provider'
  const leads = !member && person.status !== 'pending'
  return (
    <div className="container">
      <div className="card">
        <h1>{t('volunteer.title')}</h1>
        <p className="lead">{t('volunteer.lead')}</p>
      </div>
      <QueryBoundary query={mine}>
        {(data) => (
          <>
            <div className="card">
              <h2>{t('volunteer.lead.title')}</h2>
              {member ? (
                <LeaderForm offer={data.leader_offer} />
              ) : (
                <p className="muted">
                  {leads ? t('volunteer.lead.leader') : t('volunteer.lead.pending')}
                </p>
              )}
            </div>
            <div className="card">
              <h2>{t('volunteer.home.title')}</h2>
              {leads ? (
                <p className="muted">{t('volunteer.home.leader')}</p>
              ) : (
                <>
                  <p className="muted">{t('volunteer.home.text')}</p>
                  <Homes homes={data.home_offers} pending={person.status === 'pending'} />
                  <HomeForm />
                </>
              )}
            </div>
          </>
        )}
      </QueryBoundary>
    </div>
  )
}

function LeaderForm({ offer }: { offer: LeaderOffer | null }) {
  const queryClient = useQueryClient()
  const [slots, setSlots] = useState<MeetingDraft[]>(
    offer ? offer.availability.map(draftOf) : [EMPTY_MEETING],
  )
  const [area, setArea] = useState(offer?.area ?? '')
  const [km, setKm] = useState(offer ? String(offer.travel_km) : '10')
  const [slotError, setSlotError] = useState<string | undefined>()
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
      setSlots([EMPTY_MEETING])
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
        const checked = slots.map(checkMeeting)
        const bad = checked.find((c) => 'error' in c)
        setSlotError(bad && 'error' in bad ? bad.error : undefined)
        const distance = Number(km)
        const kmOk = /^\d+$/.test(km.trim()) && distance >= 1 && distance <= 100
        setKmError(kmOk ? undefined : t('volunteer.lead.kmError'))
        if (!bad && kmOk && area.trim().length >= 2) {
          save.mutate(checked.map((c) => ('meeting' in c ? c.meeting : null)!))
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
      {slots.map((slot, index) => (
        <div className="span-2" key={index}>
          <MeetingFields
            legend={t('volunteer.lead.free', { n: String(index + 1) })}
            prefix={`free_${index}`}
            value={slot}
            onChange={(value) => setSlots(slots.map((s, i) => (i === index ? value : s)))}
            error={index === slots.length - 1 ? slotError : undefined}
          />
          {slots.length > 1 && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setSlots(slots.filter((_, i) => i !== index))}
            >
              {t('volunteer.lead.removeTime')}
            </button>
          )}
        </div>
      ))}
      <div className="span-2">
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => setSlots([...slots, EMPTY_MEETING])}
        >
          {t('volunteer.lead.addTime')}
        </button>
      </div>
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
