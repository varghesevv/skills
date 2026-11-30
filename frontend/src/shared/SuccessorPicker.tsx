import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { ApiError } from '../api/http'
import { fetchMembers } from '../api/person'
import type { MemberRow } from '../api/types'
import { t, type StringKey } from '../i18n'
import { errorMessage } from './errors'
import { Alert, SelectField } from './ui'

/** Where a successor comes from: the members of one home group, or of a whole church. A group
 *  that is not known yet (`undefined`) asks for nothing. */
export type SuccessorScope = { group: string | undefined } | { church: string }

/** The person being replaced: their id, or (where only their name is known) a test for their row. */
export type LeftOut = string | ((member: MemberRow) => boolean)

const isLeftOut = (member: MemberRow, leftOut: LeftOut | undefined) =>
  typeof leftOut === 'function' ? leftOut(member) : member.id === leftOut

/** Who may be chosen as a successor. This is the one place that decides it, for every screen that
 *  hands a group or a church on: today anyone on the list but the person being replaced. The server
 *  decides in the end, and refuses anyone else in words (see `successorRefused`). */
function mayBeChosen(member: MemberRow, leftOut: LeftOut | undefined): boolean {
  return !isLeftOut(member, leftOut)
}

/** The members a successor can be chosen from. Only the first page of the list is asked for, so a
 *  long list is cut, and `cut` says by how much so the screen can say so. */
export function useSuccessors({
  scope,
  leaveOut,
  enabled = true,
}: {
  scope: SuccessorScope
  leaveOut?: LeftOut
  enabled?: boolean
}) {
  // The same keys as the members list, so a change anywhere (`['members']`) reloads these too.
  const church = 'church' in scope ? scope.church : undefined
  const group = 'group' in scope ? scope.group : undefined
  // A scope that is not known yet gets a key of its own outside `['members']`. Coalescing it
  // to `''` would share the key of the whole members list, whose cached rows a disabled query
  // still returns.
  const query = useQuery({
    queryKey: church
      ? ['members', 1, '', '', church]
      : group
        ? ['members', 1, '', group]
        : ['successors', 'no-scope'],
    queryFn: () =>
      church ? fetchMembers(1, undefined, undefined, church) : fetchMembers(1, undefined, group),
    enabled: enabled && (church !== undefined || group !== undefined),
  })
  const items = query.data?.items ?? []
  return {
    query,
    /** Who may be chosen, in the order of the list. */
    choices: items.filter((m) => mayBeChosen(m, leaveOut)),
    /** The row of the person being replaced, when it is on the first page. */
    replaced: items.find((m) => isLeftOut(m, leaveOut)),
    /** How many of how many are shown, when the list is longer than its first page. */
    cut:
      query.data && query.data.total > query.data.items.length
        ? { count: query.data.items.length, total: query.data.total }
        : null,
  }
}

export type Successors = ReturnType<typeof useSuccessors>

/** The words for a successor the server refuses because they are not a member of the scope.
 *  `null` for any other refusal, which the screen puts in its own words. */
export function successorRefused(error: unknown, words: StringKey): string | null {
  return error instanceof ApiError && error.code === 'successor_not_member' ? t(words) : null
}

/** The choices of a successor list: "choose" first (or what choosing nobody means), then each
 *  member with their status, so two people of the same name can be told apart. */
export function successorOptions(rows: readonly MemberRow[], choose: string) {
  return [
    { value: '', label: choose },
    ...rows.map((m) => ({ value: m.id, label: `${m.full_name} · ${t(`status.${m.status}`)}` })),
  ]
}

const wideClass = (base: string, wide: boolean | undefined) => (wide ? `${base} span-2` : base)

/** Said while the members load. */
export function SuccessorsLoading({ wide }: { wide?: boolean }) {
  return (
    <p role="status" className={wideClass('muted', wide)}>
      {t('loading')}
    </p>
  )
}

/** Said when the members could not be loaded, with a way to ask again. Not focused: it appears
 *  without anything having been submitted. */
export function SuccessorsFailed({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Alert kind="error">
      <p>{errorMessage(error)}</p>
      <button type="button" className="btn btn-quiet" onClick={onRetry}>
        {t('common.retry')}
      </button>
    </Alert>
  )
}

/** "Only the first N of M are shown", when a list is longer than its first page. */
export function CutNote({
  data,
  more,
  wide,
}: {
  data: { total: number; items: readonly unknown[] } | undefined
  more: StringKey
  wide?: boolean
}) {
  if (!data || data.total <= data.items.length) return null
  return (
    <p className={wideClass('hint', wide)}>
      {t(more, { count: data.items.length, total: data.total })}
    </p>
  )
}

/** The choice of a successor from `useSuccessors`: what loading or failing says (unless the
 *  screen says it once for several lists, `status={false}`), the note on a cut list, and then
 *  the list, or `nobody` when there is no one to choose. */
export function SuccessorPicker({
  successors,
  label,
  name,
  value,
  onChange,
  choose,
  more,
  nobody,
  wide,
  status = true,
  noteAfter = false,
}: {
  successors: Successors
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  /** The first, empty choice ("Choose a member…"). */
  choose: string
  /** The words of the note on a cut list; they take `count` and `total`. */
  more: StringKey
  /** What is shown when nobody may be chosen. */
  nobody?: ReactNode
  /** Spans both columns of a `form-grid`. */
  wide?: boolean
  /** Shows the loading and the failure here. */
  status?: boolean
  /** Puts the note under the list instead of above it. */
  noteAfter?: boolean
}) {
  const { query, choices } = successors
  if (query.isPending) return status ? <SuccessorsLoading wide={wide} /> : null
  if (query.isError) {
    return status ? (
      <SuccessorsFailed error={query.error} onRetry={() => void query.refetch()} />
    ) : null
  }
  const note = <CutNote data={query.data} more={more} wide={wide} />
  return (
    <>
      {!noteAfter && note}
      {choices.length === 0 ? (
        nobody
      ) : (
        <SelectField
          label={label}
          name={name}
          value={value}
          onChange={onChange}
          options={successorOptions(choices, choose)}
        />
      )}
      {noteAfter && note}
    </>
  )
}
