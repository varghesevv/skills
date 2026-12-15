import type { components } from '../api/schema.gen'
import { t, type StringKey } from '../i18n'
import { SelectField, TextField } from './ui'

export type Meeting = components['schemas']['Meeting']
export type Day = Meeting['day']

export const DAYS: readonly Day[] = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]

/** "19:30" from "19:30:00". */
export function clock(time: string): string {
  return time.slice(0, 5)
}

/** "Thursdays, 19:30 to 21:30". */
export function formatMeeting(meeting: Meeting): string {
  return t('meeting.when', {
    days: t(`meeting.days.${meeting.day}` as StringKey),
    starts: clock(meeting.starts),
    ends: clock(meeting.ends),
  })
}

/** "Tuesdays and Thursdays, free 18:00 to 22:00": when a home is free (D-58). */
export function formatFree(days: readonly Day[], window: { starts: string; ends: string }): string {
  const names = DAYS.filter((d) => days.includes(d)).map((d) => t(`meeting.days.${d}` as StringKey))
  const list =
    names.length > 1
      ? t('common.and', { first: names.slice(0, -1).join(', '), last: names[names.length - 1] })
      : (names[0] ?? '')
  return t('meeting.free', { days: list, starts: clock(window.starts), ends: clock(window.ends) })
}

/** What a form holds while the day and times are being chosen. */
export type MeetingDraft = { day: Day | ''; starts: string; ends: string }

export const EMPTY_MEETING: MeetingDraft = { day: '', starts: '', ends: '' }

export function draftOf(meeting: Meeting | null | undefined): MeetingDraft {
  return meeting
    ? { day: meeting.day, starts: clock(meeting.starts), ends: clock(meeting.ends) }
    : EMPTY_MEETING
}

/** The meeting to send, or the reason it cannot be sent yet. */
export function checkMeeting(draft: MeetingDraft): { meeting: Meeting } | { error: string } {
  if (!draft.day || !draft.starts || !draft.ends) return { error: t('meeting.needed') }
  if (draft.ends <= draft.starts) return { error: t('meeting.endsFirst') }
  return { meeting: { day: draft.day, starts: draft.starts, ends: draft.ends } }
}

/** The day of the week and the start and finish times, side by side. */
export function MeetingFields({
  value,
  onChange,
  error,
  legend = t('meeting.legend'),
  prefix = 'meeting',
}: {
  value: MeetingDraft
  onChange: (value: MeetingDraft) => void
  error?: string
  /** What the times are of: the group's meeting unless said otherwise. */
  legend?: string
  /** Field names, unique on the page when there are several. */
  prefix?: string
}) {
  return (
    <fieldset className="span-2 meeting-fields">
      <legend>{legend}</legend>
      <div className="meeting-row">
        <SelectField
          label={t('meeting.day')}
          name={`${prefix}_day`}
          value={value.day}
          onChange={(day) => onChange({ ...value, day: day as Day | '' })}
          options={[
            { value: '', label: t('meeting.chooseDay') },
            ...DAYS.map((day) => ({ value: day, label: t(`meeting.day.${day}` as StringKey) })),
          ]}
        />
        <TextField
          label={t('meeting.starts')}
          name={`${prefix}_starts`}
          type="time"
          value={value.starts}
          onChange={(starts) => onChange({ ...value, starts })}
        />
        <TextField
          label={t('meeting.ends')}
          name={`${prefix}_ends`}
          type="time"
          value={value.ends}
          onChange={(ends) => onChange({ ...value, ends })}
          error={error}
        />
      </div>
    </fieldset>
  )
}
