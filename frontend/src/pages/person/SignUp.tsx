import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'

import { fetchAppConfig } from '../../api/app'
import { fetchChurches, fetchHomeGroups, lookupInvitation, signupRequest } from '../../api/person'
import type { AppliedStatus, InvitationInfo } from '../../api/types'
import { t } from '../../i18n'
import { PERSON_SIGN_IN, PERSON_SIGN_UP } from '../../portals/config'
import { errorMessage, serverFieldErrors } from '../../shared/errors'
import { GroupsMap } from '../../shared/GroupsMap'
import { isFull, placesLeft } from '../../shared/places'
import { formatMeeting } from '../../shared/meeting'
import {
  Alert,
  CheckboxField,
  LoadingScreen,
  PasswordField,
  TextAreaField,
  TextField,
} from '../../shared/ui'
import { usePageTitle } from '../../shared/usePageTitle'
import { signupDetailsSchema, validate, type FieldErrors } from '../../shared/validation'
import { applyTerms } from '../../terminology/terms'
import { checkHome, EMPTY_HOME, HomeFields, type HomeDraft } from './Volunteer'

type Step = 'details' | 'church' | 'group' | 'status'

const APPLIED: readonly AppliedStatus[] = ['searcher', 'provider']

/** The choice for someone who does not know which group to join: the leaders place them. */
const PLACE_ME = 'place-me'

type Invitation =
  | { state: 'none' }
  | { state: 'checking' }
  | { state: 'ok'; info: InvitationInfo }
  | { state: 'bad' }

/**
 * Joining: about you, then the church and the home group (a group invitation link skips both),
 * then whether to find providers or offer skills. The new person is pending until the leader of
 * the chosen home group admits them.
 */
