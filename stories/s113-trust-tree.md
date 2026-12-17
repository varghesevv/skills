### Background

The Trust model panel explains each role in words, but not how the roles fit together. Will asked (2026-12-17) for a visual model of the church trust tree on that panel, and agreed the mockup, with the leader's line reading "Gatekeeper for join requests".

### Feature Criteria

1. The Trust model panel shows "The trust tree" under the opening line, above the conditions.
2. The tree reads from the top down: the OWNER, each church with its ADMIN, each home group with its leader, then that group's searchers and providers. Each role is in its own colour.
3. A second church is shown, so the tree reads as spanning several churches.
4. One short line per role says who appoints or admits it. The leader's line is "One per group. Gatekeeper for join requests."
5. On a desktop it is drawn as a tree; on smaller screens as an indented list.
6. All wording uses the active word set. Like the rest of the panel, it names searchers and providers only (no searcher marked Christian).
7. Nothing else on the panel changes.

### Repositories affected:

Frontend: Yes

Backend: No

Mobile: No

### Test Criteria

1. Type check, lint and formatting pass.
2. The tree and the list render with the church word set (checked by screenshot).
