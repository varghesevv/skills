/** The page a member was on before this one, so feedback can say where something happened. */
let current = ''
let previous = ''

export function trackPage(path: string) {
  if (path === current) return
  previous = current
  current = path
}

/** Read while the new page first renders, before it is tracked: the page the member came from. */
export const previousPage = () => (current && !current.endsWith('/feedback') ? current : previous)
