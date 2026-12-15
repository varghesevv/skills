/**
 * The small Google map of a home group. The location is what a leader or ADMIN typed: an
 * address, a place name or a Google Maps link. The map is Google's embed with no key, which needs
 * no account; it can be swapped for the official Maps Embed API by adding a key later.
 */

/** What Google should look up: coordinates or a place out of a Maps link, or the text itself. */
export function mapQuery(location: string): string {
  const text = location.trim()
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return text
  }
  const at = url.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
  if (at) return `${at[1]},${at[2]}`
  const asked = url.searchParams.get('q') ?? url.searchParams.get('query')
  if (asked) return asked
  const place = url.pathname.match(/\/place\/([^/]+)/)
  if (place) return decodeURIComponent(place[1].replace(/\+/g, ' '))
  return text
}

export function mapEmbedUrl(location: string): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery(location))}&z=15&output=embed`
}

/** The link that opens Google Maps: the link itself when one was given. */
export function mapLink(location: string): string {
  const text = location.trim()
  if (
    /^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(
      text,
    )
  )
    return text
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery(text))}`
}

/** A short name for the location: the place out of a Maps link, or the text typed. Coordinates
 *  and short links say nothing to a reader, so they give null and the caller shows a link. */
export function placeName(location: string): string | null {
  const text = location.trim()
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return text
  }
  const place = url.pathname.match(/\/place\/([^/]+)/)
  if (place) return decodeURIComponent(place[1].replace(/\+/g, ' '))
  const asked = url.searchParams.get('q') ?? url.searchParams.get('query')
  if (asked && !/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(asked)) return asked
  return null
}
