import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { listLabels } from '../../../api/provider'
import { fetchChurches, fetchHomeGroups } from '../../../api/person'
import { SEARCH_PAGE_SIZE, searchProviders } from '../../../api/providers'
import { usePerson } from '../../../auth/AuthContext'
import { t } from '../../../i18n'
import { useDesktop } from '../../../shell/useWide'
import { useCurrency } from '../../../shared/currency'
import { SkillIcon } from '../../../shared/SkillIcon'
import { Pager, QueryBoundary, SelectField } from '../../../shared/ui'
import { usePageTitle } from '../../../shared/usePageTitle'
import { activeChips, clearedFilters } from './activeFilters'
import FilterForm from './FilterForm'
import ProviderCard from './ProviderCard'
import {
  activeFilterCount,
  apiQuery,
  EMPTY_FILTERS,
  pageFromParams,
  paramsFromValues,
  valuesFromParams,
  type FilterValues,
} from './searchParams'

/** Cards of the size of the real ones, so nothing moves when the results arrive. */
function ResultsSkeleton() {
  return (
    <ul className="result-grid plain-list" aria-hidden="true">
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <li key={n} className="card pcard pcard-skeleton" />
      ))}
    </ul>
  )
}

/** The skills to search for, in the main panel: each one ticked applies at once. */
/**
 * Skills named "group: part", such as "real estate: renting", sit together under their group's
 * name, each with its own tick, ahead of every other skill, which stands alone.
 */
function groupSkills(names: string[]): { group: string | null; names: string[] }[] {
  const entries: { group: string | null; names: string[] }[] = []
  for (const name of names) {
    const colon = name.indexOf(':')
    const group = colon > 0 ? name.slice(0, colon).trim() : null
    const same = group === null ? undefined : entries.find((entry) => entry.group === group)
    if (same) same.names.push(name)
    else entries.push({ group, names: [name] })
  }
  // Groups (such as Real estate) come first, each on a row of its own; the others follow.
  return [
    ...entries.filter((entry) => entry.group !== null),
    ...entries.filter((entry) => entry.group === null),
  ]
}

function SkillTick({
  name,
  label,
  values,
  onApply,
}: {
  name: string
  label?: string
  values: FilterValues
  onApply: (values: FilterValues) => void
}) {
  const id = `skill-${name}`
  return (
    <li className="field field-check">
      <input
        id={id}
        type="checkbox"
        checked={values.skills.includes(name)}
        onChange={(event) =>
          onApply({
            ...values,
            skills: event.target.checked
              ? [...values.skills, name]
              : values.skills.filter((item) => item !== name),
          })
        }
      />
      <label htmlFor={id} className="skill-option">
        {label === undefined && <SkillIcon name={name} />}
        {label ?? name}
      </label>
    </li>
  )
}

function SkillPicker({
  skills,
  values,
  onApply,
}: {
  skills: string[]
  values: FilterValues
  onApply: (values: FilterValues) => void
}) {
  const [query, setQuery] = useState('')
  if (skills.length === 0) return null
  // Typing narrows the list to the skills whose name holds the text; ticked ones stay in view.
  const typed = query.trim().toLowerCase()
  const shown = typed
    ? skills.filter((name) => name.toLowerCase().includes(typed) || values.skills.includes(name))
    : skills
  return (
    <fieldset className="plain-fieldset skill-picker">
      {/* No visible heading: the name is kept for screen readers. */}
      <legend className="sr-only">{t('labels.skill')}</legend>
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
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {shown.length === 0 && <p className="muted">{t('search.noSkillMatch')}</p>}
      <ul className="plain-list skill-picker-list">
        {groupSkills(shown).map((entry) =>
          entry.group === null ? (
            <SkillTick
              key={entry.names[0]}
              name={entry.names[0]}
              values={values}
              onApply={onApply}
            />
          ) : (
            <li key={entry.group} className="skill-group">
              <span className="skill-option skill-group-name">
                <SkillIcon name={entry.group} />
                {entry.group}
              </span>
              <ul className="plain-list skill-group-list">
                {entry.names.map((name) => (
                  <SkillTick
                    key={name}
                    name={name}
                    label={name.slice(name.indexOf(':') + 1).trim()}
                    values={values}
                    onApply={onApply}
                  />
                ))}
              </ul>
            </li>
          ),
        )}
      </ul>
      {values.skills.length > 1 && (
        <SelectField
          label={t('search.skillMatch')}
          name="skill_match"
          value={values.skillMatch}
          onChange={(value) => onApply({ ...values, skillMatch: value === 'all' ? 'all' : 'any' })}
          options={[
            { value: 'any', label: t('search.matchAny') },
            { value: 'all', label: t('search.matchAll') },
          ]}
        />
      )}
    </fieldset>
  )
}

