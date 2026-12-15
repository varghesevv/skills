import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'

import { fetchChurches, fetchHomeGroups, updateApplication } from '../../api/person'
import type { AppliedStatus } from '../../api/types'
import { useAuth, usePerson } from '../../auth/AuthContext'
import { t } from '../../i18n'
import { errorMessage } from '../../shared/errors'
import { GroupsMap } from '../../shared/GroupsMap'
import { formatMeeting } from '../../shared/meeting'
import { groupOption } from '../../shared/places'
import { Alert, LoadingScreen, SelectField } from '../../shared/ui'

const APPLIED: readonly AppliedStatus[] = ['searcher', 'provider']
const KEEP = ''

/** While pending, on My account: where they applied and the vouches so far, then another home
 * group (even in another church) or the other status. */
export default function ApplicationChoice() {
  const person = usePerson()
  const { setPerson } = useAuth()
  const [saved, setSaved] = useState(false)
  const appliedFor = person.requested_status ?? 'searcher'
  return (
    <>
      <section className="card">
        <h2>{t('applicant.title')}</h2>
        <dl className="facts">
          <dt>{t('applicant.church')}</dt>
          <dd>{person.church.name}</dd>
          <dt>{t('applicant.group')}</dt>
          <dd>{person.home_group?.name ?? t('applicant.group.waiting')}</dd>
          {person.leader && (
            <>
              <dt>{t('applicant.leader')}</dt>
              <dd>{person.leader.name}</dd>
            </>
          )}
          <dt>{t('applicant.applyingFor')}</dt>
          <dd>{t(`applicant.applyingFor.${appliedFor}`)}</dd>
          <dt>{t('applicant.vouches')}</dt>
          <dd>
            {person.vouch_count === 1
              ? t('applicant.vouchCount.one')
              : t('applicant.vouchCount', { count: person.vouch_count })}
          </dd>
        </dl>
      </section>
      <ChangeChoice
        key={`${person.home_group?.id}-${person.requested_status}`}
        saved={saved}
        onStart={() => setSaved(false)}
        onSaved={(updated) => {
          setPerson(updated)
          setSaved(true)
        }}
      />
    </>
  )
}

function ChangeChoice({
  saved,
  onStart,
  onSaved,
}: {
  saved: boolean
  onStart: () => void
  onSaved: (person: ReturnType<typeof usePerson>) => void
}) {
  const person = usePerson()
  const [churchId, setChurchId] = useState(person.church.id)
  const [groupId, setGroupId] = useState(KEEP)
  const [applied, setApplied] = useState<AppliedStatus>(person.requested_status ?? 'searcher')
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const churches = useQuery({ queryKey: ['churches'], queryFn: fetchChurches })
  const groups = useQuery({
    queryKey: ['home-groups', churchId],
    queryFn: () => fetchHomeGroups(churchId),
  })

  const unchanged = groupId === KEEP && applied === person.requested_status
  const loaded = churches.isSuccess && groups.isSuccess
  const otherGroups = (groups.data?.items ?? []).filter((g) => g.id !== person.home_group?.id)

  async function save(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    onStart()
    setBusy(true)
    try {
      const updated = await updateApplication({
        ...(groupId !== KEEP ? { home_group_id: groupId } : {}),
        requested_status: applied,
      })
      onSaved(updated)
    } catch (error) {
      setFormError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card">
      <h2>{t('applicant.change.title')}</h2>
      <form onSubmit={save} noValidate className="form-grid">
        {formError && (
          <Alert kind="error" focus>
            {formError}
          </Alert>
        )}
        {saved && <Alert kind="success">{t('applicant.change.saved')}</Alert>}
        {(churches.isPending || groups.isPending) && <LoadingScreen />}
        {churches.isError && (
          <Alert kind="error">
            {errorMessage(churches.error)}{' '}
            <button type="button" className="btn btn-quiet" onClick={() => void churches.refetch()}>
              {t('common.retry')}
            </button>
          </Alert>
        )}
        {groups.isError && (
          <Alert kind="error">
            {errorMessage(groups.error)}{' '}
            <button type="button" className="btn btn-quiet" onClick={() => void groups.refetch()}>
              {t('common.retry')}
            </button>
          </Alert>
        )}
        {groups.data && otherGroups.length === 0 && churchId !== person.church.id && (
          <p className="span-2">{t('signup.none.group')}</p>
        )}
        <SelectField
          className="span-2"
          label={t('applicant.change.church')}
          name="church"
          value={churchId}
          onChange={(value) => {
            setChurchId(value)
            setGroupId(KEEP)
          }}
          options={(churches.data?.items ?? []).map((c) => ({ value: c.id, label: c.name }))}
        />
        {churchId && groups.data && (
          <div className="span-2">
            <GroupsMap groups={groups.data.items} />
          </div>
        )}
        <SelectField
          className="span-2"
          label={t('applicant.group')}
          name="group"
          value={groupId}
          onChange={setGroupId}
          options={[
            ...(churchId === person.church.id
              ? [
                  {
                    value: KEEP,
                    label: person.home_group
                      ? t('applicant.change.keep')
                      : t('applicant.change.keepWaiting'),
                  },
                ]
              : [{ value: KEEP, label: t('signup.group.choose') }]),
            ...otherGroups.map((g) => {
              const option = groupOption(g)
              return {
                ...option,
                label: `${option.label} (${t('signup.group.leader', { name: g.leader_name })}${g.area ? ` · ${g.area}` : ''}${g.meeting ? ` · ${formatMeeting(g.meeting)}` : ''})`,
              }
            }),
          ]}
        />
        <fieldset className="span-2 choice-list">
          <legend>{t('signup.apply.title')}</legend>
          {APPLIED.map((status) => (
            <label key={status} className="choice">
              <input
                type="radio"
                name="applied"
                value={status}
                checked={applied === status}
                onChange={() => setApplied(status)}
              />
              {t(`signup.apply.${status}`)}
            </label>
          ))}
        </fieldset>
        <button
          type="submit"
          className="btn btn-primary span-2"
          disabled={
            busy || !loaded || unchanged || (churchId !== person.church.id && groupId === KEEP)
          }
        >
          {t('applicant.change.save')}
        </button>
      </form>
    </section>
  )
}
