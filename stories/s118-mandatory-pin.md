### Background

A provider's pin was optional (D-60), so a provider who skipped it was quietly left out of every search near a place. No one has joined yet, so there are no old profiles to deal with. Will decided (2026-12-17) to make the pin mandatory, and that it applies to anyone who offers a skill: leaders, ADMINs and the OWNER who offer no skill need no pin (decision D-68).

### Feature Criteria

1. A PROVIDER or above chooses a skill only once they have a pin: `PUT /freelancers/me/labels` with a skill is `422 pin_required` otherwise. Other labels (languages, timings) need no pin.
2. While they offer a skill, `PUT /freelancers/me` cannot clear their pin (`422 pin_required`). Without a skill it can.
3. A searcher who has applied to provide may still choose their skill before they can drop a pin; once admitted they are listed only when they have one.
4. Search lists only people with a pin, with or without a location in the search.
5. Web and app: the profile says under the map that the pin is needed to offer a skill and that searchers never see it; the skills panel asks for the pin first while there is none; a `pin_required` refusal is explained.
6. The demo data gives every provider a pin in Dubai. The initial config is unchanged (it holds no providers, and leaders need no pin).
7. `docs/verification.md` (prose and Data model summary), `docs/verification-decisions.md` (D-68) and `docs/specification/04-api.md` say so.

### Repositories affected:

Frontend: Yes

Backend: Yes

Mobile: Yes

### Test Criteria

1. Backend: a provider without a pin cannot choose a skill but can save languages, and can once they have a pin; a provider with a skill cannot remove their pin, and can after removing the skill; a provider admitted without a pin is not listed until they set one; the existing search and skill-suggestion tests give their providers a pin.
2. Web: the pin hint, the "pin first" line on the skills panel only without a pin, and the `pin_required` message.
3. App: the pin hint, and the "pin first" line only without a pin.

### Definition of Done

The test suite passes on CI.
