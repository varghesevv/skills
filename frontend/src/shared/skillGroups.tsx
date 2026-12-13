import { t } from '../i18n'

export type SkillEntry<T> = { group: string | null; items: T[] }

/**
 * Skills named "group: part", such as "Real estate: Renting", sit together under their group's
 * name, ahead of every other skill, which stands alone. The order within each is kept.
 */
export function groupSkills<T>(items: T[], name: (item: T) => string): SkillEntry<T>[] {
  const entries: SkillEntry<T>[] = []
  for (const item of items) {
    const full = name(item)
    const colon = full.indexOf(':')
    const group = colon > 0 ? full.slice(0, colon).trim() : null
    const same = group === null ? undefined : entries.find((entry) => entry.group === group)
    if (same) same.items.push(item)
    else entries.push({ group, items: [item] })
  }
  return [
    ...entries.filter((entry) => entry.group !== null),
    ...entries.filter((entry) => entry.group === null),
  ]
}

/** The part of "group: part" shown under its group ("Renting"); a plain name as it is. */
export function skillPart(name: string): string {
  const colon = name.indexOf(':')
  return colon > 0 ? name.slice(colon + 1).trim() : name
}

/** Whether a skill matches what was typed in a skill search box (any case, any part). */
export function skillMatches(name: string, typed: string): boolean {
  const query = typed.trim().toLowerCase()
  return query === '' || name.toLowerCase().includes(query)
}

/** A box to find a skill by name, with a magnifier inside it. */
export function SkillSearchBox({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="skill-search">
      <svg
        className="skill-search-icon"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </svg>
      <input
        type="search"
        aria-label={t('search.findSkill')}
        placeholder={t('search.findSkill')}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
