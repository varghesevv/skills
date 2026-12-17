import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'

import {
  findPlace,
  getProfile,
  listLabels,
  replaceLabels,
  updateProfile,
} from '../../../api/provider'
import type { LabelOut, ProfileUpdate, ProviderProfile } from '../../../api/types'
import { usePerson } from '../../../auth/AuthContext'
import { t } from '../../../i18n'
import { atLeast } from '../../../shell/nav'
import { errorMessage, serverFieldErrors } from '../../../shared/errors'
import { Alert, CheckboxField, QueryBoundary, TextAreaField, TextField } from '../../../shared/ui'
import { type Pin, PinMap } from '../../../shared/PinMap'
import { usePageTitle } from '../../../shared/usePageTitle'
import { AvailabilitySection } from './AvailabilityPage'
import LabelsPage, { LABELS_KEY, LabelsSection, TimingsSection } from './LabelsPage'
import { providerProfileSchema, validate, type FieldErrors } from '../../../shared/validation'

export const PROFILE_KEY = ['provider', 'profile'] as const

type Values = {
  full_name: string
  mobile_number: string
  whatsapp_availability: boolean
  nationality: string
  primary_language: string
  rate_per_hour: string
  is_rate_negotiable: boolean
  travel_radius_km: string
  business_address: string
}

function initialValues(profile: ProviderProfile): Values {
  return {
    full_name: profile.full_name ?? '',
    mobile_number: profile.mobile_number,
    whatsapp_availability: profile.whatsapp_availability,
    nationality: profile.nationality ?? '',
    primary_language: profile.primary_language ?? '',
    rate_per_hour: profile.rate_per_hour === null ? '' : String(profile.rate_per_hour),
    is_rate_negotiable: profile.is_rate_negotiable,
    travel_radius_km: profile.travel_radius_km === null ? '' : String(profile.travel_radius_km),
    business_address: profile.business_address ?? '',
  }
}

/** The languages a provider has ticked, from their saved labels. */
function languagesOf(profile: ProviderProfile): string[] {
  return profile.labels
    .filter((item) => item.label.label_type === 'language')
    .map((item) => item.label.id)
}

