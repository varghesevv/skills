### Background

On Find freelancers a searcher could filter by skill, level, languages, timings, rate, availability, rating, church and home group, but not by where a provider is. Will asked (2026-12-11) for "a location on a map plus a radius in km", and chose that both radii count: the searcher's and the provider's.

Main already has the provider's pin (decision D-60: only the provider, the church's ADMIN and the OWNER see it) and the provider's travel radius, `travel_radius_km` (1 to 500 km). This story adds the search that uses them.

### Feature Criteria

1. On Find freelancers (web and app) the searcher can drop a pin on an OpenStreetMap map and choose a distance in km, from 1 to 500. They can remove the pin again.
2. A provider is listed when their travel circle (their pin, with their `travel_radius_km` as radius, 0 when not set) overlaps the searcher's circle. That is, when the distance between the two pins is at most the searcher's km plus the provider's travel radius.
3. A provider with no pin is not listed while a pin is set. Without a pin, search works as before.
4. With a pin, results are ordered nearest first, and each card says "About N km away", in whole km and at least 1.
5. The provider's pin is never sent to a searcher, only the rounded distance (D-60).
6. The filter shows as a removable chip ("Within N km of the pin"), is kept in the address, and counts as one active filter.
7. API: `GET /search/freelancers` takes `near_lat`, `near_lng` and `radius_km` together (`422 location_incomplete` otherwise) and `sort=distance` (needs them). Each result has `distance_km`, null without a pin. `docs/specification/04-api.md` and `docs/openapi.json` are updated.

### Repositories affected:

Frontend: Yes

Backend: Yes

Mobile: Yes

### Test Criteria

1. Backend: providers inside, outside and on the edge of the circle; a provider found only through their travel radius; no pin means not found; nearest-first order; `distance_km` rounded and the pin never returned; incomplete or out-of-range parameters are `422`.
2. Web: the pin and radius round-trip through the address; radius validation; the chip; the distance line on the card.
3. App: the query sent for a pin and radius; nearest first only with a pin; the distance on a result.

### Definition of Done

The test suite passes on CI.
