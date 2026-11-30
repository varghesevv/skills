import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { ApiError } from '../api/http'
import { t } from '../i18n'
import { errorMessage, hasWords, serverFieldErrors } from './errors'

// The codes of the API are read from the specification itself, so a code added there cannot ship
// without words in the table.
const spec = readFileSync(resolve(process.cwd(), '../docs/specification/04-api.md'), 'utf8')

function listedCodes(): string[] {
  const heading = '## Error codes added by the model'
  const at = spec.indexOf(heading)
  if (at < 0) throw new Error(`no section ${heading}`)
  const next = spec.indexOf('\n## ', at + heading.length)
  const section = spec.slice(at + heading.length, next < 0 ? undefined : next)
  return [...section.matchAll(/`([a-z_]+)`/g)].map((match) => match[1])
}

const refused = (code: string, retryAfter: number | null = null) =>
  new ApiError(409, code, 'from the server', {}, retryAfter)

describe('the table of error messages', () => {
  it('has words for every code the specification lists', () => {
    const codes = listedCodes()
    // A broken heading or format would make the check pass on nothing.
    expect(codes.length).toBeGreaterThan(30)
    expect(codes.filter((code) => !hasWords(code))).toEqual([])
  })

  it('shows the words of the table', () => {
    expect(errorMessage(refused('not_pending'))).toBe(t('error.notPending'))
    expect(errorMessage(new ApiError(0, 'network_error', ''))).toBe(t('error.network'))
  })

  it('uses the words a screen passes instead, for those codes only', () => {
    const words = { successor_not_member: 'owner.error.notMember' } as const
    expect(errorMessage(refused('successor_not_member'), words)).toBe(t('owner.error.notMember'))
    expect(errorMessage(refused('state_changed'), words)).toBe(t('error.generic'))
  })

  it('shows the generic message for a code of the trust model a screen gives no words for', () => {
    expect(errorMessage(refused('successor_required'))).toBe(t('error.generic'))
    expect(errorMessage(refused('not_in_scope'))).toBe(t('error.generic'))
  })

  it('fills the placeholders a screen passes', () => {
    expect(
      errorMessage(
        refused('already_vouched'),
        { already_vouched: 'vouch.page.already' },
        {
          name: 'Ann',
        },
      ),
    ).toBe(t('vouch.page.already', { name: 'Ann' }))
  })

  it('says in minutes when to try again, at least one', () => {
    expect(errorMessage(refused('rate_limited', 300))).toBe(t('error.rateLimited', { minutes: 5 }))
    expect(errorMessage(refused('too_many_attempts', 61))).toBe(
      t('error.tooManyAttempts', { minutes: 2 }),
    )
    expect(errorMessage(refused('reveal_limit_reached', 1))).toBe(
      t('error.revealLimit', { minutes: 1 }),
    )
    // Without a Retry-After header the wait is taken as a minute.
    expect(errorMessage(refused('rate_limited'))).toBe(t('error.rateLimited', { minutes: 1 }))
  })

  it('falls back to the generic message for an unknown code or another error', () => {
    expect(errorMessage(refused('something_new'))).toBe(t('error.generic'))
    // A name an object has by itself is not a code of the table.
    expect(errorMessage(refused('constructor'))).toBe(t('error.generic'))
    expect(errorMessage(new Error('boom'))).toBe(t('error.generic'))
    expect(errorMessage(undefined)).toBe(t('error.generic'))
  })
})

describe('serverFieldErrors', () => {
  const invalid = (fields: unknown) => new ApiError(422, 'validation_error', 'invalid', { fields })

  it('keeps the first message of each field', () => {
    expect(
      serverFieldErrors(
        invalid([
          { field: 'email', message: 'Not an address' },
          { field: 'email', message: 'Second' },
          { field: 'name', message: 'Too long' },
          { field: 7, message: 'ignored' },
          { field: 'mobile' },
        ]),
      ),
    ).toEqual({ email: 'Not an address', name: 'Too long' })
  })

  it('is empty for another error or a body without a list', () => {
    expect(serverFieldErrors(refused('state_changed'))).toEqual({})
    expect(serverFieldErrors(new Error('boom'))).toEqual({})
    expect(serverFieldErrors(invalid('not a list'))).toEqual({})
  })
})
