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
 *  shows where the pin is. With `radiusKm`, a circle of that radius is drawn round the pin. With
 *  `hideEmpty`, no marker shows until a pin is set (rather than one waiting in central Dubai). */
export function PinMap({
  value,
  onChange,
  label,
  readOnly = false,
  radiusKm,
  hideEmpty = false,
}: {
  value: Pin | null
  onChange?: (pin: Pin) => void
  label: string
  readOnly?: boolean
  radiusKm?: number
  hideEmpty?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const marker = useRef<L.Marker | null>(null)
  const circle = useRef<L.Circle | null>(null)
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
      opacity: hideEmpty && !value ? 0 : 1,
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
      circle.current = null
      shown.current = null
    }
    // The map is made once; later pins move the marker below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = shown.current
    circle.current?.remove()
    circle.current = null
    if (hideEmpty) marker.current?.setOpacity(value ? 1 : 0)
    if (!value || !map || !radiusKm || radiusKm <= 0) return
    circle.current = L.circle([value.lat, value.lng], {
      radius: radiusKm * 1000,
      weight: 1,
      interactive: false,
    }).addTo(map)
    // jsdom has no layout, so a test map has no size to fit.
    if (map.getSize().x > 0) map.fitBounds(circle.current.getBounds(), { maxZoom: 15 })
  }, [value, radiusKm, hideEmpty])

  useEffect(() => {
    if (!value || !marker.current) return
    marker.current.setLatLng([value.lat, value.lng])
    // A pin set from outside the map, such as from an address, may be out of sight: show it.
    const map = shown.current
    if (map && !radiusKm && !map.getBounds().contains([value.lat, value.lng])) {
      map.setView([value.lat, value.lng], 15)
    }
  }, [value, radiusKm])

  return (
    <div ref={box} className="pin-map" role={readOnly ? 'img' : 'application'} aria-label={label} />
  )
}
