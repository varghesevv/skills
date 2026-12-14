import { z } from 'zod'

import { t, type StringKey } from '../i18n'

// These rules mirror backend/app/schemas/auth.py. The server stays the authority; the client
// only saves a round trip. Field names match the API so server field errors line up.

export const MIN_PASSWORD_LENGTH = 10
export const MAX_PASSWORD_LENGTH = 128

const email = z
  .string()
  .trim()
  .min(1, 'validation.required')
  .max(254, 'validation.email')
  .email('validation.email')

const fullName = z.string().trim().min(2, 'validation.fullName').max(200, 'validation.fullName')

const mobile = z
  .string()
  .transform((value) => value.replace(/[ -]/g, ''))
  .pipe(z.string().regex(/^\+[0-9]{7,15}$/, 'validation.mobile'))

const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, 'validation.passwordShort')
  .max(MAX_PASSWORD_LENGTH, 'validation.passwordLong')

const optionalText = z.string().trim().max(100, 'validation.tooLong')

export const providerProfileSchema = z.object({
  full_name: fullName,
  mobile_number: mobile,
  whatsapp_availability: z.boolean(),
  nationality: optionalText,
  primary_language: optionalText,
  // Up to 8 digits and 2 decimals, as the API stores numeric(10,2). Empty means no rate.
  rate_per_hour: z
    .string()
    .trim()
    .regex(/^(\d{1,8}(\.\d{1,2})?)?$/, 'validation.rate'),
  is_rate_negotiable: z.boolean(),
  business_address: z.string().trim().max(300, 'validation.tooLong'),
  // Whole kilometres, 1 to 500. Empty means not said.
  travel_radius_km: z
    .string()
    .trim()
    .regex(/^([1-9]\d{0,2})?$/, 'validation.radius')
    .refine((value) => value === '' || Number(value) <= 500, 'validation.radius'),
})

export const labelNameSchema = z.object({
  label_name: z.string().trim().min(1, 'validation.required').max(100, 'validation.tooLong'),
})

export const ratingSchema = z.object({
  rating: z
    .string()
    .regex(/^[1-5]$/, 'validation.ratingChoose')
    .transform(Number),
  comment: z.string().trim().max(2000, 'validation.commentLong'),
})

export const forgotPasswordSchema = z.object({ email })

/** The login of the church trust model: no account type. */
export const personLoginSchema = z.object({
  email,
  password: z.string().min(1, 'validation.required').max(1024, 'validation.tooLong'),
})

/** About you, in the sign-up wizard; the church, group and status are chosen in other steps. */
export const signupDetailsSchema = z.object({
  full_name: fullName,
  email,
  mobile_number: mobile,
  password: newPassword,
})

/** One's own name and mobile number, on the account page. */
export const accountDetailsSchema = z.object({ full_name: fullName, mobile_number: mobile })

/** An invited ADMIN: about them and the first home group; the address is the one invited. */
export const acceptInvitationSchema = z.object({
  full_name: fullName,
  mobile_number: mobile,
  password: newPassword,
  home_group_name: z.string().trim().min(2, 'validation.orgName').max(200, 'validation.orgName'),
  home_group_area: z.string().trim().min(2, 'validation.area').max(120, 'validation.area'),
})

export const resetPasswordSchema = z.object({ new_password: newPassword })

/** Setup from the initial config: the OWNER's own details and password. */
export const setupOwnerSchema = signupDetailsSchema

/** Setup: the real details of a leader named in the initial config. */
export const setupPersonSchema = z.object({ full_name: fullName, email, mobile_number: mobile })

/** Setup: the wording of one verification condition. */
export const setupConditionSchema = z.object({
  wording: z.string().trim().min(1, 'validation.required').max(500, 'validation.tooLong'),
})

export type FieldErrors = Record<string, string>

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors }

/** Run a schema and return translated messages keyed by field name. */
export function validate<S extends z.ZodTypeAny>(
  schema: S,
  values: unknown,
): ValidationResult<z.output<S>> {
  const result = schema.safeParse(values)
  if (result.success) return { ok: true, data: result.data as z.output<S> }
  const errors: FieldErrors = {}
  for (const issue of result.error.issues) {
    const field = issue.path.join('.')
    if (!(field in errors)) errors[field] = t(issue.message as StringKey)
  }
  return { ok: false, errors }
}
