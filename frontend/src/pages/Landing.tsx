import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { fetchAppConfig } from '../api/app'

import { useAuth } from '../auth/AuthContext'
import { t } from '../i18n'
import { PERSON_HOME } from '../portals/config'
import { usePageTitle } from '../shared/usePageTitle'
import { applyTerms } from '../terminology/terms'

export default function Landing() {
  const { user } = useAuth()
  usePageTitle(t('nav.home'))
  // The title and blurb may come from initial.json (GET /app/config); else the app's own words.
  // Nothing is shown until the answer is in, so the words do not change in front of the reader.
  const config = useQuery({ queryKey: ['app-config'], queryFn: fetchAppConfig, staleTime: 300_000 })
  const purpose = config.data?.purpose
  const mission = config.data?.mission_statement
  const ready = !config.isPending
  return (
    <div className="container">
      <section className="hero">
        {ready && (
          <>
            <h1>{purpose ? applyTerms(purpose) : t('landing.title')}</h1>
            <p className="lead">{mission ? applyTerms(mission) : t('landing.lead')}</p>
            <p className="for-groups">{t('app.forGroups')}</p>
          </>
        )}
        {user && (
          <Link className="btn btn-primary" to={PERSON_HOME}>
            {t('landing.toDashboard')}
          </Link>
        )}
      </section>
    </div>
  )
}
