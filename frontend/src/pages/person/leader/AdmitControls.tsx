import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { admitPerson, declinePerson } from '../../../api/person'
import { fetchVerificationConditions } from '../../../api/setup'
import type { AppliedStatus, PersonStatus } from '../../../api/types'
import { t } from '../../../i18n'
import { Confirm, useReturnFocus } from '../../../shared/Confirm'
import { errorMessage } from '../../../shared/errors'
import { Alert, CheckboxField } from '../../../shared/ui'
import { LEADER_WORDS } from './leaderWords'

export type Outcome =
  | 'declined'
  | {
      status: PersonStatus
      requested_status: AppliedStatus | null
      testimony_confirmed?: boolean
    }

/** Admit as a searcher or a provider, or decline (which asks first, because it cannot be undone).
 *  Admitting confirms the conditions for that status (D-66): the searcher conditions, and for a
 *  provider the provider conditions too, such as a credible testimony. A searcher admitted with
 *  the provider conditions ticked too is a Christian searcher (D-67). Each Admit button works
 *  only when its conditions are ticked (docs/verification.md, "What verified means"), and the
 *  server checks it again.
 *  `canAdmitAsProvider` only switches the provider button off; the server decides.
 *  `upgrade` is for a searcher who asks to become a provider: only the provider admission is
 *  offered, and declining ends the request and leaves them a searcher. */
export default function AdmitControls({
  id,
  name,
  canAdmitAsProvider,
  upgrade = false,
  onDone,
}: {
  id: string
  name: string
  canAdmitAsProvider: boolean
  upgrade?: boolean
  onDone: (message: string, outcome: Outcome) => void
}) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const conditions = useQuery({
    queryKey: ['verification-conditions'],
    queryFn: fetchVerificationConditions,
    staleTime: Infinity, // fixed once Skills is set up
  })
  const items = conditions.data?.items ?? []
  const forSearcher = items.filter((c) => c.applies_to === 'searcher').map((c) => c.wording)
  const forProvider = items.filter((c) => c.applies_to === 'provider').map((c) => c.wording)
  const [ticked, setTicked] = useState<Record<string, boolean>>({})
  const searcherTicked = conditions.isSuccess && forSearcher.every((w) => ticked[w])
  const providerTicked = searcherTicked && forProvider.every((w) => ticked[w])
  // A searcher whose provider conditions are ticked too is a Christian searcher (D-67).
  const christian = providerTicked && forProvider.length > 0
  const opener = useReturnFocus<HTMLButtonElement>(confirming)
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['applicants'] })
    await queryClient.invalidateQueries({ queryKey: ['members'] })
  }
  const admit = useMutation({
    mutationFn: (to: 'searcher' | 'provider') =>
      to === 'provider' || christian
        ? admitPerson(id, to, [...forSearcher, ...forProvider], to === 'searcher')
        : admitPerson(id, to, forSearcher),
    onSuccess: async (result) => {
      await refresh()
      onDone(t('leader.admit.done', { name }), {
        status: result.status,
        requested_status: result.requested_status,
        testimony_confirmed: result.testimony_confirmed,
      })
    },
  })
  const decline = useMutation({
    mutationFn: () => declinePerson(id),
    onSuccess: async () => {
      await refresh()
      onDone(
        upgrade ? t('leader.upgrade.declined', { name }) : t('leader.decline.done', { name }),
        upgrade ? { status: 'searcher', requested_status: null } : 'declined',
      )
    },
  })
  // The buttons appear once the conditions are known, so they are never offered unticked.
  if (conditions.isPending) return null
  const busy = admit.isPending || decline.isPending
  const failure = admit.error ?? decline.error

  return (
    <div className="form-grid">
      {failure && (
        <Alert kind="error" focus>
          {errorMessage(failure, LEADER_WORDS)}
        </Alert>
      )}
      {!confirming && forSearcher.length > 0 && (
        <fieldset className="span-2">
          <legend>{t('leader.conditions', { name })}</legend>
          {forSearcher.map((wording, index) => (
            <CheckboxField
              key={wording}
              name={`condition-${id}-${index}`}
              label={wording}
              checked={!!ticked[wording]}
              onChange={(checked) => setTicked((current) => ({ ...current, [wording]: checked }))}
            />
          ))}
        </fieldset>
      )}
      {!confirming && forProvider.length > 0 && (
        <fieldset className="span-2">
          <legend>{t('leader.conditions.provider', { name })}</legend>
          {forProvider.map((wording, index) => (
            <CheckboxField
              key={wording}
              name={`provider-condition-${id}-${index}`}
              label={wording}
              checked={!!ticked[wording]}
              onChange={(checked) => setTicked((current) => ({ ...current, [wording]: checked }))}
            />
          ))}
        </fieldset>
      )}
      {conditions.error && (
        <Alert kind="error">{errorMessage(conditions.error, LEADER_WORDS)}</Alert>
      )}
      {!confirming ? (
        <div className="form-actions span-2">
          {!upgrade && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || !searcherTicked}
              onClick={() => admit.mutate('searcher')}
            >
              {christian
                ? t('leader.admit.christianSearcher', { name })
                : t('leader.admit.searcher', { name })}
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !canAdmitAsProvider || !providerTicked}
            aria-describedby={!canAdmitAsProvider ? `hint-${id}` : undefined}
            onClick={() => admit.mutate('provider')}
          >
            {t('leader.admit.provider', { name })}
          </button>
          <button
            ref={opener}
            type="button"
            className="btn btn-quiet"
            disabled={busy}
            onClick={() => setConfirming(true)}
          >
            {upgrade ? t('leader.upgrade.decline', { name }) : t('leader.decline.open', { name })}
          </button>
          {!canAdmitAsProvider && (
            <p className="hint span-2" id={`hint-${id}`}>
              {t('leader.admit.providerHint')}
            </p>
          )}
        </div>
      ) : (
        <Confirm
          label={t('leader.decline.open', { name })}
          warning={
            upgrade ? t('leader.upgrade.warning', { name }) : t('leader.decline.warning', { name })
          }
          confirmLabel={t('leader.decline.confirm')}
          busy={busy}
          onConfirm={() => decline.mutate()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  )
}
