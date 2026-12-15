import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { confirmChristian } from '../../../api/person'
import { fetchVerificationConditions } from '../../../api/setup'
import { t } from '../../../i18n'
import { errorMessage } from '../../../shared/errors'
import { Alert, CheckboxField } from '../../../shared/ui'
import type { Outcome } from './AdmitControls'
import { LEADER_WORDS } from './leaderWords'

/** For a plain searcher: the leader ticks every provider condition, such as a credible testimony,
 *  and confirms them, so the searcher becomes a searcher marked Christian who may vouch and lead (D-67).
 *  Nothing shows when Skills was set up without provider conditions. */
export default function ChristianControls({
  id,
  name,
  onDone,
}: {
  id: string
  name: string
  onDone: (message: string, outcome: Outcome) => void
}) {
  const queryClient = useQueryClient()
  const conditions = useQuery({
    queryKey: ['verification-conditions'],
    queryFn: fetchVerificationConditions,
    staleTime: Infinity, // fixed once Skills is set up
  })
  const forProvider = (conditions.data?.items ?? [])
    .filter((c) => c.applies_to === 'provider')
    .map((c) => c.wording)
  const [ticked, setTicked] = useState<Record<string, boolean>>({})
  const allTicked = forProvider.length > 0 && forProvider.every((w) => ticked[w])
  const confirm = useMutation({
    mutationFn: () => confirmChristian(id, forProvider),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ['members'] })
      onDone(t('leader.christian.done', { name }), {
        status: result.status,
        requested_status: result.requested_status,
        christian: result.christian,
      })
    },
  })
  if (conditions.isPending || forProvider.length === 0) return null

  return (
    <section className="form-grid" aria-labelledby={`christian-`}>
      <h2 id={`christian-`} className="span-2">
        {t('leader.christian.title')}
      </h2>
      <p className="muted span-2">{t('leader.christian.text', { name })}</p>
      {confirm.error && (
        <Alert kind="error" focus>
          {errorMessage(confirm.error, LEADER_WORDS)}
        </Alert>
      )}
      <fieldset className="span-2">
        <legend>{t('leader.christian.legend', { name })}</legend>
        {forProvider.map((wording, index) => (
          <CheckboxField
            key={wording}
            name={`christian--${index}`}
            label={wording}
            checked={!!ticked[wording]}
            onChange={(checked) => setTicked((current) => ({ ...current, [wording]: checked }))}
          />
        ))}
      </fieldset>
      <div className="form-actions span-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={confirm.isPending || !allTicked}
          onClick={() => confirm.mutate()}
        >
          {t('leader.christian.submit', { name })}
        </button>
      </div>
    </section>
  )
}
