### Background

Searchers could look for providers within any distance from 1 to 500 km of their pin, which is wider than the UAE. Will decided (2026-12-17) that the largest search distance is 100 km, chosen from fixed steps, and then that it should be a slider: a slider that stops only at 5, 10, 25, 50 and 100 km. A provider's own travel distance is unchanged.

### Feature Criteria

1. On Find freelancers (web and app), once a pin is dropped, the distance is a slider with five stops: 5, 10, 25, 50 and 100 km, starting at 10 km. The chosen distance shows beside it and the circle on the map follows it.
2. Moving the slider searches again at once on a wide screen (no typed value to wait for).
3. A distance in the address that is not one of the five is read as 10 km.
4. API: `radius_km` on `GET /search/freelancers` must be 5, 10, 25, 50 or 100 (`422 radius_choice` for another whole number from 5 to 100, `422 validation_error` otherwise). `docs/specification/04-api.md` and `docs/openapi.json` are updated.

### Repositories affected:

Frontend: Yes

Backend: Yes

Mobile: Yes

### Test Criteria

1. Backend: each of the five distances is accepted; 0, 0.5, 7, 10.5, 101 and 500 are refused; the location tests use the five distances.
2. Web: the slider has the five stops, shows "10 km" at first, and moving it to 25 km searches with `radius_km=25`; the address only gives back one of the five.
3. App: the slider in the map screen has five stops; choosing 50 km sends `radius_km=50`; the pin's query sends a whole number of km.

### Definition of Done

The test suite passes on CI.