function ProfileForm({ profile, labels }: { profile: ProviderProfile; labels: LabelOut[] }) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState(() => initialValues(profile))
  // The languages are labels, but they are ticked here with her other details and saved with them.
  const languages = labels.filter((label) => label.label_type === 'language')
  const [spoken, setSpoken] = useState(() => languagesOf(profile))
  const [pin, setPin] = useState<Pin | null>(profile.pin)
  // The address last looked up on the map, so leaving the box unchanged does not look it up again.
  const [placed, setPlaced] = useState(profile.business_address ?? '')
  const [notFound, setNotFound] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const save = useMutation({
    mutationFn: async (body: ProfileUpdate) => {
      const updated = await updateProfile({ ...body, pin })
      // Saving labels replaces them all, so her skills and other labels go along unchanged.
      const active = new Set(labels.map((label) => label.id))
      const others = updated.labels
        .filter((item) => item.label.label_type !== 'language' && active.has(item.label.id))
        .map((item) => ({
          label_id: item.label.id,
          level_label_id: item.level && active.has(item.level.id) ? item.level.id : null,
        }))
      await replaceLabels([
        ...others,
        ...spoken.map((id) => ({ label_id: id, level_label_id: null })),
      ])
      return getProfile()
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(PROFILE_KEY, updated)
      setValues(initialValues(updated))
      setSpoken(languagesOf(updated))
      setPin(updated.pin)
      setSaved(true)
    },
    onError: (error) => {
      setErrors(serverFieldErrors(error))
      setFormError(errorMessage(error))
    },
  })

  function set<K extends keyof Values>(name: K, value: Values[K]) {
    setSaved(false)
    setValues((current) => ({ ...current, [name]: value }))
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    setSaved(false)
    const result = validate(providerProfileSchema, values)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    const data = result.data
    save.mutate({
      full_name: data.full_name,
      mobile_number: data.mobile_number,
      whatsapp_availability: data.whatsapp_availability,
      nationality: data.nationality || null,
      primary_language: data.primary_language || null,
      rate_per_hour: data.rate_per_hour === '' ? null : Number(data.rate_per_hour),
      is_rate_negotiable: data.is_rate_negotiable,
      travel_radius_km: data.travel_radius_km === '' ? null : Number(data.travel_radius_km),
      business_address: data.business_address || null,
    })
  }

  /** Puts the pin where the business address is, when she has typed a new one. */
  async function placeAddress() {
    const address = values.business_address.trim()
    if (address.length < 3 || address === placed) return
    setPlaced(address)
    try {
      const found = await findPlace(address)
      setNotFound(found === null)
      if (found) {
        setPin(found)
        setSaved(false)
      }
    } catch {
      setNotFound(true)
    }
  }

  const whatsappDigits = values.mobile_number.replace(/\D/g, '')
  return (
    <form onSubmit={onSubmit} noValidate className="card profile-form">
      {formError && (
        <div className="span-2">
          <Alert kind="error" focus>
            {formError}
          </Alert>
        </div>
      )}
      {saved && (
        <div className="span-2">
          <Alert kind="success">{t('common.saved')}</Alert>
        </div>
      )}
      {/* Her details on the left; where she is based, on the map, on the right. */}
      <div className="home-split">
        <div className="form-grid">
          <div className="profile-pair">
            <TextField
              label={t('field.fullName')}
              name="full_name"
              autoComplete="name"
              value={values.full_name}
              onChange={(value) => set('full_name', value)}
              error={errors.full_name}
            />
            <TextField
              label={t('field.mobile')}
              placeholder={t('field.mobilePlaceholder')}
              name="mobile_number"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={values.mobile_number}
              onChange={(value) => set('mobile_number', value)}
              error={errors.mobile_number}
              className="profile-mobile"
              adornment={
                // Her number on WhatsApp, to check it opens; the digits only, as wa.me wants them.
                whatsappDigits.length >= 7 && (
                  <a
                    className="whatsapp-link"
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t('profile.whatsappLink')}
                    title={t('profile.whatsappLink')}
                  >
                    <WhatsAppIcon />
                  </a>
                )
              }
            />
          </div>
          <div className="profile-lang-row">
            <TextField
              className="profile-half"
              label={t('profile.language')}
              name="primary_language"
              value={values.primary_language}
              onChange={(value) => set('primary_language', value)}
              error={errors.primary_language}
            />
            {languages.length > 0 && (
              <fieldset className="plain-fieldset">
                <legend>{t('labels.language')}</legend>
                <div className="profile-languages">
                  {languages.map((language) => (
                    <CheckboxField
                      key={language.id}
                      label={language.label_name}
                      name={`language-${language.id}`}
                      checked={spoken.includes(language.id)}
                      onChange={(checked) => {
                        setSaved(false)
                        setSpoken((current) =>
                          checked
                            ? [...current, language.id]
                            : current.filter((id) => id !== language.id),
                        )
                      }}
                    />
                  ))}
                </div>
              </fieldset>
            )}
          </div>
          <div className="profile-rate-row">
            <TextField
              className="profile-rate"
              label={t('profile.rate')}
              name="rate_per_hour"
              inputMode="decimal"
              value={values.rate_per_hour}
              onChange={(value) => set('rate_per_hour', value)}
              error={errors.rate_per_hour}
            />
            <div className="profile-checks">
              <CheckboxField
                label={t('profile.negotiable')}
                name="is_rate_negotiable"
                checked={values.is_rate_negotiable}
                onChange={(checked) => set('is_rate_negotiable', checked)}
              />
            </div>
            <TextField
              className="profile-radius"
              label={t('profile.radius')}
              name="travel_radius_km"
              inputMode="numeric"
              value={values.travel_radius_km}
              onChange={(value) => set('travel_radius_km', value)}
              error={errors.travel_radius_km}
              adornment={<span className="input-unit">km</span>}
            />
          </div>
          <div className="span-2">
            <button type="submit" className="btn btn-primary" disabled={save.isPending}>
              {save.isPending ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </div>
        {/* Her business address, which searchers see (D-61), and her pin, which they never do
            (D-60). Typing the address moves the pin. */}
        <div className="profile-place">
          <TextField
            label={t('profile.businessAddress')}
            placeholder={t('profile.businessAddressPlaceholder')}
            name="business_address"
            autoComplete="street-address"
            maxLength={300}
            value={values.business_address}
            onChange={(value) => set('business_address', value)}
            onBlur={placeAddress}
            error={errors.business_address}
            hint={notFound ? t('profile.addressNotFound') : undefined}
          />
          <div className="field">
            <PinMap
              value={pin}
              onChange={(next) => {
                setSaved(false)
                setPin(next)
              }}
              label={t('profile.pin')}
            />
            <p className="field-hint">{t('profile.pinHint')}</p>
          </div>
        </div>
      </div>
    </form>
  )
}

