import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { communityOutlines } from '../api/person'
import { t } from '../i18n'
import { CommunityMap, type Shade } from './maps'

type Listed = { community?: string | null }

/** Where a church's groups meet, by community, for people choosing one. Shown only when at
 *  least one group's community is known. */
export function GroupsMap({ groups }: { groups: Listed[] }) {
  const counts = useMemo(() => {
    const found = new Map<string, number>()
    for (const group of groups) {
      if (group.community) found.set(group.community, (found.get(group.community) ?? 0) + 1)
    }
    return found
  }, [groups])
  const names = [...counts.keys()].sort()
  const outlines = useQuery({
    queryKey: ['community-outlines', names],
    queryFn: () => communityOutlines(names),
    enabled: names.length > 0,
    staleTime: Infinity, // outlines change about once a year
  })
  const shades: Shade[] = useMemo(
    () =>
      (outlines.data?.items ?? []).map((outline) => ({
        name: outline.name,
        count: counts.get(outline.name) ?? 0,
        polygons: outline.polygons as Shade['polygons'],
      })),
    [outlines.data, counts],
  )
  if (shades.length === 0) return null
  return <CommunityMap shades={shades} label={t('map.groups')} />
}
