import { createContext, useContext, useEffect } from 'react'

import { t } from '../i18n'

/** True inside a panel of a Leader, Admin or Owner page: the screen shown there does not
 *  change the title of the page around it. */
export const EmbeddedContext = createContext(false)

export function usePageTitle(title: string): void {
  const embedded = useContext(EmbeddedContext)
  useEffect(() => {
    if (embedded) return
    document.title = `${title} · ${t('app.name')}`
  }, [title, embedded])
}
