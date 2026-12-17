### Background

The home page showed the app's own title and blurb ("Find skilled people, or provide your skills" …), or a separate `homepage` title and blurb from initial.json. Will agreed (2026-12-16) that the home page should instead say what Skills is for, using the words already in initial.json: the `purpose` as its heading and the `mission-statement` below it. The `homepage` entry goes away.

### Feature Criteria

1. The home page heading (web and phone) is the `purpose` from initial.json.
2. The line below it is the `mission-statement` from initial.json.
3. Without them, the app's own words are used, and they say the same thing.
4. The `homepage` title and blurb are removed from initial.json, its schema, the example file and GET /app/config.
5. docs/verification.md describes `purpose` and `mission-statement` as shown on the home page.

### Repositories affected:

Frontend: Yes

Backend: Yes

Mobile: Yes

### Test Criteria

1. Type check, lint and formatting pass on the changed frontend files.
2. App.test.tsx passes.
3. Backend initial-config tests and mobile terms tests updated for the removed `homepage` entry.
