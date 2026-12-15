import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useEffect, useRef } from 'react'

export type Pin = { lat: number; lng: number }

/** Central Dubai, where the map opens when no pin is set yet. */
export const DUBAI: Pin = { lat: 25.2048, lng: 55.2708 }

/** The OpenStreetMap pictures under every map, with the credit their licence asks for. */
export function addTiles(map: L.Map) {
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map)
}

/** An OpenStreetMap map with one pin, moved by dragging it or tapping the map. Read-only, it only
 *  shows where the pin is. */
export function PinMap({
  value,
  onChange,
  label,
  readOnly = false,
}: {
  value: Pin | null
  onChange?: (pin: Pin) => void
  label: string
  readOnly?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const marker = useRef<L.Marker | null>(null)
  const shown = useRef<L.Map | null>(null)
  const changed = useRef(onChange)
  changed.current = onChange

  useEffect(() => {
    if (!box.current) return
    const start = value ?? DUBAI
    const map = L.map(box.current, { scrollWheelZoom: false }).setView(
      [start.lat, start.lng],
      value ? 15 : 11,
    )
    addTiles(map)
    const pin = L.marker([start.lat, start.lng], {
      draggable: !readOnly,
      keyboard: true,
      title: label,
      alt: label,
      icon: L.divIcon({ className: 'map-pin', iconSize: [24, 24], iconAnchor: [12, 24] }),
    }).addTo(map)
    if (!readOnly) {
      pin.on('dragend', () => {
        const at = pin.getLatLng()
        changed.current?.({ lat: at.lat, lng: at.lng })
      })
      map.on('click', (event: L.LeafletMouseEvent) => {
        pin.setLatLng(event.latlng)
        changed.current?.({ lat: event.latlng.lat, lng: event.latlng.lng })
      })
    }
    marker.current = pin
    shown.current = map
    return () => {
      map.remove()
      marker.current = null
      shown.current = null
    }
    // The map is made once; later pins move the marker below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!value || !marker.current) return
    marker.current.setLatLng([value.lat, value.lng])
    // A pin set from outside the map, such as from an address, may be out of sight: show it.
    const map = shown.current
    if (map && !map.getBounds().contains([value.lat, value.lng])) {
      map.setView([value.lat, value.lng], 15)
    }
  }, [value])

  return (
    <div ref={box} className="pin-map" role={readOnly ? 'img' : 'application'} aria-label={label} />
  )
}
