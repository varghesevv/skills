import { t, type StringKey } from '../i18n'

/** The word for someone's status. A searcher whose leader confirmed the provider conditions is a
 *  Christian searcher (D-67): still a SEARCHER, named apart from a plain one. */
export function statusWord(person: { status: string; testimony_confirmed?: boolean }): string {
  if (person.status === 'searcher' && person.testimony_confirmed) {
    return t('status.christianSearcher')
  }
  return t(`status.${person.status}` as StringKey)
}

/** Whether the person has a testimony: a PROVIDER or above, or a Christian searcher. Vouching,
 *  offering to lead and being appointed need it (D-66, D-67); the server decides in the end. */
export function hasTestimony(person: { status: string; testimony_confirmed?: boolean }): boolean {
  return (
    ['provider', 'verifier', 'admin', 'owner'].includes(person.status) ||
    (person.status === 'searcher' && !!person.testimony_confirmed)
  )
}
