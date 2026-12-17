### Background

Will asked (2026-12-17) for "some hints on the page for a first time login as a searcher/provider/leader/admin/owner". Everyone lands on Home after they log in, so the hints go there. Will agreed the look and the wording from screenshots of a working version (2026-12-17).

### Feature Criteria

1. The first time someone logs in with a status, Home starts with a card "Getting started as a/an <status>", edged in that status's colour (the role colours of the styling story).
2. The card lists what that status can do first, each line a link to the place it talks about and one sentence on what it is for:
   - Searcher: Search skills, Ratings, Volunteer.
   - Provider: Profile, Periods away, My ratings, Search skills.
   - Group leader: the Leader tab, Join requests, To place, Invite to my home group.
   - Church admin: the Admin tab, Join requests, Existing home groups, Volunteer homes and leaders, Step-down requests.
   - Owner: the Owner tab, Churches, Missing skills labels, Admin handovers, and that they are also the Church admin of their own church (the Admin tab).
3. A person with several roles sees only the card of their status (their highest role).
4. "Got it, hide these hints" puts the card away for good. When the person's status changes (for example searcher to provider, or appointed group leader), the new status's card shows once.
5. Whether a card was hidden is kept in the browser (local storage, per person and status). On another device or browser the card shows again. No backend change.
6. Applicants (pending) and revoked people see no hints.
7. All words use the terminology tokens, so the church word set shows Searcher, Provider, Group leader, Church admin, Owner, church and home group.

### Repositories affected:

Frontend: Yes

Backend: No

Mobile: No

### Test Criteria

1. Web: a searcher sees their card; hiding it keeps it hidden on the next visit.
2. Web: after hiding the searcher card, the same person as group leader sees the group leader card.
3. Web: the owner's card names Missing skills labels and the Admin tab.

### Definition of Done

The test suite passes on CI.
