import { useQueries } from '@tanstack/react-query'
import type { Map as LeafletMap } from 'leaflet'
import { useEffect, useRef, useState } from 'react'

import { fetchGroupLocation } from '../../../api/person'
import type { HomeGroupSummary } from '../../../api/types'
import { t } from '../../../i18n'
import { coordinatesOf, geocode, type LatLng } from '../../../shared/geocode'

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
/** Where the map opens when no group has a place yet: Dubai. */
const DEFAULT_CENTRE: [number, number] = [25.2048, 55.2708]

type Pin = { id: string; name: string; at: LatLng }

/** Every home group of the church as a pin on one map (OpenStreetMap, no key). A location given
 *  as coordinates or a Maps link with them is placed as it is; an address or place name is looked
 *  up on OpenStreetMap. Clicking a pin chooses the group. Leaflet loads only when the map shows. */
export default function GroupsMap({
  groups,
  onChoose,
}: {
  groups: HomeGroupSummary[]
  onChoose: (id: string) => void
}) {
  const places = useQueries({
    queries: groups.map((g) => ({
      queryKey: ['group-location', g.id],
      queryFn: () => fetchGroupLocation(g.id),
    })),
  })
  const points = useQueries({
    queries: groups.map((_, i) => {
      const location = places[i]?.data?.location ?? null
      return {
        queryKey: ['group-point', location],
        queryFn: async () =>
          location ? (coordinatesOf(location) ?? (await geocode(location))) : null,
        enabled: places[i]?.isSuccess === true,
        staleTime: Infinity,
      }
    }),
  })
  const pins: Pin[] = groups.flatMap((g, i) => {
    const at = points[i]?.data
    return at ? [{ id: g.id, name: g.name, at }] : []
  })
  const loading = points.some((p, i) => places[i]?.isPending || p.isFetching)
  const unplaced = groups.filter(
    (_, i) => places[i]?.isSuccess && points[i]?.isSuccess && !points[i].data,
  )

  const box = useRef<HTMLDivElement>(null)
  const map = useRef<LeafletMap | null>(null)
  const leaflet = useRef<typeof import('leaflet') | null>(null)
  const layer = useRef<import('leaflet').LayerGroup | null>(null)
  const chooseRef = useRef(onChoose)
  chooseRef.current = onChoose
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    void Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([L]) => {
      if (cancelled || !box.current) return
      leaflet.current = L
      const created = L.map(box.current, { scrollWheelZoom: false }).setView(DEFAULT_CENTRE, 10)
      L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(created)
      layer.current = L.layerGroup().addTo(created)
      map.current = created
      setReady(true)
    })
    return () => {
      cancelled = true
      map.current?.remove()
      map.current = layer.current = null
    }
  }, [])

  const key = pins.map((p) => `${p.id}:${p.at.lat},${p.at.lng}`).join('|')
  useEffect(() => {
    const L = leaflet.current
    const created = map.current
    // A map with no size (not laid out, or a test page) cannot place layers.
    if (!ready || !L || !created || !layer.current || !box.current?.clientHeight) return
    layer.current.clearLayers()
    for (const pin of pins) {
      L.circleMarker([pin.at.lat, pin.at.lng], { radius: 9, weight: 2, fillOpacity: 0.9 })
        .bindTooltip(pin.name, { permanent: true, direction: 'top', offset: [0, -8] })
        .on('click', () => chooseRef.current(pin.id))
        .addTo(layer.current)
    }
    if (pins.length === 1) created.setView([pins[0].at.lat, pins[0].at.lng], 14)
    else if (pins.length > 1)
      created.fitBounds(L.latLngBounds(pins.map((p) => [p.at.lat, p.at.lng])), {
        padding: [40, 40],
        maxZoom: 15,
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the pins
  }, [ready, key])

  return (
    <div className="groups-map">
      <div
        ref={box}
        className="groups-map-box"
        role="region"
        aria-label={t('admin.groups.mapAll')}
        data-testid="groups-map"
      />
      <ul className="sr-only" aria-label={t('admin.groups.mapPins')}>
        {pins.map((p) => (
          <li key={p.id}>{p.name}</li>
        ))}
      </ul>
      {loading && <p className="muted">{t('loading')}</p>}
      {unplaced.length > 0 && (
        <p className="muted">
          {t('admin.groups.mapMissing', { groups: unplaced.map((g) => g.name).join(', ') })}
        </p>
      )}
    </div>
  )
}
