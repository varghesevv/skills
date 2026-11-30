import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { ApiError } from '../../../api/http'
import { revokePerson } from '../../../api/person'
import type { PersonDetail } from '../../../api/types'
import { Confirm, useReturnFocus } from '../../../shared/Confirm'
import {
  SuccessorPicker,
  SuccessorsFailed,
  SuccessorsLoading,
  successorRefused,
  useSuccessors,
} from '../../../shared/SuccessorPicker'
import { Alert } from '../../../shared/ui'
import { t } from '../../../i18n'
import { leaderProblem } from './problems'
import { REVOCATION_KEYS } from './refreshKeys'
import type { Change } from './StatusControls'

/** What a refused revocation of an ADMIN means. The server's code decides the words. */
function problem(error: unknown): string {
  if (error instanceof ApiError && error.code === 'successor_required') {
    return t('revokeAdmin.error.needChoice')
  }
  return successorRefused(error, 'revokeAdmin.error.member') ?? leaderProblem(error)
}

/** The OWNER revokes the ADMIN of a church. The church needs a new ADMIN from its members in the
 *  same step, and the group the ADMIN leads needs a leader from that group (or closes, when the
 *  ADMIN is alone in it). The server refuses anything else. */
export default function RevokeAdmin({
  person,
  onDone,
}: {
  person: PersonDetail
  onDone: (message: string, change: Change) => void
}) {
  const queryClient = useQueryClient()
  const name = person.full_name
  const [confirming, setConfirming] = useState(false)
  const opener = useReturnFocus<HTMLButtonElement>(confirming)
  const [successor, setSuccessor] = useState('')
  const [groupSuccessor, setGroupSuccessor] = useState('')
  const inChurch = useSuccessors({
    scope: { church: person.church.id },
    leaveOut: person.id,
    enabled: confirming,
  })
  const inGroup = useSuccessors({
    scope: { group: person.home_group?.id },
    leaveOut: person.id,
    enabled: confirming,
  })
  const churchMembers = inChurch.query
  const groupMembers = inGroup.query
  const revoke = useMutation({
    mutationFn: () => revokePerson(person.id, successor, groupSuccessor || undefined),
    onSuccess: async () => {
      for (const key of REVOCATION_KEYS) await queryClient.invalidateQueries({ queryKey: [key] })
      setConfirming(false)
      onDone(t('leader.revoke.done', { name }), {
        status: 'revoked',
        home_group: null,
        flagged_for_recheck: false,
        requested_status: null,
      })
    },
  })
  const close = () => {
    revoke.reset()
    setSuccessor('')
    setGroupSuccessor('')
    setConfirming(false)
  }
  const loading = churchMembers.isPending || (!!person.home_group && groupMembers.isPending)
  const failed = churchMembers.isError ? churchMembers : groupMembers.isError ? groupMembers : null
  const nobodyInChurch = churchMembers.isSuccess && inChurch.choices.length === 0
  const needsGroup = inGroup.choices.length > 0
  const ready =
    !loading && !failed && !nobodyInChurch && !!successor && (!needsGroup || !!groupSuccessor)

  return (
    <div className="span-2">
      {revoke.error && !confirming && (
        <Alert kind="error" focus>
          {problem(revoke.error)}
        </Alert>
      )}
      {!confirming ? (
        <div className="form-actions">
          <button
            ref={opener}
            type="button"
            className="btn btn-quiet"
            onClick={() => setConfirming(true)}
          >
            {t('revokeAdmin.open', { name })}
          </button>
        </div>
      ) : (
        <Confirm
          label={t('revokeAdmin.open', { name })}
          warning={t('revokeAdmin.warning', { name, church: person.church.name })}
          confirmLabel={t('leader.revoke.confirm')}
          busy={revoke.isPending}
          confirmDisabled={!ready}
          onConfirm={() => revoke.mutate()}
          onCancel={close}
        >
          {revoke.error && (
            <Alert kind="error" focus>
              {problem(revoke.error)}
            </Alert>
          )}
          {loading && <SuccessorsLoading />}
          {failed && (
            <SuccessorsFailed
              error={failed.error}
              onRetry={() => {
                void churchMembers.refetch()
                if (person.home_group) void groupMembers.refetch()
              }}
            />
          )}
          {/* Loading and failing are said once above, for both lists. */}
          <SuccessorPicker
            successors={inChurch}
            label={t('revokeAdmin.successor', { church: person.church.name })}
            name="revoke-admin-successor"
            value={successor}
            onChange={setSuccessor}
            choose={t('revokeAdmin.choose')}
            more="revokeAdmin.more"
            nobody={<p className="hint">{t('revokeAdmin.noMembers')}</p>}
            status={false}
          />
          <SuccessorPicker
            successors={inGroup}
            label={t('revokeAdmin.group', { name })}
            name="revoke-admin-group"
            value={groupSuccessor}
            onChange={setGroupSuccessor}
            choose={t('revokeAdmin.choose')}
            more="revokeAdmin.more"
            nobody={<p className="hint">{t('revokeAdmin.groupAlone')}</p>}
            status={false}
          />
        </Confirm>
      )}
    </div>
  )
}