const ABOUT_MAX = 500

/** Her own words about herself, which searchers see (D-62). Saved on its own: the rest of her
 *  details go back as they were last saved, and the fields left out stay as they are. */
function AboutSection({ profile }: { profile: ProviderProfile }) {
  const queryClient = useQueryClient()
  const [text, setText] = useState(profile.about_me ?? '')
  const [saved, setSaved] = useState(false)
  const save = useMutation({
    mutationFn: () =>
      updateProfile({
        full_name: profile.full_name,
        mobile_number: profile.mobile_number,
        whatsapp_availability: profile.whatsapp_availability,
        nationality: profile.nationality,
        primary_language: profile.primary_language,
        rate_per_hour: profile.rate_per_hour,
        is_rate_negotiable: profile.is_rate_negotiable,
        about_me: text.trim() || null,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(PROFILE_KEY, updated)
      setSaved(true)
    },
  })
  return (
    <section aria-labelledby="about-heading" className="profile-section">
      <h2 id="about-heading">{t('profile.about')}</h2>
      <form
        className="card stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        {saved && <Alert kind="success">{t('common.saved')}</Alert>}
        {save.isError && <Alert kind="error">{errorMessage(save.error)}</Alert>}
        <TextAreaField
          label={t('profile.about')}
          className="about-me"
          name="about_me"
          rows={5}
          maxLength={ABOUT_MAX}
          value={text}
          onChange={(value) => {
            setText(value)
            setSaved(false)
          }}
        />
        <p className="muted about-count">
          {t('profile.aboutCount', { count: text.length, max: ABOUT_MAX })}
        </p>
        <div>
          <button type="submit" className="btn btn-primary" disabled={save.isPending}>
            {save.isPending ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </form>
    </section>
  )
}

export default function ProfilePage() {
  usePageTitle(t('profile.title'))
  const query = useQuery({ queryKey: PROFILE_KEY, queryFn: getProfile })
  const labels = useQuery({ queryKey: LABELS_KEY, queryFn: listLabels })
  return (
    <>
      <h1>{t('profile.title')}</h1>
      <QueryBoundary query={query}>
        {(profile) => (
          <QueryBoundary query={labels}>
            {(available) => <ProfileForm key={profile.id} profile={profile} labels={available} />}
          </QueryBoundary>
        )}
      </QueryBoundary>
      {/* One page for everything searchers see: details, skills and labels, then times away. */}
      <LabelsSection />
      <QueryBoundary query={query}>
        {(profile) => <AboutSection key={profile.id} profile={profile} />}
      </QueryBoundary>
      <TimingsSection />
      <AvailabilitySection />
    </>
  )
}

/** The skills address: a provider sees their whole profile; a searcher who has asked to become
 *  one chooses their skills alone, as the rest of the profile is not theirs yet. */
export function SkillsOrProfile() {
  const person = usePerson()
  return atLeast(person, 'provider') ? <ProfilePage /> : <LabelsPage />
}

/** The WhatsApp mark: a speech bubble with a handset, in WhatsApp green. */
function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">
      <path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" />
      <path
        fill="#fff"
        d="M9.1 7.2c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.9 4.5 3.9 2.2.9 2.7.7 3.2.7.5-.1 1.6-.7 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.9-.9c-.3-.1-.4-.1-.6.1l-.8 1c-.2.2-.3.2-.6.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.5-1.5-1.8-.2-.3 0-.4.1-.5l.4-.5.3-.5v-.5l-.7-1.7Z"
      />
    </svg>
  )
}
