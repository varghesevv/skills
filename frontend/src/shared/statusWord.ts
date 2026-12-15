import { t, type StringKey } from '../i18n'

type Person = { status: string; christian?: boolean }

/** The word for someone's status. A searcher marked Christian is still a searcher (D-67); the
 *  flag is shown on its own, by `christianWord`. */
export function statusWord(person: Person): string {
  return t(`status.${person.status}` as StringKey)
}

/** What the Christian column or fact says: "Yes", or nothing (D-67). */
export function christianWord(person: Person): string {
  return person.christian ? t('christian.yes') : ''
}

/** Whether the person is a Christian: a PROVIDER or above, or a searcher marked Christian.
 *  Vouching, offering to lead and being appointed need it (D-66, D-67); the server decides in
 *  the end. */
export function isChristian(person: Person): boolean {
  return (
    ['provider', 'verifier', 'admin', 'owner'].includes(person.status) ||
    (person.status === 'searcher' && !!person.christian)
  )
}
