// The words used for the three kinds of people, chosen per installation (see profiles.json).
// Screen text uses tokens such as {organisation}. The *_path values stay in the profiles (the
// backend serves them in GET /app/config), but no web address is built from them any more (D-47).

import profiles from './profiles.json'

type Profile = Record<string, string>

const PROFILES = profiles as Record<string, Profile>
export const DEFAULT_PROFILE = 'default'

let active: Profile = PROFILES[DEFAULT_PROFILE]

/** Use the named profile; an unknown name falls back to the default one. */
export function setProfile(name: string | undefined): void {
  const wanted = (name ?? '').trim()
  if (wanted && PROFILES[wanted]) {
    active = PROFILES[wanted]
    return
  }
  if (wanted) console.warn(`Unknown terminology profile "${wanted}"; using "${DEFAULT_PROFILE}".`)
  active = PROFILES[DEFAULT_PROFILE]
}

/** One value of the active profile, for example term('organisation'). */
export function term(key: string): string {
  const value = active[key] ?? PROFILES[DEFAULT_PROFILE][key]
  if (value === undefined) throw new Error(`Unknown term: ${key}`)
  return value
}

const KINDS = [
  'organisation',
  'workhost',
  'freelancer',
  'homegroup',
  'verifier',
  'admin',
  'owner',
] as const

function article(word: string): string {
  return /^[aeiou]/i.test(word) ? 'an' : 'a'
}

function lowerFirst(word: string): string {
  return word.charAt(0).toLowerCase() + word.slice(1)
}

function upperFirst(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1)
}

/**
 * Replaces the term tokens in a text:
 *   {organisation}  -> "church" (lower case)     {Organisation}  -> "Church" (as written)
 *   {organisations} -> "churches"                 {Organisations} -> "Churches"
 *   {a_organisation} -> "a church" / "an organisation"   {A_organisation} -> "A church"
 * The same works for workhost and freelancer. Other {names} are left for t() parameters.
 */
export function applyTerms(text: string): string {
  return text.replace(/\{(A_|a_)?([A-Za-z]+)\}/g, (match, prefix: string | undefined, name) => {
    const lower = lowerFirst(name)
    const base = lower.endsWith('s') ? lower.slice(0, -1) : lower
    if (!(KINDS as readonly string[]).includes(base)) return match
    const written = term(lower)
    const capital = name.charAt(0) === name.charAt(0).toUpperCase()
    if (prefix) {
      const word = lowerFirst(written)
      const phrase = `${article(word)} ${word}`
      return prefix === 'A_' ? upperFirst(phrase) : phrase
    }
    return capital ? written : lowerFirst(written)
  })
}

/**
 * Reads the profile name before the app starts. The web server answers /config.json from its
 * TERMINOLOGY_PROFILE setting; in development the VITE_TERMINOLOGY_PROFILE setting is used.
 */
export async function loadTerminology(): Promise<void> {
  let name: string | undefined = import.meta.env.VITE_TERMINOLOGY_PROFILE as string | undefined
  try {
    const response = await fetch('/config.json', { cache: 'no-store' })
    if (response.ok && (response.headers.get('content-type') ?? '').includes('json')) {
      const data = (await response.json()) as { terminology?: string }
      if (data.terminology) name = data.terminology
    }
  } catch {
    // No config: keep the default.
  }
  setProfile(name)
  // The server's words win: they carry the labels of initial.json (GET /api/v1/app/config).
  try {
    const response = await fetch('/api/v1/app/config')
    if (response.ok && (response.headers.get('content-type') ?? '').includes('json')) {
      const data = (await response.json()) as { terminology?: { terms?: Record<string, string> } }
      setLabels(data.terminology?.terms)
    }
  } catch {
    // The server cannot be reached: keep the profile's words.
  }
}

/** Words that replace those of the active profile (the server's, with the labels of
 *  initial.json). Only words are taken: a value that is not text is ignored. */
export function setLabels(terms: Record<string, unknown> | undefined): void {
  if (!terms) return
  const words: Profile = {}
  for (const [key, value] of Object.entries(terms)) {
    if (typeof value === 'string' && key in PROFILES[DEFAULT_PROFILE]) words[key] = value
  }
  active = { ...active, ...words }
}
