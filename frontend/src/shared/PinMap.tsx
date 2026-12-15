import 'leaflet/dist/leaflet.css'

import L from 'leaflet'
import { useEffect, useRef } from 'react'

export type Pin = { lat: number; lng: number }

/** Central Dubai, where the map opens when no pin is set yet. */
export const DUBAI: Pin = { lat: 25.2048, lng: 55.2708 }

/** An OpenStreetMap map with one pin, moved by dragging it or tapping the map. */
export function PinMap({
  value,
  onChange,
  label,
}: {
  value: Pin | null
  onChange: (pin: Pin) => void
  label: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const marker = useRef<L.Marker | null>(null)
  const changed = useRef(onChange)
  changed.current = onChange

  useEffect(() => {
    if (!box.current) return
    const start = value ?? DUBAI
    const map = L.map(box.current, { scrollWheelZoom: false }).setView(
      [start.lat, start.lng],
      value ? 15 : 11,
    )
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)
    const pin = L.marker([start.lat, start.lng], {
      draggable: true,
      keyboard: true,
      title: label,
      alt: label,
      icon: L.divIcon({ className: 'map-pin', iconSize: [24, 24], iconAnchor: [12, 24] }),
    }).addTo(map)
    pin.on('dragend', () => {
      const at = pin.getLatLng()
      changed.current({ lat: at.lat, lng: at.lng })
    })
    map.on('click', (event: L.LeafletMouseEvent) => {
      pin.setLatLng(event.latlng)
      changed.current({ lat: event.latlng.lat, lng: event.latlng.lng })
    })
    marker.current = pin
    return () => {
      map.remove()
      marker.current = null
    }
    // The map is made once; later pins move the marker below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (value && marker.current) marker.current.setLatLng([value.lat, value.lng])
  }, [value])

  return <div ref={box} className="pin-map" role="application" aria-label={label} />
}