export default function SignUp() {
  usePageTitle(t('member.signUp.title'))
  // The line on what Skills is for may come from initial.json (`purpose`); else the app's own.
  const appConfig = useQuery({
    queryKey: ['app-config'],
    queryFn: fetchAppConfig,
    staleTime: 300_000,
  })
  const purpose = appConfig.data?.purpose
  const { token } = useParams()
  const [invitation, setInvitation] = useState<Invitation>(
    token ? { state: 'checking' } : { state: 'none' },
  )
  const [step, setStep] = useState<Step>('details')
  const [details, setDetails] = useState({
    full_name: '',
    email: '',
    mobile_number: '',
    password: '',
  })
  const [churchId, setChurchId] = useState('')
  const [groupId, setGroupId] = useState('')
  const [applied, setApplied] = useState<AppliedStatus>('searcher')
  // A few words to the leader: who they are and why they would like to join the group.
  const [introduction, setIntroduction] = useState('')
  // Offering their home as they join (decision D-57): it can be used once they are admitted.
  const [hosting, setHosting] = useState(false)
  const [home, setHome] = useState<HomeDraft>(EMPTY_HOME)
  const [homeErrors, setHomeErrors] = useState<{ slot?: string; capacity?: string }>({})
  // Their own area, for someone asking the leaders to place them in a group near them.
  const [placementArea, setPlacementArea] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!token) return
    let cancelled = false
    lookupInvitation(token).then(
      (info) => !cancelled && setInvitation({ state: 'ok', info }),
      () => !cancelled && setInvitation({ state: 'bad' }),
    )
    return () => {
      cancelled = true
    }
  }, [token])

  const invited = invitation.state === 'ok'
  const placing = !invited && groupId === PLACE_ME
  const steps: Step[] = invited ? ['details', 'status'] : ['details', 'church', 'group', 'status']
  const index = steps.indexOf(step)

  const churches = useQuery({
    queryKey: ['churches'],
    queryFn: fetchChurches,
    enabled: step === 'church',
  })
  const groups = useQuery({
    queryKey: ['home-groups', churchId],
    queryFn: () => fetchHomeGroups(churchId),
    enabled: step === 'group' && churchId !== '',
  })

  if (invitation.state === 'checking') {
    return (
      <div className="container">
        <LoadingScreen />
      </div>
    )
  }
  if (done) {
    return (
      <div className="container">
        <div className="card auth-card">
          <h1>{t('signup.done.title')}</h1>
          <Alert kind="success">{placing ? t('signup.done.placing') : t('signup.done.text')}</Alert>
          <p>
            <Link className="btn btn-primary" to={PERSON_SIGN_IN}>
              {t('member.signIn.title')}
            </Link>
          </p>
        </div>
      </div>
    )
  }

  const chosenLeader = groups.data?.items.find((group) => group.id === groupId)?.leader_name ?? ''

  function go(offset: number) {
    setFormError(null)
    setStep(steps[Math.min(Math.max(index + offset, 0), steps.length - 1)])
  }

  function next() {
    setFormError(null)
    if (step === 'details') {
      const result = validate(signupDetailsSchema, details)
      if (!result.ok) {
        setErrors(result.errors)
        return
      }
      setErrors({})
    }
    if (step === 'church' && !churchId) return setFormError(t('signup.church.choose'))
    if (step === 'group' && !groupId) return setFormError(t('signup.group.choose'))
    if (step === 'group' && placing && placementArea.trim().length < 2) {
      setErrors({ placement_area: t('signup.placementArea.required') })
      return
    }
    go(1)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (step !== 'status') return next()
    if (introduction.trim() === '') {
      setErrors({ introduction: t('signup.introduce.required') })
      return
    }
    const offered = hosting ? checkHome(home) : null
    if (offered) {
      setHomeErrors(offered.errors)
      if (!offered.home) return
    }
    const result = validate(signupDetailsSchema, details)
    if (!result.ok) {
      setErrors(result.errors)
      setStep('details')
      return
    }
    setBusy(true)
    setFormError(null)
    try {
      await signupRequest({
        ...result.data,
        requested_status: applied,
        introduction: introduction.trim(),
        ...(offered?.home ? { home_offer: offered.home } : {}),
        ...(token && invited
          ? { invitation_token: token }
          : placing
            ? { church_id: churchId, placement_area: placementArea.trim() }
            : { home_group_id: groupId }),
      })
      setDone(true)
    } catch (error) {
      const fields = serverFieldErrors(error)
      if (Object.keys(fields).length > 0) {
        setErrors(fields)
        setStep('details')
      }
      setFormError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  const stepName = t(`signup.step.${step}`)
  return (
    <div className="container">
      <div className="card auth-card">
        <h1>{t('member.signUp.title')}</h1>
        <p className="lead">{purpose ? applyTerms(purpose) : t('signup.tagline')}</p>
        <p>{t('member.signUp.lead')}</p>
        {invitation.state === 'ok' && invitation.info.places_left === 0 && (
          <Alert kind="error">{t('signup.invitationFull')}</Alert>
        )}
        {invitation.state === 'ok' && invitation.info.places_left !== 0 && (
          <Alert kind="info">
            {t('signup.invited', {
              group: invitation.info.home_group_name,
              church: invitation.info.church_name,
              leader: invitation.info.leader_name,
            })}
            {invitation.info.area && ` ${t('signup.invitedArea', { area: invitation.info.area })}`}
            {invitation.info.meeting &&
              ` ${t('signup.invitedMeeting', { when: formatMeeting(invitation.info.meeting) })}`}
          </Alert>
        )}
        {invitation.state === 'bad' && (
          <Alert kind="error">
            {t('signup.invitationBad')}{' '}
            <Link to={PERSON_SIGN_UP}>{t('signup.chooseYourself')}</Link>
          </Alert>
        )}
        <p className="step-label" aria-live="polite">
          {t('signup.step', { number: index + 1, total: steps.length, name: stepName })}
        </p>
        <form onSubmit={submit} noValidate className="form-grid">
          {formError && (
            <Alert kind="error" focus>
              {formError}
            </Alert>
          )}
          {step === 'details' && (
            <>
              <TextField
                className="span-2"
                label={t('field.fullName')}
                name="full_name"
                autoComplete="name"
                value={details.full_name}
                onChange={(value) => setDetails((current) => ({ ...current, full_name: value }))}
                error={errors.full_name}
              />
              <TextField
                className="span-2"
                label={t('field.email')}
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                value={details.email}
                onChange={(value) => setDetails((current) => ({ ...current, email: value }))}
                error={errors.email}
              />
              <TextField
                className="span-2"
                label={t('field.mobile')}
                placeholder={t('field.mobilePlaceholder')}
                name="mobile_number"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={details.mobile_number}
                onChange={(value) =>
                  setDetails((current) => ({ ...current, mobile_number: value }))
                }
                error={errors.mobile_number}
              />
              <PasswordField
                className="span-2"
                label={t('field.newPassword')}
                name="password"
                autoComplete="new-password"
                hint={t('field.passwordHint')}
                value={details.password}
                onChange={(value) => setDetails((current) => ({ ...current, password: value }))}
                error={errors.password}
              />
            </>
          )}
          {step === 'church' && (
            <fieldset className="span-2 choice-list">
              <legend>{t('signup.church.choose')}</legend>
              {churches.isPending && <LoadingScreen />}
              {churches.data?.items.length === 0 && <p>{t('signup.none.church')}</p>}
              {churches.isError && <Alert kind="error">{errorMessage(churches.error)}</Alert>}
              {churches.data?.items.map((church) => (
                <label key={church.id} className="choice">
                  <input
                    type="radio"
                    name="church"
                    value={church.id}
                    checked={churchId === church.id}
                    onChange={() => {
                      setChurchId(church.id)
                      setGroupId('')
                    }}
                  />
                  {church.name}
                </label>
              ))}
            </fieldset>
          )}
          {step === 'group' && (
            <fieldset className="span-2 choice-list">
              <legend>{t('signup.group.choose')}</legend>
              {groups.isPending && <LoadingScreen />}
              {groups.data?.items.length === 0 && <p>{t('signup.none.group')}</p>}
              {groups.isError && <Alert kind="error">{errorMessage(groups.error)}</Alert>}
              {groups.data && <GroupsMap groups={groups.data.items} />}
              {groups.data?.items.map((group) => (
                <label key={group.id} className="choice">
                  <input
                    type="radio"
                    name="group"
                    value={group.id}
                    checked={groupId === group.id}
                    disabled={isFull(group)}
                    onChange={() => setGroupId(group.id)}
                  />
                  <span>
                    {group.name}
                    <small>
                      {' '}
                      {t('signup.group.leader', { name: group.leader_name })}
                      {` · ${group.area ?? t('signup.group.noArea')}`}
                      {group.meeting && ` · ${formatMeeting(group.meeting)}`}
                      {group.places_left !== null &&
                        group.places_left !== undefined &&
                        ` · ${placesLeft(group.places_left)}`}
                    </small>
                  </span>
                </label>
              ))}
              {groups.isSuccess && (
                <label className="choice">
                  <input
                    type="radio"
                    name="group"
                    value={PLACE_ME}
                    checked={groupId === PLACE_ME}
                    onChange={() => setGroupId(PLACE_ME)}
                  />
                  <span>
                    {t('signup.group.placeMe')}
                    <small> {t('signup.group.placeMeHint')}</small>
                  </span>
                </label>
              )}
            </fieldset>
          )}
          {step === 'group' && placing && (
            <TextField
              className="span-2"
              label={t('signup.placementArea')}
              name="placement_area"
              maxLength={120}
              hint={t('signup.placementArea.hint')}
              value={placementArea}
              onChange={(value) => {
                setPlacementArea(value)
                if (errors.placement_area) setErrors({})
              }}
              error={errors.placement_area}
            />
          )}
          {step === 'status' && (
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
              <p className="hint">{t('signup.apply.hint')}</p>
            </fieldset>
          )}
          {step === 'status' && (
            <div className="span-2 introduce">
              <TextAreaField
                label={
                  placing
                    ? t('signup.introduce.leaders')
                    : t('signup.introduce.label', {
                        leader: invited ? invitation.info.leader_name : chosenLeader,
                      })
                }
                name="introduction"
                rows={6}
                maxLength={2000}
                value={introduction}
                onChange={(value) => {
                  setIntroduction(value)
                  if (errors.introduction) {
                    setErrors((current) => {
                      const rest = { ...current }
                      delete rest.introduction
                      return rest
                    })
                  }
                }}
                error={errors.introduction}
              />
              <p className="hint">{t('signup.introduce.hint')}</p>
              <CheckboxField
                label={t('volunteer.join.offer')}
                name="offer_home"
                checked={hosting}
                onChange={setHosting}
              />
              {hosting && (
                <div className="form-grid">
                  <HomeFields value={home} onChange={setHome} errors={homeErrors} />
                </div>
              )}
            </div>
          )}
          <div className="form-actions span-2">
            {index > 0 && (
              <button type="button" className="btn btn-quiet" onClick={() => go(-1)}>
                {t('signup.back')}
              </button>
            )}
            {step === 'status' ? (
              // Its own key: reusing the Next button's element would turn the click on Next
              // into a submit, sending the application as soon as the last step opens.
              <button key="submit" type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? t('signup.working') : t('signup.submit')}
              </button>
            ) : (
              <button key="next" type="button" className="btn btn-primary" onClick={next}>
                {t('signup.next')}
              </button>
            )}
          </div>
        </form>
        <p>
          {t('member.signUp.haveAccount')}{' '}
          <Link to={PERSON_SIGN_IN}>{t('member.signIn.title')}</Link>
        </p>
      </div>
    </div>
  )
}
