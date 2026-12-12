import { mapQuery } from './googleMap'

export type LatLng = { lat: number; lng: number }

/** Coordinates written in a location ("25.27,55.31") or in a Maps link ("…/@25.27,55.31,15z"). */
export function coordinatesOf(location: string): LatLng | null {
  const query = mapQuery(location)
  const found = query.match(/^\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\s*$/)
  if (!found) return null
  const lat = Number(found[1])
  const lng = Number(found[2])
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

/** Looks an address or place name up on OpenStreetMap (Nominatim); null when nothing is found. */
export async function geocode(location: string): Promise<LatLng | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(mapQuery(location))}`
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) return null
  const found = (await response.json()) as { lat: string; lon: string }[]
  if (!found.length) return null
  return { lat: Number(found[0].lat), lng: Number(found[0].lon) }
}
