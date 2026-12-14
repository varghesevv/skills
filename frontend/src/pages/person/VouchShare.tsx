import { useQuery } from '@tanstack/react-query'
import { useRef, useState, type ReactNode } from 'react'

import { fetchVouchLink } from '../../api/person'
import { t } from '../../i18n'
import { VOUCH_LINK_PREFIX } from '../../portals/config'
import { QueryBoundary } from '../../shared/ui'

/** The address a person sends to people who know them. The token is the last part. */
export function vouchLinkUrl(token: string): string {
  return `${window.location.origin}${VOUCH_LINK_PREFIX}${token}`
}

/** The applicant's one vouch link, always shown, to copy or share. The vouches received are on
 * their own page, behind the Vouches icon in the top bar. */
export default function VouchShare({
  inline = false,
  between,
}: {
  inline?: boolean
  /** Shown between the link and the Copy button. */
  between?: ReactNode
}) {
  const link = useQuery({ queryKey: ['vouch-link'], queryFn: fetchVouchLink })
  const [copied, setCopied] = useState(false)
  const field = useRef<HTMLInputElement>(null)

  async function copy(url: string) {
    field.current?.select()
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      // Without clipboard access the link stays selected, so the person can copy it by hand.
    }
  }

  async function share(url: string) {
    try {
      await navigator.share({ url })
    } catch {
      // The person closed the share sheet: nothing to do.
    }
  }

  const body = (
    <QueryBoundary query={link}>
      {(data) => {
        const url = vouchLinkUrl(data.token)
        return (
          <div className="form-grid">
            <label className="field span-2">
              <span className="field-label">{t('vouch.share.label')}</span>
              <input ref={field} readOnly value={url} onFocus={(e) => e.target.select()} />
            </label>
            {between && <div className="span-2">{between}</div>}
            <div className="form-actions span-2">
              <button type="button" className="btn btn-primary" onClick={() => void copy(url)}>
                {copied ? t('vouch.share.copied') : t('vouch.share.copy')}
              </button>
              {typeof navigator.share === 'function' && (
                <button type="button" className="btn btn-quiet" onClick={() => void share(url)}>
                  {t('vouch.share.send')}
                </button>
              )}
            </div>
          </div>
        )
      }}
    </QueryBoundary>
  )
  // Without the link, what sits around it still shows.
  const withFallback = (
    <>
      {body}
      {!link.data && between && <div className="span-2">{between}</div>}
    </>
  )
  // On an applicant's home the link is the last line of the card above; elsewhere a card of its own.
  if (inline) return <div className="vouch-inline">{withFallback}</div>
  return (
    <section className="card" aria-labelledby="vouch-share-title">
      <h2 id="vouch-share-title">{t('vouch.share.title')}</h2>
      {withFallback}
    </section>
  )
}