/** The provider search: for a SEARCHER and everyone above, over every church. */
export default function SearchPage() {
  const me = usePerson()
  const currency = useCurrency()
  const [params, setParams] = useSearchParams()
  const [panelOpen, setPanelOpen] = useState(false)
  // From 1024px the filters are a card that opens and closes; it starts closed.
  const [expanded, setExpanded] = useState(false)
  // Bumped by Clear filters, so the form starts again from the cleared values.
  const [resets, setResets] = useState(0)
  const live = useDesktop() // from 1024px the filters apply as they change
  const filterButton = useRef<HTMLButtonElement>(null)

  const applied = valuesFromParams(params)
  const page = pageFromParams(params)
  const filterKey = paramsFromValues(applied).toString()
  const paramsKey = params.toString()

  const labels = useQuery({ queryKey: ['labels'], queryFn: listLabels })
  // The church filter is optional: if the lists cannot be loaded the rest still works.
  const churches = useQuery({ queryKey: ['churches'], queryFn: fetchChurches })
  const groups = useQuery({
    queryKey: ['church-groups', applied.churchId],
    queryFn: () => fetchHomeGroups(applied.churchId),
    enabled: applied.churchId !== '',
  })
  const results = useQuery({
    queryKey: ['search', paramsKey],
    queryFn: () => searchProviders(apiQuery(params, page, SEARCH_PAGE_SIZE)),
    placeholderData: (previous) => previous,
  })

  // The number of matches is in the page title, so a tab or history entry says what it holds.
  usePageTitle(
    results.data ? t('search.results', { count: results.data.total }) : t('search.title'),
  )

  useEffect(() => {
    if (!panelOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPanelOpen(false)
        filterButton.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [panelOpen])

  function apply(values: FilterValues) {
    setParams(paramsFromValues(values))
    setPanelOpen(false)
  }

  function goToPage(next: number) {
    const updated = new URLSearchParams(params)
    updated.set('page', String(next))
    setParams(updated)
  }

  const count = activeFilterCount(applied)
  const chips = activeChips(applied, {
    churches: churches.data?.items ?? [],
    groups: groups.data?.items ?? [],
    currency,
  })

  return (
    <div className="container">
      <div className="search-head">
        <h1>{t('search.title')}</h1>
        <p className="muted">{t('search.pricesIn', { currency })}</p>
      </div>

      <div className="search-layout">
        {panelOpen && (
          <div className="backdrop" aria-hidden="true" onClick={() => setPanelOpen(false)} />
        )}

        <section aria-label={t('search.title')}>
          {labels.data && (
            <SkillPicker
              skills={labels.data
                .filter((label) => label.label_type === 'skill')
                .map((label) => label.label_name)}
              values={applied}
              onApply={apply}
            />
          )}
          {/* From 1024px the filters are a card here, in the main panel; below, a drawer. */}
          <aside
            id="filter-panel"
            className="filter-panel"
            data-open={panelOpen}
            data-expanded={!live || expanded}
            aria-label={t('search.filters')}
          >
            <div className="filter-head">
              {live ? (
                <h2>
                  <button
                    type="button"
                    className="filter-expand"
                    aria-expanded={expanded}
                    aria-controls="filter-body"
                    onClick={() => setExpanded((open) => !open)}
                  >
                    <svg
                      className="filter-chevron"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                    {count > 0 ? t('search.filtersActive', { count }) : t('search.filters')}
                  </button>
                </h2>
              ) : (
                <h2>{t('search.filters')}</h2>
              )}
              <button
                type="button"
                className="icon-btn filter-clear"
                aria-label={t('search.clear')}
                title={t('search.clear')}
                onClick={() => {
                  // The skills are chosen above the filters, so clearing the filters keeps them.
                  apply({
                    ...EMPTY_FILTERS,
                    sort: applied.sort,
                    skills: applied.skills,
                    skillMatch: applied.skillMatch,
                  })
                  setResets((n) => n + 1)
                }}
              >
                {/* A funnel struck through: clear the filters. */}
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M3 4h18l-7 8.5V19l-4 2v-8.5Z" />
                  <path d="M3 3l18 18" />
                </svg>
              </button>
              <button
                type="button"
                className="icon-btn filter-close"
                onClick={() => setPanelOpen(false)}
              >
                <span aria-hidden="true">✕</span>
                <span className="sr-only">{t('search.closeFilters')}</span>
              </button>
            </div>
            <div id="filter-body" className="filter-body">
              <QueryBoundary query={labels}>
                {(available) => (
                  <FilterForm
                    key={`${live ? 'live' : filterKey}-${churches.data?.items.length ?? 0}-${resets}`}
                    labels={available}
                    churches={churches.data?.items ?? []}
                    initial={applied}
                    onApply={apply}
                    live={live}
                  />
                )}
              </QueryBoundary>
            </div>
          </aside>
          {/* Below 1024px the filters are a drawer, opened from here. */}
          <div className="search-actions">
            <button
              ref={filterButton}
              type="button"
              className="btn btn-quiet filter-toggle"
              aria-expanded={panelOpen}
              aria-controls="filter-panel"
              onClick={() => setPanelOpen((current) => !current)}
            >
              {count > 0 ? t('search.filtersActive', { count }) : t('search.filters')}
            </button>
          </div>
          <hr className="results-divider" />
          <h2 className="results-heading">{t('search.resultsHeading')}</h2>
          {chips.length > 0 && (
            <ul className="active-filters plain-list" aria-label={t('search.chips')}>
              {chips.map((chip) => (
                <li key={chip.key}>
                  <button
                    type="button"
                    className="chip-remove"
                    aria-label={t('search.chip.remove', { label: chip.label })}
                    onClick={() => apply(chip.without(applied))}
                  >
                    {chip.label} <span aria-hidden="true">✕</span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => apply(clearedFilters(applied))}
                >
                  {t('search.clearAll')}
                </button>
              </li>
            </ul>
          )}
          <QueryBoundary query={results} pending={<ResultsSkeleton />}>
            {(data) =>
              data.total === 0 ? (
                <div role="status">
                  <p className="muted">{t('search.none')}</p>
                  {chips.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => apply(clearedFilters(applied))}
                    >
                      {t('search.clearAll')}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <p role="status">{t('search.results', { count: data.total })}</p>
                  <ul
                    className={`result-grid plain-list${results.isFetching ? ' is-stale' : ''}`}
                    aria-busy={results.isFetching}
                  >
                    {data.items.map((item) => (
                      <ProviderCard
                        key={item.id}
                        item={item}
                        search={paramsKey}
                        searchedSkills={applied.skills}
                        matchAny={applied.skillMatch === 'any'}
                        own={item.id === me.id}
                      />
                    ))}
                  </ul>
                  <Pager
                    page={data.page}
                    pageSize={SEARCH_PAGE_SIZE}
                    total={data.total}
                    onChange={goToPage}
                  />
                </>
              )
            }
          </QueryBoundary>
        </section>
      </div>
    </div>
  )
}
