### Background

Will asked (2026-12-17) how well Find providers works and whether its tests are enough. A review of main after S112 (location search) found the filters well tested on the backend, but gaps around location search: the speed test was stale (it still used 1–10 ratings, so it failed on the 1–5 rule, and it is off by default so nobody saw), it never timed a location search, and neither the web filter panel nor the app's filter sheet had a test that drops a pin.

This story adds tests only. It changes no behaviour.

### Feature Criteria

None: no behaviour changes.

### Repositories affected:

Frontend: Yes

Backend: Yes

Mobile: Yes

### Test Criteria

1. Backend: the speed test uses ratings from 1 to 5, gives most generated providers a pin around Dubai (some with a travel radius), and times two location searches, one nearest first.
2. Backend: a provider with a travel radius but no pin is never found by a location search, even at 500 km.
3. Backend: results sorted nearest first page through every provider exactly once, in order of distance, and the same query gives the same order (ties included).
4. Web: dropping a pin on Find freelancers searches nearest first within 10 km (the pin rounded to 6 decimal places), shows the chip, the distance box and "About N km away"; a new distance searches again, one outside 1 to 500 km does not; removing the pin goes back to newest first with no distance.
5. App: a pin dropped in the filter sheet sends its point and 10 km and shows the chip; Nearest can then be chosen; removing the chip drops the pin and the sort; a result shows "About N km away".

### Definition of Done

The test suite passes on CI.
