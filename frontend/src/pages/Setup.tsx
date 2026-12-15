import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

import { ApiError } from '../api/http'
import { completeSetup, lookupSetup } from '../api/setup'
import type { SetupView } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { t } from '../i18n'
import { PERSON_HOME, PERSON_SIGN_IN } from '../portals/config'
import { errorMessage, serverFieldErrors } from '../shared/errors'
import { Alert, PasswordField, TextAreaField, TextField } from '../shared/ui'
import { usePageTitle } from '../shared/usePageTitle'
import {
  setupConditionSchema,
  setupOwnerSchema,
  setupPersonSchema,
  validate,
  type FieldErrors,
} from '../shared/validation'

type Details = { full_name: string; email: string; mobile_number: string }

/** Setting Skills up from the initial config (story S100, docs/verification.md "Creating a
 *  church"). With the one-time code from the server log, the OWNER enters their own details and
 *  password, the real details of each leader, and confirms the wording of the conditions. */
export default function Setup() {
  usePageTitle(t('setup.title'))
  const { signInPerson } = useAuth()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [view, setView] = useState<SetupView | null>(null)
  const [owner, setOwner] = useState<Details & { password: string }>({
    full_name: '',
    email: '',
    mobile_number: '',
    password: '',
  })
  const [people, setPeople] = useState<Record<string, Details>>({})
  const [conditions, setConditions] = useState<string[]>([])
  const [providerConditions, setProviderConditions] = useState<string[]>([])
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function openSetup(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    if (!code.trim()) {
      setErrors({ code: t('validation.required') })
      return
    }
    setErrors({})
    setBusy(true)
    try {
      const found = await lookupSetup(code)
      const [first, ...others] = found.people
      setView(found)
      setOwner({
        full_name: first.name,
        email: first.email,
        mobile_number: first.mobile_number,
        password: '',
      })
      setPeople(
        Object.fromEntries(
          others.map((p) => [
            p.id,
            { full_name: p.name, email: p.email, mobile_number: p.mobile_number },
          ]),
        ),
      )
      setConditions(found.searcher_conditions)
      setProviderConditions(found.provider_conditions)
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === 'invalid_setup_code'
          ? t('setup.code.bad')
          : errorMessage(error),
      )
    } finally {
      setBusy(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!view) return
    setFormError(null)
    const found: FieldErrors = {}
    const ownerResult = validate(setupOwnerSchema, owner)
    if (!ownerResult.ok) {
      for (const [field, message] of Object.entries(ownerResult.errors))
        found[`owner.${field}`] = message
    }
    for (const [id, details] of Object.entries(people)) {
      const result = validate(setupPersonSchema, details)
      if (!result.ok) {
        for (const [field, message] of Object.entries(result.errors))
          found[`${id}.${field}`] = message
      }
    }
    conditions.forEach((wording, index) => {
      const result = validate(setupConditionSchema, { wording })
      if (!result.ok) found[`condition.${index}`] = result.errors.wording
    })
    providerConditions.forEach((wording, index) => {
      const result = validate(setupConditionSchema, { wording })
      if (!result.ok) found[`providerCondition.${index}`] = result.errors.wording
    })
    if (conditions.length === 0) found['condition.0'] = t('validation.required')
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }
    setErrors({})
    setBusy(true)
    try {
      await completeSetup({
        code,
        owner: {
          name: owner.full_name.trim(),
          email: owner.email.trim(),
          mobile_number: owner.mobile_number.trim(),
          password: owner.password,
        },
        people: Object.entries(people).map(([id, details]) => ({
          id,
          name: details.full_name.trim(),
          email: details.email.trim(),
          mobile_number: details.mobile_number.trim(),
        })),
        searcher_conditions: conditions.map((wording) => wording.trim()),
        provider_conditions: providerConditions.map((wording) => wording.trim()),
      })
    } catch (error) {
      setBusy(false)
      const fields = serverFieldErrors(error)
      if (Object.keys(fields).length > 0) setErrors(fields)
      setFormError(
        error instanceof ApiError && error.code === 'invalid_setup_code'
          ? t('setup.code.bad')
          : errorMessage(error),
      )
      return
    }
    // Setup is complete: the code no longer works. Sign in; if that fails, the sign-in page.
    try {
      await signInPerson({ email: owner.email.trim(), password: owner.password })
      setDone(true)
    } catch {
      navigate(PERSON_SIGN_IN)
    } finally {
      setBusy(false)
    }
  }

  const setOwnerField = (field: keyof typeof owner) => (value: string) =>
    setOwner((current) => ({ ...current, [field]: value }))
  const setPersonField = (id: string, field: keyof Details) => (value: string) =>
    setPeople((current) => ({ ...current, [id]: { ...current[id], [field]: value } }))

  if (done) {
    return (
      <div className="container">
        <div className="card auth-card">
          <h1>{t('setup.done.title')}</h1>
          <Alert kind="success">{t('setup.done.text')}</Alert>
          <p>
            <button type="button" className="btn btn-primary" onClick={() => navigate(PERSON_HOME)}>
              {t('setup.done.continue')}
            </button>
          </p>
        </div>
      </div>
    )
  }

  if (!view) {
    return (
      <div className="container">
        <div className="card auth-card">
          <h1>{t('setup.title')}</h1>
          <form onSubmit={openSetup} noValidate className="form-grid">
            <p className="lead span-2">{t('setup.code.lead')}</p>
            {formError && (
              <Alert kind="error" focus>
                {formError}
              </Alert>
            )}
            <TextField
              className="span-2"
              label={t('setup.code')}
              name="code"
              autoComplete="off"
              value={code}
              onChange={setCode}
              error={errors.code}
            />
            <div className="form-actions span-2">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {t('setup.code.submit')}
              </button>
            </div>
          </form>
        </div>
      </div>
    )
  }

  const [ownerView, ...others] = view.people
  return (
    <div className="container">
      <div className="card">
        <h1>{t('setup.title')}</h1>
        <form onSubmit={submit} noValidate className="form-grid">
          <p className="lead span-2">{t('setup.lead', { church: view.church })}</p>
          {formError && (
            <Alert kind="error" focus>
              {formError}
            </Alert>
          )}

          <fieldset className="span-2 form-grid">
            <legend>{t('setup.owner')}</legend>
            <p className="hint span-2">
              {t('setup.owner.hint', { church: view.church })}{' '}
              {ownerView.leads
                ? t('setup.leads', { group: ownerView.leads })
                : t('setup.member', { group: ownerView.home_group })}
            </p>
            <TextField
              label={t('field.fullName')}
              name="owner.full_name"
              autoComplete="name"
              value={owner.full_name}
              onChange={setOwnerField('full_name')}
              error={errors['owner.full_name']}
            />
            <TextField
              label={t('field.email')}
              name="owner.email"
              type="email"
              autoComplete="email"
              value={owner.email}
              onChange={setOwnerField('email')}
              error={errors['owner.email']}
            />
            <TextField
              label={t('field.mobile')}
              placeholder={t('field.mobilePlaceholder')}
              name="owner.mobile_number"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={owner.mobile_number}
              onChange={setOwnerField('mobile_number')}
              error={errors['owner.mobile_number']}
            />
            <PasswordField
              label={t('field.newPassword')}
              name="owner.password"
              autoComplete="new-password"
              hint={t('field.passwordHint')}
              value={owner.password}
              onChange={setOwnerField('password')}
              error={errors['owner.password']}
            />
          </fieldset>

          {others.map((person) => (
            <fieldset key={person.id} className="span-2 form-grid">
              <legend>
                {person.role === 'host'
                  ? t('setup.host', { group: person.home_group })
                  : t('setup.leader', { group: person.leads ?? person.home_group })}
              </legend>
              <TextField
                label={t('field.fullName')}
                name={`${person.id}.full_name`}
                value={people[person.id]?.full_name ?? ''}
                onChange={setPersonField(person.id, 'full_name')}
                error={errors[`${person.id}.full_name`]}
              />
              <TextField
                label={t('field.email')}
                name={`${person.id}.email`}
                type="email"
                value={people[person.id]?.email ?? ''}
                onChange={setPersonField(person.id, 'email')}
                error={errors[`${person.id}.email`]}
              />
              <TextField
                label={t('field.mobile')}
                placeholder={t('field.mobilePlaceholder')}
                name={`${person.id}.mobile_number`}
                type="tel"
                inputMode="tel"
                value={people[person.id]?.mobile_number ?? ''}
                onChange={setPersonField(person.id, 'mobile_number')}
                error={errors[`${person.id}.mobile_number`]}
              />
            </fieldset>
          ))}

          <ConditionList
            title={t('setup.conditions')}
            hint={t('setup.conditions.hint')}
            prefix="condition"
            wordings={conditions}
            onChange={setConditions}
            errors={errors}
            keepOne
          />
          <ConditionList
            title={t('setup.providerConditions')}
            hint={t('setup.providerConditions.hint')}
            prefix="providerCondition"
            wordings={providerConditions}
            onChange={setProviderConditions}
            errors={errors}
          />

          <div className="form-actions span-2">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? t('setup.working') : t('setup.submit')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/** One list of conditions to confirm or edit: the searcher conditions (at least one), or the
 *  provider conditions, the extra ones a provider also meets (D-66), which may be none. */
function ConditionList({
  title,
  hint,
  prefix,
  wordings,
  onChange,
  errors,
  keepOne = false,
}: {
  title: string
  hint: string
  prefix: 'condition' | 'providerCondition'
  wordings: string[]
  onChange: (next: string[]) => void
  errors: FieldErrors
  keepOne?: boolean
}) {
  const label = prefix === 'condition' ? 'setup.condition' : 'setup.providerCondition'
  return (
    <>
      <h2 className="span-2">{title}</h2>
      <p className="hint span-2">{hint}</p>
      {wordings.map((wording, index) => (
        <div key={index} className="span-2">
          <TextAreaField
            label={t(label, { number: index + 1 })}
            name={`${prefix}.${index}`}
            rows={2}
            maxLength={500}
            value={wording}
            onChange={(value) => onChange(wordings.map((c, i) => (i === index ? value : c)))}
            error={errors[`${prefix}.${index}`]}
          />
          {(!keepOne || wordings.length > 1) && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => onChange(wordings.filter((_, i) => i !== index))}
            >
              {t(`${label}.remove`, { number: index + 1 })}
            </button>
          )}
        </div>
      ))}
      {wordings.length < 20 && (
        <div className="span-2">
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => onChange([...wordings, ''])}
          >
            {t(`${label}.add`)}
          </button>
        </div>
      )}
    </>
  )
}
