import { createContext, useContext } from 'react'

import { usePerson } from '../../../auth/AuthContext'
import { leadsOwnGroup } from '../leads'

/** Which people a leader's list shows: the group they lead (the Leader tab) or everyone in scope
 *  (the Admin tab, church-wide). Null at a screen's own address. */
export const ListScopeContext = createContext<'group' | 'church' | null>(null)

/** The group a list keeps to, or undefined for everyone in the caller's scope. Only an ADMIN or
 *  the OWNER on the Leader tab needs it: a VERIFIER's scope is their own group already. */
export function useListGroupId(): string | undefined {
  const person = usePerson()
  const scope = useContext(ListScopeContext)
  const keep = scope === 'group' && person.status !== 'verifier' && leadsOwnGroup(person)
  return keep ? person.home_group?.id : undefined
}
