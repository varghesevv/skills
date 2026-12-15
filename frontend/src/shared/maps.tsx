import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useEffect, useRef } from 'react'

import { t } from '../i18n'
import { addTiles, DUBAI, type Pin } from './PinMap'

/** What a pin on the ADMIN's map stands for (D-59). */
export type PlaceKind = 'home' | 'leader' | 'group'
export type Place = { pin: Pin; label: string; kind: PlaceKind }

/** A map of many pins, coloured by kind, with a key below it: the ADMIN's map of the church's
 *  open homes, open leaders and groups. */
export function PlacesMap({ places, label }: { places: Place[]; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!box.current) return
    const map = L.map(box.current, { scrollWheelZoom: false }).setView([DUBAI.lat, DUBAI.lng], 11)
    // A map that cannot be drawn (an old browser, a test page) leaves the list beside it working.
    try {
      draw(map)
    } catch {
      /* the list still says everything the map shows */
    }
    return () => {
      try {
        map.remove()
      } catch {
        /* a map that was never fully drawn */
      }
    }
    function draw(map: L.Map) {
      addTiles(map)
      for (const place of places) {
        L.marker([place.pin.lat, place.pin.lng], {
          title: place.label,
          alt: place.label,
          keyboard: true,
          icon: L.divIcon({
            className: `map-pin map-pin-${place.kind}`,
            iconSize: [20, 20],
            iconAnchor: [10, 20],
          }),
        })
          .bindTooltip(place.label)
          .addTo(map)
      }
      if (places.length > 1) {
        map.fitBounds(L.latLngBounds(places.map((p) => [p.pin.lat, p.pin.lng])), {
          padding: [32, 32],
          maxZoom: 14,
        })
      } else if (places.length === 1) {
        map.setView([places[0].pin.lat, places[0].pin.lng], 13)
      }
    }
  }, [places])
  const kinds = (['home', 'leader', 'group'] as const).filter((k) =>
    places.some((p) => p.kind === k),
  )
  return (
    <figure className="places-map">
      <div ref={box} className="pin-map" role="application" aria-label={label} />
      <figcaption className="map-key">
        {kinds.map((kind) => (
          <span key={kind}>
            <span className={`map-key-dot map-pin-${kind}`} aria-hidden="true" />
            {t(`map.key.${kind}`)}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

/** A community shaded on a map, with how many groups meet in it. */
export type Shade = {
  name: string
  count: number
  polygons: [number, number][][][] // each polygon: an outer ring then holes, as [lng, lat]
}

/** The map for choosing a group: each community with a group is shaded and labelled, and no
 *  pin is ever shown, so nobody's home is pointed out (D-59). */
export function CommunityMap({ shades, label }: { shades: Shade[]; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!box.current) return
    const map = L.map(box.current, { scrollWheelZoom: false }).setView([DUBAI.lat, DUBAI.lng], 11)
    // A map that cannot be drawn (an old browser, a test page) leaves the list beside it working.
    try {
      draw(map)
    } catch {
      /* the list still says everything the map shows */
    }
    return () => {
      try {
        map.remove()
      } catch {
        /* a map that was never fully drawn */
      }
    }
    function draw(map: L.Map) {
      addTiles(map)
      const layers = shades.map((shade) =>
        L.polygon(
          shade.polygons.map((polygon) =>
            polygon.map((ring) => ring.map(([lng, lat]) => [lat, lng] as [number, number])),
          ),
          { className: 'community-shade', weight: 2 },
        )
          .bindTooltip(groupsIn(shade), {
            permanent: true,
            direction: 'top',
            offset: [0, -8],
            className: 'community-label',
          })
          .addTo(map),
      )
      if (layers.length > 0) {
        map.fitBounds(L.featureGroup(layers).getBounds(), { padding: [24, 24], maxZoom: 14 })
      }
    }
  }, [shades])
  return (
    <figure className="community-map">
      <div ref={box} className="pin-map" role="img" aria-label={label} />
      <figcaption className="sr-only">{shades.map(groupsIn).join('. ')}</figcaption>
    </figure>
  )
}

function groupsIn(shade: Shade): string {
  return t(shade.count === 1 ? 'map.groupsIn.one' : 'map.groupsIn.other', {
    n: String(shade.count),
    community: shade.name,
  })
}
