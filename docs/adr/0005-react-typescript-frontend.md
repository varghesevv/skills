# ADR-0005: React and TypeScript frontend

- **Status:** Proposed; the portal structure is amended by [ADR-0016](0016-church-trust-hierarchy-verification-model.md) (see the amendment at the end)
- **Date:** 2026-10-20
- **Deciders:** Project owner

## Context

The frontend must be React. There are four user interfaces (freelancer, work host, organisation, admin/reports).

## Decision

React 18 with **TypeScript** (strict), **Vite**, React Router, TanStack Query, zod for form validation, and an API client generated from the backend OpenAPI schema. One app with role-based portals sharing a design system.

## Alternatives considered

- Separate apps per user type: more duplication, harder to share components.
- Plain JavaScript: weaker safety against API drift.

## Consequences

- Type errors surface when the API changes.
- Shared components keep the four portals consistent.
- A future React Native app can share API types and some logic.

## Amendment (ADR-0016)

The technology choice above is unchanged. The structure is not: there are no longer four account types with their own portals (freelancer, work host, organisation, admin). A person has one account and one status ([verification model](../verification.md)), and the screens a person sees follow that status: member screens (searching and, for providers, listing skills), verifier screens (applicants, members, revocation), church ADMIN screens and OWNER screens. One app with shared components still applies; the "role-based portals" are status-based sections of it.


## Note: what is generated (story S105)

"An API client generated from the backend OpenAPI schema" means the **types**, not a runtime client. `openapi-typescript` (pinned to an exact version as a development dependency) turns the committed contract `docs/openapi.json` into `frontend/src/api/schema.gen.ts`: the request and response bodies of every endpoint. The file is committed and never edited by hand; `make api-types` (or `npm run api:types` in `frontend/`) rewrites it after `make openapi`, and `ci-frontend` fails when it does not match `docs/openapi.json` (`npm run api:types -- --check`).

`frontend/src/api/types.ts` gives the generated shapes the names the screens use (for example `PersonMe` for `PersonMeResponse`). A few fields the contract sends as plain strings, such as a person's status, are narrowed there to the web app's unions. Written by hand, and so not checked against the server: those unions, the generic page envelopes (`Page<T>`, `Paged<T>`), the data of a report (`GET /reports/{name}` has no schema) and the older account types that story S104 removes.

The calls themselves (`frontend/src/api/*.ts`) stay written by hand on the small request helper `api/http.ts`, with no runtime dependency added: a path or method changed on the server is not caught by the type check. A generated runtime client would need its own decision here.
