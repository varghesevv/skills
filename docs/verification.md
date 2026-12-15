# Verification rules

> **Short on time, or an AI tool?** Read the [Data model summary](#data-model-summary) at the end first: types, invariants, permission checks and every operation, in one compact section. The prose below explains the reasons and is authoritative if the two ever disagree.

Skills is a closed, high-trust community that spans several sister organisations, such as a group of like-minded churches. Each church is an organisation in Skills. The churches are independent, but they let their members join one shared network, so that searchers can find providers across all of them.

Trust follows the shape of a church: the minister at the top, then the home group leaders, then the members of their groups. Every change to a person's status records who made it, so every member has a chain of trust that leads back to the top.

Accepted, 2026-11-12 ([ADR-0016](adr/0016-church-trust-hierarchy-verification-model.md)). These rules replace those agreed with the product owner on 2026-10-24.

## Context

- Expected scale: about 10,000 users, of whom at least 4,000 are providers.
- Churches do not keep a formal membership roll, so verification cannot rely on one. Trust comes from people who know each other instead.

## What "verified" means

A person is **verified** when a verifier admits them: their status is SEARCHER or higher, and not REVOKED. A PENDING applicant is not yet verified. Being verified means meeting the conditions for the status they hold, and being in a home group is not enough on its own.

There are two lists of conditions, each the same for every church (decision D-66). The **searcher conditions** are for everyone admitted. The **provider conditions** are the extra ones a PROVIDER, and everyone above, also meets. A home group welcomes people who are not Christians, and Skills lets them search: a searcher need not have a testimony, but a provider must. Each condition is a short description shown beside a checkbox; it has no other meaning in the system. The initial config (`searcher-conditions` and `provider-conditions` in `initial.json`) gives the default wording, the OWNER confirms or edits it once during [setup](#creating-a-church), and it is fixed after that. At a minimum:

- a **searcher** attends their home group reasonably regularly, attends their church reasonably regularly, and agrees with their church's constitution;
- a **provider** also has a credible testimony.

A searcher may be a Christian too. When their leader knows them as one, the leader also ticks the provider conditions for them, at admission or later, and they become a **searcher marked Christian** (decision D-67). They stay a SEARCHER: the status is unchanged, and they search like any searcher, but `christian` is set on them and the history records the confirmation. A PROVIDER or leader who steps down, or is moved down, to SEARCHER keeps their testimony and is a searcher marked Christian too. A searcher whose provider conditions are not confirmed is a plain searcher. Revocation, a breach of trust, ends the testimony. Leaders see the flag as Christian: Yes (or nothing). A plain searcher never sees it: their screens only say that vouching or leading is not open to them, and the Trust model panel every member reads names providers and above only.

Someone **with a testimony** is a PROVIDER or above, or a searcher marked Christian. Because a plain searcher may not be a Christian, the steps that bring other people in or lead them are for people with a testimony: vouching, volunteering to lead a group, and being appointed a leader or ADMIN. Any searcher can still offer their home for a group.

The verifier who admits someone confirms every condition from their own knowledge. Vouches are evidence that others know the applicant, but they do not replace this judgement. To admit, the verifier ticks each condition for the status they are admitting to (the searcher conditions for a SEARCHER; both lists for a searcher marked Christian and for a PROVIDER, including a searcher becoming a provider); the Admit button works only when all of them are ticked, and the server refuses an admission that does not confirm every one. The history records the wording that was confirmed. Once setup is complete the wording does not change, and every admission keeps the wording confirmed at the time. A verified person who no longer meets these conditions can have their status changed or be [revoked](#revocation) by a verifier with authority over them.

The people created when Skills is set up (the OWNER, the ADMIN of each church and each home group's leader, from the initial config or `create-owner`) are verified by that setup: the platform operators and the OWNER confirm the conditions for them.

**Members.** A **member** of a home group or church is a verified person in it (SEARCHER or higher). A PENDING applicant belongs to the group they applied to, but is not a member until they are admitted. Only a member who is a PROVIDER or above can be appointed: a successor leader or ADMIN has always met the provider conditions. Applicants still count when deciding whether a group or church is empty: a group with waiting applicants is not empty, so it is never closed while they wait.

## Structure

```
Skills ── always exactly 1 OWNER (authority over every church)
└── Church (organisation) ── always exactly 1 ADMIN
    └── Home group ── always exactly 1 leader, who belongs to it
        └── Members: SEARCHERs, PROVIDERs, and the leaders above
```

- **Every open, non-revoked person (PENDING or above) belongs to exactly one home group, and so to exactly one church**, as a member or, while PENDING, as an applicant. This includes the VERIFIER, the ADMIN and the OWNER. A revoked person belongs to no home group, only to their church's revoked list. The one exception is an applicant **waiting to be placed** (see [Joining](#joining)): they belong to a church but not yet to a group, until one of its leaders takes them into theirs.
- There is always exactly one OWNER. They belong to a home group in one church, usually the first, and **are always that church's ADMIN**: the OWNER is an ADMIN with platform-wide powers.
- **Every church always has exactly one ADMIN**, and is made up of home groups. The ADMIN is the person of ADMIN status in that church, or, in the OWNER's own church, the OWNER. The OWNER's church has no separate person of ADMIN status.
- **Every home group always has exactly one leader, who belongs to that group.** It can have any number of other members.
- These "always exactly one" rules hold because of [succession](#succession): nobody stops leading without a successor being appointed in the same step.
- The ADMIN can change the status of members of any home group in their church, so in any group both the ADMIN and the group's leader can do so.
- **Searching crosses church lines:** a searcher can find and hire providers in any church.

## Roles

| Role | Who, in church terms | Scope | What they do |
|---|---|---|---|
| **OWNER** | The person who set up Skills, usually the minister of the first church | The whole platform | Creates churches, appoints and replaces ADMINs, and can set anyone's status. Appoints home group leaders only in their own church, as its ADMIN |
| **ADMIN** | The minister of a church | Their church | Appoints its home group leaders (pairing a volunteer leader with a volunteer home, or appointing a successor), and can admit or move members of any group in the church |
| **VERIFIER** | A home group leader | Their home group | Grows their group: invites people, admits them, and agrees moves in and out |
| **PROVIDER** | A member | Their home group | Lists their skills and services |
| **SEARCHER** | A member | Their home group | Finds providers for work they need doing |

A person holds one status at a time, and **a higher status includes everything the statuses below it can do.** So a PROVIDER can also search, and a VERIFIER, ADMIN or OWNER can also list their skills and services, and search. In the same way, an ADMIN or the OWNER can lead their own home group, and the OWNER is always the ADMIN of their own church.

### Verifiers

**Verifier** (lower case) means anyone who can change another person's status: a VERIFIER, an ADMIN or the OWNER. Verifiers have their own screen for managing status, alongside the member screens they also use. **VERIFIER** (capitals) means the home group leader status specifically.

## Statuses

From lowest to highest:

| Status | Meaning |
|---|---|
| **REVOKED** | A breach of trust. Removed from their home group and any role, and kept on their church's revoked list. No access, and fewer rights than PENDING: they cannot vouch or be vouched for. |
| **PENDING** | Joined and waiting to be admitted. Every new account starts here. No access, except to see the list of churches and their home groups and leaders, so they can choose a group. |
| **SEARCHER** | Admitted as a searcher, meeting the searcher conditions (no testimony needed). Can search, and offer their home for a group. A plain searcher cannot vouch or lead; a searcher marked Christian, whose leader also confirmed the provider conditions, can vouch and volunteer to lead like a PROVIDER. |
| **PROVIDER** | Admitted as a provider, meeting the provider conditions too. Can vouch and volunteer to lead. Can list skills and services, and search. (A SEARCHER who has applied to provide can already choose their skills; they are listed only once admitted.) |
| **VERIFIER** | Leader of a home group. Can also do everything a PROVIDER can. |
| **ADMIN** | Leader of a church. Can also do everything a VERIFIER can. |
| **OWNER** | Leader of the whole platform. Can also do everything an ADMIN can. |

## Who can change whose status

| Verifier | Can change | Can set |
|---|---|---|
| **OWNER** | Anyone except themselves | Any status below OWNER, including appointing or replacing a church's ADMIN. A new OWNER is only made by [handover](#owner-succession). |
| **ADMIN** | Anyone in their church below ADMIN | REVOKED up to VERIFIER |
| **VERIFIER** | Anyone in their home group below VERIFIER | REVOKED, SEARCHER, PROVIDER |

1. A verifier cannot override a revocation or a leader appointment made by a higher verifier. For example, a VERIFIER cannot reinstate someone an ADMIN revoked. Ordinary admissions (SEARCHER or PROVIDER) can be changed by any verifier with authority over that person, whoever made them.
2. Nobody can change their own status, except for the OWNER handing over (see [Owner succession](#owner-succession)) and a VERIFIER closing their group (see [Closing home groups and churches](#closing-home-groups-and-churches)).
3. Only the OWNER can create a church. A home group is started by a member with the ADMIN's approval (see [Starting a home group](#home-group-leaders)).
4. **Only the church's ADMIN appoints its home group leaders.** The ADMIN is the minister of their church and bears the responsibility of appointing its leaders; the OWNER does not, and appoints leaders only in their own church, where they are its ADMIN. The ADMIN appoints a leader by starting a group with them as its leader, by approving a member's new group, or as part of [succession](#succession). Only the OWNER can appoint an ADMIN, in the same way. Anyone appointed as a leader must already be a member with a testimony (a PROVIDER or above, or a searcher marked Christian): an applicant is not yet verified, and a plain searcher need not have a testimony.
5. An admitted member can move to another home group in the same church by agreement (see [Moving between groups](#home-group-leaders)), or be moved by the ADMIN (or the OWNER). Moving a group's leader out of it is a [succession](#succession): a successor is appointed in the same step. To change church, an admitted member leaves and joins again in the new church, where different people know them.

### What verifiers can see

A VERIFIER sees the members of their home group, an ADMIN sees everyone in their church, and the OWNER sees everyone. Each also sees the revoked list for their scope (for a VERIFIER, the people revoked from their group), and anyone in that scope who is flagged for re-checking.

## History

1. Every status change is kept in a permanent history: who changed it, from what, to what, and when.
2. Each profile also records the verifier who set its current status. Following those links back gives the person's chain of trust.
3. The history is what [Revocation](#revocation) uses to find everyone a revoked leader admitted.

## Creating a church

1. **Setting up Skills.** When the OWNER creates their profile, they also give the name of their church and of their home group. This creates the first church, with that home group inside it. The OWNER is its first member, the group's leader and the church's ADMIN, so the church is complete from the start.
   - **Or from an initial config.** The platform operators can instead set Skills up from a file read when the server starts (`initial.json`, story S100). The file holds **only the structure**: one church (the `organisation`), its home groups (each with its name, its location, a Google Maps link, and its public area), who is the OWNER, the church's ADMIN and each group's leader (with placeholder names, emails and mobile numbers), and the default wording of the searcher and provider conditions. It may also give the home page's title and blurb (`homepage`), the line at the top of Join (`purpose`) and display words that replace the installation's own (`labels`, for example the organisation shown as "Church"). None of these is part of the structure: they are read at every start and never compared. A group's location is not compared either: it is set when the group is created, and a later start gives it only to a group that has none, so a location changed in the app is kept. It holds no passwords. The file itself is never committed (the repository is public); `backend/initial.example.json` is the committed example. Further churches are created in the app, as below. The rules are the same as for any church: the OWNER is the ADMIN of their own church; every ADMIN and every leader belongs to one home group of their church (a leader to the group they lead); an ADMIN may also be named as the leader of one of their groups. The OWNER and an ADMIN need not lead a group. Searchers and providers are never in the file: they join and are admitted with their vouches, as usual.
     1. **First start.** On an empty installation the server creates the tables and the structure, as one operator change in the history, so nobody's status is recorded as set by a person. Nobody can log in yet. The server writes a **one-time setup code** to its log.
     2. **Setup.** Whoever can read the server log opens the setup page with that code. The OWNER enters their own name, email, mobile number and password; the name, email and mobile number of every ADMIN and leader in the file; and confirms or edits the wording of the searcher and provider conditions. When setup is complete the code stops working.
     3. **Everyone else's password.** Each ADMIN and leader receives a **set-your-password link** (written to the server log until email is available) and chooses their own password. Nobody, the OWNER included, ever knows another person's password.
     4. **Later starts** check only the structure in the file (the name of the church and its home groups, that the OWNER is its ADMIN, and which groups the OWNER leads) against the database, and refuse to start when they differ. People's details are never compared: they live only in the database.
2. **Other churches.** To create a church, the OWNER invites its ADMIN by email, giving the church's name. The church is created when the invitation is accepted, so it never exists without an ADMIN.
3. The invited person joins through the invitation and becomes the church's ADMIN directly, with the OWNER recorded as the verifier who set their status. They do not go through PENDING. As part of accepting, they give the name of their home group and its public area, which creates it with them as its first member and its leader.
4. Members then start the church's other home groups, with the ADMIN's approval (see [Home group leaders](#home-group-leaders)).

## Home group leaders

1. **A leader leads only the group they belong to.** A leader is anyone of VERIFIER status or higher, and each person leads at most one group: their own.
2. **Starting a home group.** A new group starts when the church's ADMIN pairs a **volunteer leader** with a **volunteer home** (see [Volunteers](#volunteers)). Nobody asks to start a group any more, and the ADMIN no longer starts one with only a leader: every new group has a home to meet in. In one step the group is created with the home's location, area and capacity, meeting on the day the ADMIN chose at the time the leader and the home are both free; the leader moves into it as its leader, a VERIFIER set by the ADMIN; and the host moves into it as a member. The OWNER does this only in their own church. (Groups created with a new church have no host; a group in the initial config may name one.)
3. **Where a group meets.** A home group can have a **location**: an address, a place name or a Google Maps link, shown as a small map. Only the group's leader sets or changes it: where the group meets is theirs to say (the ADMIN and the OWNER can see it but not change it). Because a group often meets in someone's home, only the group's members (SEARCHER or above), its leader, the ADMIN and the OWNER can see it. Applicants and people choosing a group to join do not. A group can also have a **pin**: its place on a map (a latitude and a longitude), seen by exactly the same people as its location and set, moved or cleared only by its leader (decision D-59). A group's members see it on a map on their group's page. So that people choosing a group can still tell where it meets, **every group advertises a public area**: a few words such as "Al Barsha, near the Mall of the Emirates" (up to 120 characters), never the address. Everyone choosing a group sees it. It is given whenever a group is created (from a volunteer home, accepting an ADMIN invitation, or the initial config), and after that only the group's leader changes it, like the location; it cannot be cleared. A group from before this has none until its leader sets it: people choosing a group see that it is not set yet, and the leader is reminded on their group's page. Every group also says **when it meets**: a day of the week and the time it starts and finishes (for example Thursdays, 19:30 to 21:30). Everyone choosing a group sees it. The volunteer home gives it, and it becomes the group's; after that only the group's leader changes it. A group from before this has none until its leader sets it.
4. **Growing a group.** A leader can share an invitation link to their group. People who join through it become PENDING in that group, and are admitted in the usual way.
5. **Moving between groups.** An admitted member can move to another home group in the same church when three people agree: the member, the leader of the group they are joining, and the leader of the group they are leaving. No ADMIN is needed. The ADMIN (or the OWNER) can also move members directly. A leader cannot move while they lead: a VERIFIER first sends a [step-down request](#succession) and the ADMIN appoints their successor; an ADMIN or the OWNER [hands their group on](#succession) and keeps their status.
6. **How many a group holds.** A home group has a **capacity**: the most people it can hold, counting everyone in it, its leader and its PENDING applicants included. The volunteer home gives it (10 is offered, and the host may change it); after that only the group's leader changes it, like the location. A group with no capacity (one started before capacity existed) has no limit. Everyone choosing a group sees how many **places are left** (capacity minus the people in it). When none are left, the group is **full**: nobody new can be added to it, whichever way they would come in (joining or changing their choice, an invitation link, a move by agreement or by the ADMIN, a leader closing their group into it, or a reinstatement). Nobody is ever removed because a group is full: a leader who lowers the capacity below the number already in it just closes it to newcomers until people leave.

## Volunteers

Leading a group and hosting it are separate offers, usually from different people. The ADMIN pairs them.

1. **Volunteering to lead.** Any PROVIDER or searcher marked Christian who leads no group can offer to lead one; a plain searcher cannot. They give **when they are free** (one or more weekly slots, for example Tuesdays and Thursdays, 19:00 to 22:00) and **how far they will travel**: their own public area (a few words, never their address) and a distance in kilometres. They may also drop a **pin** where they live; only the ADMIN and the OWNER see it, and it is used only to measure how far homes are from them. One open offer per person; they can change or withdraw it while it is open.
2. **Volunteering a home.** Anyone can offer their home for a home group: an applicant **when joining**, or an admitted member later from their own page. The offer gives the details a group needs: the address or a Google Maps link (seen only by the ADMIN and the OWNER until a group meets there), a public area, how many people it can hold, and **when the home is free**: one or more weekdays and a time window, for example Tuesdays and Thursdays, 18:00 to 22:00. The window is wider than a meeting: the group's leader chooses the meeting inside it. The host may also drop a **pin** on a map where the home is; it is seen by the same people as the address. Dropping a pin fills in the public area with the **community** the pin falls in (for example "Al Barsha 1"), which the host can still change. Communities are looked up from outlines kept on the server, so a pin is never sent outside Skills to be named. They can change or withdraw an offer while it is not in use. A leader (VERIFIER or above) does not offer a home, because the host moves into the group that meets there.
3. **Host status.** Hosting is not a [status](#statuses): everyone keeps their status and also has a **host status**, which is NONE, **PENDING_HOST** (they have an open home offer not yet in use) or **HOST** (a group meets in their home). For example, Mia, a PROVIDER, offers her flat: she stays a PROVIDER, is listed and searchable as before, and is a PENDING_HOST until a group meets there, then a HOST.
4. **Pairing.** The church's ADMIN sees the open leader offers and home offers of their church, on a Volunteers page. For each home it shows the leaders who are free on one of its days at a time that overlaps its window, with each leader's area and distance; when the home and the leader both have a pin, it also shows how far apart they are, nearest first, and the ADMIN sees every open home, open leader and group of their church as pins on a map. The ADMIN judges whether the home is near enough. Only admitted people's offers can be paired: an applicant's home offer waits until they are admitted. The ADMIN picks a leader, a home and one of the home's days, names the group, and in one step: the group is created as in [Home group leaders](#home-group-leaders); the leader's offer closes; the home offer is in use; the host moves into the group (leaving their old one) and becomes a HOST. Both are notified. The home's pin, if it has one, becomes the group's. The group first meets on that day for the whole overlap of the home's window and the leader's free time; the leader then narrows it on their group's page. While the group meets in a home, its meeting stays on one of the home's days and inside its window.
5. **When a group stops meeting in a home.** If the group closes, the home offer is open again and the host is a PENDING_HOST, so it can be paired again. If the host stops hosting (they withdraw the home, move, leave or are revoked), the group keeps its details until its leader changes them, the host's offer closes, and the ADMIN is told so they can find the group a new home.

## Succession

**Nobody ever stops leading a group or a church without a successor being appointed in the same step.** This is what keeps exactly one OWNER, one ADMIN per church and one leader per group at all times.

1. **Successor for a group.** Whenever a group's leader stops leading it (stepping down, being moved, replaced or revoked, or a handover), the church's ADMIN appoints a new leader in the same step. The new leader must be a member with a testimony (PROVIDER or above, or a searcher marked Christian) (applicants and revoked people are not members) and becomes VERIFIER unless higher: a member of that group, or, when nobody in the group can lead it (its other people are plain searchers or applicants), a PROVIDER or searcher marked Christian of another group in the same church who moves into it in the same step (not someone who leads their own group). An applicant can become the leader only by being admitted first, with the conditions confirmed. If the group has nobody else in it, not even an applicant, and the old leader is leaving it (revoked, moved or leaving Skills), the group is closed in the same step. A leader who is their group's only member and wants to stay in Skills steps down by [closing the group](#closing-home-groups-and-churches) instead.
2. **Successor for a church.** Whenever an ADMIN stops being ADMIN (stepping down, or being replaced or revoked), a new ADMIN is appointed in the same step. The new ADMIN must already be a member of that church with a testimony (PROVIDER or above, or a searcher marked Christian), and becomes ADMIN directly. If they also lead a group, they keep leading it. If nobody else is in the church (applicants included), it is closed in the same step.
3. **What happens to the person stepping down.** They stay in their own home group and become a PROVIDER (or a searcher marked Christian, if they prefer to search only), without the usual vouches, because as a leader they could already provide and their testimony was already confirmed. The change is recorded as set by the verifier above them, so the chain of trust stays unbroken, even when the step-down is self-initiated (a VERIFIER closing their own group is recorded as set by the church's ADMIN). That verifier can later change it like any ordinary admission. This is not a breach of trust, so nobody they admitted is flagged. (Revocation is different: see [Revocation](#revocation).)
4. **Handing a group on.** An ADMIN or the OWNER who leads their own group can appoint another member of it with a testimony (PROVIDER or above, or a searcher marked Christian) as its leader. They keep their own status.
5. **A VERIFIER asks to step down.** A VERIFIER can never leave their group without a leader on their own. While they lead, they cannot move to another group, close the group while others are in it, or close their account. Instead they send a **step-down request** to the church's ADMIN, with an optional reason. The ADMIN is notified and sees it in a list until it is decided, so the decision is always put in front of them. One request per leader can be open at a time, and the VERIFIER can withdraw it while it is open.
   - The ADMIN either **appoints a successor**, as in point 1 (a member of the group, or a member of another group of the church who moves in), and the VERIFIER steps down as in point 3; they can then move or leave as anyone else;
   - or **declines** the request, and the VERIFIER keeps leading.

   A leader who is the only person in their group (no members, no applicants) can close it themselves instead (see [Closing home groups and churches](#closing-home-groups-and-churches)). Revocation is different: it cannot wait, so whoever revokes a leader appoints the successor in the same step. That is why only the church's ADMIN revokes a VERIFIER (the OWNER only in their own church): revoking them appoints the group's next leader.
6. **An ADMIN asks to hand over.** An ADMIN can never leave their church without an ADMIN on their own either. While they are ADMIN they cannot close their account. Instead they send a **handover request** to the OWNER, with an optional reason, naming who should take over:
   - **the new ADMIN**: any member of the church with a testimony (PROVIDER or above, or a searcher marked Christian) other than themselves, for example a member of their own home group or the leader of another group, who keeps leading it;
   - **a new leader for their own group**, if they lead it and anyone else is in it: a member of that group with a testimony (PROVIDER or above, or a searcher marked Christian). The new ADMIN can be both, if they are in that group. If nobody else is in the group, they keep leading it, as its VERIFIER (point 8).

   The OWNER is notified and sees it in a list until it is decided. The OWNER either **accepts** it, and every appointment happens in one step, with the ADMIN stepping down as in point 3 and recorded as set by the OWNER; or **declines** it, and nothing changes. The OWNER does not choose other people: to appoint someone else, they decline and replace the ADMIN directly. If someone named is no longer eligible when the OWNER decides, the request cannot be accepted. One request per ADMIN can be open at a time, and the ADMIN can withdraw it while it is open. This does not apply to the OWNER, who is their own church's ADMIN and hands over as in [Owner succession](#owner-succession).
7. **The OWNER replaces an ADMIN.** The OWNER names only the new ADMIN, never a group's leader. If the old ADMIN leads a home group, they keep leading it, as its VERIFIER, and the new ADMIN can appoint someone else later as in point 1. The one time the OWNER names a group's leader is when they **revoke** an ADMIN who leads a group with others in it: revocation cannot wait, and at that moment the church has no ADMIN to ask.
8. **No successor available.** If a leader steps down while staying where they are, and nobody can succeed them, they keep that leadership role, with the matching status (VERIFIER for a group, ADMIN for a church), instead of becoming a PROVIDER. This mainly arises when the OWNER hands over while alone in their church or group.

| Situation | Who acts | Successor appointed in the same step |
|---|---|---|
| A VERIFIER steps down, or wants to move or leave | ADMIN, deciding their step-down request | New leader for the group |
| A VERIFIER is moved to another group | ADMIN | New leader for the group they leave |
| A VERIFIER is replaced | ADMIN | The replacement |
| An ADMIN steps down, or wants to leave | OWNER, accepting their handover request | New ADMIN, and a new leader for any group they led, both named in the request |
| An ADMIN is replaced | OWNER | The replacement only; they keep leading any group they led, as its VERIFIER |
| A VERIFIER is revoked | The church's ADMIN (the OWNER in their own church) | New leader for the group |
| An ADMIN is revoked | OWNER | The replacement, and a new leader for any group they led with others in it |
| The OWNER hands over | OWNER, then the new OWNER | See [Owner succession](#owner-succession) |

### Owner succession

1. **Planned handover.** The OWNER chooses an ADMIN to succeed them. They also name a new ADMIN for their own church, since they will no longer be its ADMIN, and a new leader for their own group if they lead it. The handover completes, in one step, when the chosen ADMIN accepts it. The new OWNER stays in their own home group and remains their own church's ADMIN, as every OWNER is, keeping any group they led.
2. The outgoing OWNER becomes a PROVIDER (or SEARCHER, as they choose when they propose the handover) in their home group, set by the new OWNER, as in [Succession](#succession). If they keep a role because nobody can take it over, they are an ADMIN (they keep their church) or a VERIFIER (they keep only their group) instead.
3. **Fallback.** If the OWNER is unavailable and cannot hand over, or has breached trust, the platform operators change the OWNER directly in the database, outside the app. They make the same appointments in one change: a new OWNER from the ADMINs, a new ADMIN for the old OWNER's church, and a new leader for any group the old OWNER led. This is recorded in the history like any other status change.
4. An OWNER replaced for a breach of trust is REVOKED, as in [Revocation](#revocation), and the new OWNER clears the resulting flags.

## Closing home groups and churches

1. Closed groups and churches are kept, marked with the date they were closed, so the history and revoked lists that refer to them stay intact. Nobody can join a closed group or church.
2. A home group can only be closed once its leader is its last member. The other members move to other groups first, by agreement or by the ADMIN. Waiting applicants count: the leader admits or declines them first.
3. **The leader closes the group by transferring out.** The leader moves themselves into another home group in the same church. In one transaction they leave their group, the group is closed, and they join the other group:
   - a VERIFIER no longer leads a group, so they become a PROVIDER or a SEARCHER, as in [Succession](#succession);
   - an ADMIN or the OWNER keeps their status.
4. A group can also be closed as part of [succession](#succession), when its leader stops leading and it has no other member.
5. **Closing a church.** Only the OWNER can close a church, and not the one they belong to. Closing it closes the church and all its home groups, and closes all its members' accounts (they are [kept for history](#leaving)). This is not a breach of trust: nobody is revoked or flagged. Former members who want to stay in Skills join again, choosing another church and one of its home groups. The church's revoked list is kept, so revoked people still cannot join again.

## Joining

1. **Joining.** Anyone can join. As part of joining, the applicant:
   1. is shown the list of churches and selects one;
   2. is then shown the home groups in that church, each with its name, its leader's name, its area, when it meets and how many places are left, and selects one that is not full. A map shades each **community** that has a group, with how many (for example "2 groups in Al Barsha 1"); a group's community comes from its pin, and the map never shows a pin. A group without a pin is listed but not on the map. Someone who does not know which group is near them can instead **ask to be placed**: they give their own public area (a few words such as "Jumeirah 1, near Mercato", up to 120 characters; never their address);
   3. chooses whether they are applying to be a searcher or a provider, so the leader knows which vouches they need;
   4. introduces themselves to the group's leader: who they are and why they would like to join (up to 2000 characters). Only those who may admit them (the group's leader, the church's ADMIN and the OWNER) see it; while they wait to be placed, every leader of a group in the church sees it too.

   Joining through a group's invitation link selects the church and group automatically.

   Joining is complete once a group is selected, or once they have asked to be placed. With a group, the applicant joins that group as PENDING, and its leader is sent a notification.

   **Waiting to be placed.** Someone who asked to be placed is PENDING in the church but in no group yet. The request goes to the leaders, not to the ADMIN: every leader of an open group in that church is notified and sees them in a list of people waiting to be placed, with the area they gave, their introduction and what they are applying for. Any one of those leaders can **take them into their own group** (if it is not full). The first to do so wins: the person becomes an ordinary PENDING applicant in that group, the area they gave is no longer kept, and they leave the other leaders' lists. They are then vouched for and admitted in the usual way. Nobody can admit someone who is still waiting: only a group's leader (or the ADMIN or the OWNER) admits, and only once they are in a group. While waiting, the person can still choose a group themselves (see point 2), and vouches can already be given.
2. **Changing the choice.** While still PENDING, an applicant can choose a different church or group, or change what they are applying for. The newly chosen leader is notified, and any vouches already received still count. Someone waiting to be placed who chooses a group stops waiting.
3. Every profile has a picture, name, email, phone number, status, home group, the vouches received, and the ID of the verifier who set their current status (empty for new applicants). A PROVIDER (or anyone above) may also drop a **pin** roughly where they are based. Only they, the church's ADMIN and the OWNER can see it; searchers never see it, and it is cleared when the account closes (decision D-60). They may also give a **business address**, written as they like; unlike the pin, every member who can see their profile sees it, searchers included. It is optional, so a provider who works from home need not publish where they live, and it is cleared when the account closes (decision D-61). Their **About me**, up to 500 characters of their own words, is seen the same way, by every member who can see their profile, and is also cleared when the account closes (decision D-62). The OWNER keeps the one list of skills that every church shares. A provider offers **one skill** from it, at a skill level they choose (decision D-64). A provider who cannot find their skill in it may **suggest a missing skill**. The suggestion waits for the OWNER, who approves it, perhaps correcting its name, or declines it. Until then nobody else sees it, and it is not searched. An approved skill joins the list for everyone and becomes the skill of the person who suggested it, in place of the one they had; either way they are told (decision D-63).

   Any admitted member (SEARCHER or above) may **send feedback** about the site itself: a bug, a missing feature or an idea, with the page they came from. Only the OWNER reads it. The OWNER marks it new, planned, done or won't do, and the sender is told of each change. Feedback is kept when its sender leaves, with an empty name, like the log of number views (decision D-65).
4. **One account per person.** Email and phone number must each be unique among open accounts across all of Skills, so nobody can hold two accounts. Revoked accounts count as open, which is what stops a revoked person joining again.
5. While someone is PENDING, others vouch for them. Anyone with a testimony (a PROVIDER or above, or a searcher marked Christian) who is not REVOKED can vouch; a plain searcher cannot, because they need not have a testimony.
6. **Finding applicants.** PENDING applicants are not searchable. After joining, an applicant gets a vouch link to send to people who know them, and vouches are given through that link. There is **one link per application**: it is made for them and is always on their home, ready to copy or share. It does not expire and cannot be replaced; it stops working once they are admitted, declined or leave. Only a PROVIDER or above can vouch through it, and the leader sees every voucher's name, so a link passed on costs little.
7. A voucher can withdraw their vouch until the applicant is admitted.
8. The applicant's home group leader sees the group's PENDING applicants with their vouches, most-vouched first. The leader is expected to know the people in their group, so their decision to admit someone counts as a vouch.
9. A verifier can admit an applicant once they have the vouches their role needs, and only when the verifier can confirm that the applicant meets the conditions in [What "verified" means](#what-verified-means). Admitting someone is that confirmation:

| Applicant | Vouches needed | Then |
|---|---|---|
| **Searcher** | Just 1: their home group leader's own sign-off | Their home group leader admits them as SEARCHER |
| **Provider** | At least 2: 1 from their home group leader, and 1 from anyone else with a testimony (PROVIDER or above, or a searcher marked Christian), in any church | Their home group leader admits them as PROVIDER |

A searcher has a lighter check than a provider, because a provider is the role others rely on for work.

10. The church's ADMIN can also admit members of any home group in their church. The ADMIN's vouch then counts as the home group leader's.
11. **Declining.** If the leader does not know an applicant, they can decline the application. This closes it entirely, like [leaving](#leaving): nobody is put on the revoked list, and the person can join again later. If the applicant has simply chosen the wrong group, the leader can tell them instead, and they choose again while still PENDING.
12. **Searcher to provider.** An existing searcher who wants to become a provider needs the same vouches as a new provider applicant. They get a vouch link in the same way, and keep searching while they collect vouches. Their home group's leader (or the ADMIN or OWNER) admits them as a provider once they have the vouches, or declines the request. Declining a request only ends the request: the person stays a searcher, their vouch link stops working, the vouches stay on record and they are told; they may ask again. It is not a change of status, so it writes no history row, and nothing is closed.
13. Verifiers should be readily available, so applicants are not left waiting.

## Leaving

1. A PENDING applicant, a SEARCHER or a PROVIDER can close their own account. This is not a breach of trust: they are removed from their home group but not put on the revoked list, and nobody they admitted is flagged.
2. **Closed accounts are kept, not deleted.** A closed account is marked with the date it was closed and can no longer be used, but its history stays, so every chain of trust that runs through that person remains intact. The same applies to declined applications and to accounts closed when a church is closed.
3. **Leaders step down first.** A VERIFIER or ADMIN cannot close their account while they lead. A VERIFIER sends a [step-down request](#succession), and the ADMIN decides and appoints their successor; an ADMIN sends a [handover request](#succession) naming their successors, and the OWNER accepts or declines it (the OWNER can also replace an ADMIN directly). As a SEARCHER or PROVIDER they can then close their account. A VERIFIER who is their group's only member [closes the group](#closing-home-groups-and-churches) instead. The OWNER hands over (see [Owner succession](#owner-succession)).
4. Someone who has left can join again later with the same email and phone number. This creates a new account, as PENDING, like any new applicant.

## Revocation

1. Only a verifier can set a status to REVOKED, within the limits in [Who can change whose status](#who-can-change-whose-status). Revocation means a breach of trust, not someone simply leaving. The one exception is the OWNER, who can only be revoked by the platform operators (see [Owner succession](#owner-succession)).
2. A revoked person is removed from their home group and any role they held, and kept on their church's revoked list, with a record of the group they were removed from. If they led a group or a church, a successor is appointed in the same step (see [Succession](#succession)).
3. A revoked person cannot join again with the same email or phone number. Only a verifier at the same level as the one who revoked them, or higher, can reinstate them, and reinstating them means placing them in a home group again. A VERIFIER can reinstate someone they revoked from their own group, since they are best placed to make that judgement.
4. Revoking someone does not change anyone else's status. Instead, if the revoked person was a VERIFIER, ADMIN or OWNER, everyone whose current status they set is **flagged for re-checking**. Those people keep their access in the meantime.
5. The flag is cleared when a verifier at the revoked leader's level or higher re-confirms the person (or changes their status). For someone set by a revoked VERIFIER, that is the leader of the group they are now in, or the church's ADMIN. For someone set by a revoked ADMIN, it is the church's new ADMIN or the OWNER. For someone set by a revoked OWNER, it is the new OWNER. The re-confirming verifier is recorded as the new link in that person's chain of trust. Flags have no deadline, but flagged people are shown prominently on the verifier's screen until they are cleared.
6. Vouches given by a revoked person no longer count towards any applicant who is still PENDING.

## Why this design

- It mirrors how a church already works: the minister knows the home group leaders, and they know the people in their groups.
- Groups grow from the bottom up: members start groups and leaders bring people in and agree moves, while the layers above only approve. This keeps the load on ADMINs and the OWNER light.
- Every open, non-revoked person belongs to a home group, and the OWNER is simply an ADMIN with the widest scope.
- There is always exactly one OWNER, one ADMIN per church and one leader per group, because every succession happens in a single step.
- Every leader who steps down is treated the same way, so there are no special cases for handovers.
- Every admitted person has a recorded chain of trust that leads back to the OWNER.
- Requiring the home group leader's vouch for every provider keeps the higher-trust role tied to church leadership, while the second vouch adds an independent witness.
- Flagging rather than resetting on revocation means one bad appointment does not lock out every genuine member that person approved.

## Relation to the current specification

The [specification](specification/README.md) still describes organisations vouching for freelancers. These rules replace that model at the product level; the specification, data model and API need updating to match before the rules are built.

## Data model summary

A compact, typed restatement of the rules above, for quick reading by people and AI tools. If this summary and the prose ever disagree, the prose is authoritative.

### Types

```ts
// Ordered lowest → highest. A higher status can do everything a lower one can.
// Verified = SEARCHER or higher (not REVOKED): admitted by a verifier who confirmed the searcher
// conditions, and for PROVIDER and above the provider conditions too, such as a credible testimony
// (see "What verified means"). Vouching, leading and being appointed are for people with a testimony:
// PROVIDER and above, and searchers marked Christian (D-67).
enum Status { REVOKED = 0, PENDING = 1, SEARCHER = 2, PROVIDER = 3, VERIFIER = 4, ADMIN = 5, OWNER = 6 }

type Id = string;
type Weekday = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
type Time = string;                // 24-hour clock, such as "19:30"
type Slot = { day: Weekday; starts: Time; ends: Time };
enum HostStatus { NONE = "none", PENDING_HOST = "pending_host", HOST = "host" } // beside Status, never part of it

interface Church {
  id: Id;
  name: string;
  adminId: Id;                   // never null; the church's ADMIN, or the OWNER in the OWNER's own church
  closedAt: Date | null;         // set when the OWNER closes the church; kept for history and its revoked list
}

type Pin = { lat: number; lng: number }; // a place on a map (WGS 84 degrees)

interface HomeGroup {
  id: Id;
  churchId: Id;
  name: string;
  leaderId: Id;                  // never null while open: succession always appoints a successor in the same step
  location: string | null;       // where it meets: an address, place name or Google Maps link (≤500 chars);
                                 // seen only by its members (SEARCHER+), its leader, the ADMIN and the OWNER
  pin: Pin | null;               // its place on a map; seen by the same people as location; set by its leader only.
                                 // Its community (looked up from the pin, never stored) is public
  area: string | null;           // a few public words on where it meets (≤120 chars), never the address;
                                 // seen by everyone choosing a group. Given whenever a group is created;
                                 // then set (never cleared) by its leader only. Null only for a group from
                                 // before areas were required
  meeting: { day: Weekday; starts: Time; ends: Time } | null;
                                 // when it meets, the finish after the start on the same day; public.
                                 // Given when the group is asked for; then set by its leader only
  hostId: Id | null;             // the member whose home it meets in (a HOST, and a member of the group);
                                 // null for groups started without a volunteer home, or once the host stops
  capacity: number | null;       // the most people it holds (1 to 1000), PENDING applicants and the leader
                                 // included; null: no limit. Set by its leader only
  closedAt: Date | null;         // set when the group is closed; kept for history
}

interface Person {
  id: Id;
  name: string;
  email: string;                 // unique among open accounts across Skills (revoked accounts count as open)
  phone: string;                 // unique among open accounts across Skills
  closedAt: Date | null;         // set when the account is closed (leaving, declined, church closed); kept for history
  picture: string;
  status: Status;
  churchId: Id;                  // revoked people stay on this church's revoked list
  homeGroupId: Id | null;        // null if and only if status === REVOKED, the account is closed, or the person
                                 // is PENDING and waiting to be placed (placementArea !== null)
  placementArea: string | null;  // set only while PENDING and waiting to be placed: their own public area (≤120 chars),
                                 // seen by every leader of an open group in their church, the ADMIN and the OWNER
  lastHomeGroupId: Id | null;    // set on revocation: the group they were removed from, so its leader keeps them in scope
  statusSetById: Id | null;      // who set the current status; null for new applicants, the first OWNER, an OWNER appointed by the operators, and everyone created from the initial config
  requestedStatus: Status.SEARCHER | Status.PROVIDER | null; // chosen at sign-up; also set when a searcher applies to provide
  pin: Pin | null;               // roughly where a provider is based; seen only by them, the ADMIN and the OWNER, never by searchers; cleared on closing
  aboutMe: string | null;        // a provider's own words about themselves (≤500 chars), optional; seen by everyone who sees their profile; cleared on closing
  businessAddress: string | null; // a provider's business address (≤300 chars), optional; seen by everyone who sees their profile, searchers included; cleared on closing
  flaggedForRecheck: boolean;    // set when whoever set their current status is revoked
  christian: boolean;   // the provider conditions are confirmed (D-67): set at admission or later by a leader, and
                                 // always for PROVIDER and above, so someone who steps down to SEARCHER is a searcher marked Christian;
                                 // a SEARCHER with it vouches and leads. Cleared on revocation and on closing
  introduction: string | null;   // written when joining (≤2000 chars); seen only by those who may admit them
  hostStatus: HostStatus;        // NONE unless they offer a home: PENDING_HOST with an open home offer not in use,
                                 // HOST while a group meets in their home. Independent of status
}

interface LeaderOffer {          // a member volunteering to lead a home group
  id: Id;
  personId: Id;                  // a PROVIDER or a searcher marked Christian, leading no group; one open offer per person
  churchId: Id;
  availability: Slot[];          // when they are free each week (at least one slot)
  area: string;                  // their own public area (≤120 chars), never an address
  travelKm: number;              // how far they will travel (1 to 100)
  pin: Pin | null;               // where they live; seen only by the ADMIN and the OWNER, to measure distances
  closedAt: Date | null;         // withdrawn, or paired with a home
  groupId: Id | null;            // the group they were paired into
}

interface HomeOffer {            // someone volunteering their home for a home group
  id: Id;
  hostId: Id;                    // PENDING, SEARCHER or PROVIDER; pairable only once SEARCHER or above
  churchId: Id;
  location: string;              // address or Google Maps link; seen only by the ADMIN and the OWNER while open
  pin: Pin | null;               // the home on a map; seen by the same people as location; becomes the group's
  area: string;                  // public area (≤120 chars)
  days: Weekday[];               // the weekdays it is free (at least one)
  window: { starts: Time; ends: Time }; // when it is free on those days; the leader chooses the meeting inside it
  capacity: number;              // how many it holds (1 to 1000)
  groupId: Id | null;            // the open group meeting there; null while open for pairing
  withdrawnAt: Date | null;      // withdrawn by the host, or ended when they stop hosting
}

interface Vouch {
  id: Id;
  applicantId: Id;               // a PENDING applicant, or a SEARCHER applying to be a PROVIDER
  voucherId: Id;                 // must have a testimony (PROVIDER or above, or a searcher marked Christian), and not be REVOKED
  createdAt: Date;
  withdrawnAt: Date | null;      // can be withdrawn until the applicant is admitted
}

interface StatusChange {         // permanent history; the chain of trust is built from this
  id: Id;
  personId: Id;
  from: Status | null;           // null at account creation
  to: Status;
  changedById: Id | null;        // null only for an operator change in the database
  kind: "signup" | "admit" | "appoint" | "step-down" | "revoke" | "reinstate" | "reconfirm" | "christian" | "handover" | "operator";
  confirmedConditions: string[] | null; // on every "admit": the wording of each condition the verifier ticked (all those for the status admitted to,
                                 // and for a searcher marked Christian the provider conditions too); on a "christian": the provider conditions; null otherwise
                                 // "reconfirm" clears a re-check flag: from === to, and the verifier becomes the new link in the chain
                                 // "christian" makes a searcher a searcher marked Christian (D-67): from === to === SEARCHER
  at: Date;
}

interface AdminInvitation {      // the only invitation that creates a leader; the church is created on acceptance
  id: Id;
  email: string;
  churchName: string;            // the invitee names their own home group on accepting
  invitedById: Id;               // the OWNER
}

interface GroupRequest {         // RETIRED (D-57): kept for history; no new requests. A member asking to start a home group
  id: Id;
  requesterId: Id;               // SEARCHER or above, in the church, leading no group (a VERIFIER steps down first)
  churchId: Id;
  groupName: string;
  location: string;              // where it will meet (a Google Maps link); becomes the group's location
  area: string;                  // its public area (≤120 chars); becomes the group's
  meeting: { day: Weekday; starts: Time; ends: Time }; // when it will meet; becomes the group's
  capacity: number;              // how many it can hold (1 to 1000, 10 unless changed); becomes the group's capacity
  approvedById: Id | null;       // the church's ADMIN (the OWNER in their own church); on approval the group is created with the requester as leader
}

interface HandoverRequest {      // the OWNER proposes, the chosen ADMIN accepts; everything happens in one step on acceptance
  id: Id;
  ownerId: Id;                   // the outgoing OWNER
  newOwnerId: Id;                // an ADMIN of another church; stays ADMIN of their own church
  successorAdminId: Id | null;   // a member with a testimony of the outgoing OWNER's church, becomes its ADMIN; null if no other member is in the church
  successorLeaderId: Id | null;  // a member with a testimony of the outgoing OWNER's group, if they lead it; null if no other member is in the group
  // With no successor, the outgoing OWNER keeps that role: ADMIN of their church and/or leader of their group
  formerOwnerStatus: Status.PROVIDER | Status.SEARCHER;  // what the outgoing OWNER becomes if they keep neither role; chosen when proposing
  acceptedAt: Date | null;
}

interface StepDownRequest {      // a VERIFIER asking the ADMIN to appoint their successor; the only way they stop leading by choice
  id: Id;
  leaderId: Id;                  // the VERIFIER asking; at most one open request per leader
  groupId: Id;                   // the group they lead
  reason: string | null;
  createdAt: Date;
  decidedById: Id | null;        // the church's ADMIN (the OWNER in their own church) who appointed a successor or declined
  decidedAt: Date | null;
  outcome: "appointed" | "declined" | "withdrawn" | null;  // null while open
}

interface AdminHandoverRequest { // an ADMIN asking the OWNER to let them hand over; the only way an ADMIN stops being ADMIN by choice
  id: Id;
  adminId: Id;                   // the ADMIN asking (never the OWNER); at most one open request per ADMIN
  churchId: Id;                  // their church
  newAdminId: Id;                // a member with a testimony of that church, not the ADMIN; becomes ADMIN, keeps leading any group they lead
  successorLeaderId: Id | null;  // if the ADMIN leads a group with anyone else in it: a member of it; may equal newAdminId; null otherwise
  formerAdminStatus: Status.PROVIDER | Status.SEARCHER;  // what the ADMIN becomes; chosen when asking
  reason: string | null;
  createdAt: Date;
  decidedAt: Date | null;        // decided by the OWNER
  outcome: "accepted" | "declined" | "withdrawn" | null;  // null while open; accepting fails if anyone named is no longer eligible
}

interface MoveRequest {          // moving between groups by agreement, no ADMIN needed
  id: Id;
  personId: Id;                  // an admitted member who does not lead a group
  fromGroupId: Id;
  toGroupId: Id;                 // same church
  agreedByPerson: boolean;
  agreedByFromLeader: boolean;
  agreedByToLeader: boolean;     // the move happens when all three agree
}

interface SkillSuggestion {       // a skill a provider cannot find in the list, waiting for the OWNER (D-63)
  id: Id;
  personId: Id;                  // who suggested it: PROVIDER or above, or a SEARCHER who has applied to provide
  name: string;                  // as they typed it (≤100 chars); not the name of a skill already in the list
  createdAt: Date;               // the suggestion is deleted when the OWNER decides: approved, it becomes a skill
}                                // and the suggester's one skill (D-64); declined, it is gone. Both notify them

interface Feedback {              // about the site itself, read only by the OWNER (D-65)
  id: Id;
  personId: Id;                  // who sent it: SEARCHER or above; kept, with an empty name, when they leave
  kind: 'bug' | 'missing' | 'idea';
  text: string;                  // 3 to 2000 chars
  page: string | null;           // the page they came from
  status: 'new' | 'planned' | 'done' | 'wont';  // set by the OWNER; each change notifies the sender
  createdAt: Date;
}

interface VerificationCondition { // the same for every church; ticked by the verifier at every Admit
  appliesTo: "searcher" | "provider"; // searcher: for everyone admitted; provider: the extra ones for PROVIDER and above (D-66)
  position: number;              // 1, 2, ... within its list
  wording: string;               // default from initial.json; confirmed or edited once at setup, fixed after
}

interface InitialSetup {         // only when set up from initial.json (S100); a single record
  codeHash: string | null;       // the one-time setup code, hashed; null once setup is complete
  completedAt: Date | null;      // nobody can log in before this; ADMINs and leaders then set their password by link
}
```

### Invariants

1. Exactly one person has `status === OWNER`.
2. Every open person (`closedAt === null`) with `status !== REVOKED` has a `homeGroupId`, and that group's `churchId` equals the person's `churchId`, except a PENDING person waiting to be placed, who has a `placementArea` and no `homeGroupId`. Only a PENDING person has a `placementArea`.
3. Every open church (`closedAt === null`) has exactly one ADMIN: `Church.adminId` is the person in that church with `status === ADMIN`, or, in the OWNER's church, the OWNER (which then has no person with `status === ADMIN`). Every person with `status === ADMIN` is the ADMIN of their own church, and the OWNER is always the ADMIN of theirs.
4. Every open home group has exactly one leader: `HomeGroup.leaderId` is a person with `status >= VERIFIER` whose `homeGroupId` is that group. A person leads at most one group: their own.
5. Every person with `status === VERIFIER` is the leader of their own home group.
6. Any operation that ends someone's leadership of a group or church appoints the successor in the same transaction, or closes the group. A group's successor must already be a member of that group, and a church's successor a member of that church (`status >= SEARCHER`: applicants are not members; a group's successor may move in from another group of the church). If nobody else is in the group or church (applicants included), it is closed in the same transaction if the old leader is leaving it; if they are staying, they keep the role with the matching status.
7. Nobody is added to a full home group: every operation that puts a person into a group (joining, changing the choice, a move, closing into another group, a reinstatement) is refused when the open people in it (`closedAt === null`, applicants and the leader included) already number its `capacity` or more. Lowering a capacity never removes anyone.
8. A person's `hostStatus` is HOST if and only if they are the `hostId` of an open group, and then they are a member of that group (`homeGroupId === hostId's group`); otherwise it is PENDING_HOST if and only if they have an open `HomeOffer` (`groupId === null`, `withdrawnAt === null`), and NONE otherwise. A person with `status >= VERIFIER` has no open home offer.
9. An open group with a `hostId` meets on one of that host's in-use `HomeOffer.days`, inside its `window`.

### Scope and permission check

```ts
// Who a verifier has authority over.
function inScope(actor: Person, target: Person): boolean {
  switch (actor.status) {
    case Status.OWNER:    return true;
    case Status.ADMIN:    return target.churchId === actor.churchId;
    case Status.VERIFIER: return (target.homeGroupId ?? target.lastHomeGroupId) === actor.homeGroupId; // includes people revoked from their group
    default:              return false;
  }
}

// The statuses each verifier may set. Setting VERIFIER or ADMIN only happens through
// pairing a volunteer leader and home, a succession, or an AdminInvitation, which keep the invariants.
// Appointing a home group leader (setting VERIFIER) is for the church's ADMIN only: the OWNER
// appoints leaders only in their own church, where they are its ADMIN (appointsLeadersIn).
const settable: Record<number, Status[]> = {
  [Status.OWNER]:    [Status.REVOKED, Status.PENDING, Status.SEARCHER, Status.PROVIDER, Status.VERIFIER, Status.ADMIN],
  [Status.ADMIN]:    [Status.REVOKED, Status.PENDING, Status.SEARCHER, Status.PROVIDER, Status.VERIFIER],
  [Status.VERIFIER]: [Status.REVOKED, Status.SEARCHER, Status.PROVIDER],
};

function canSetStatus(actor: Person, target: Person, to: Status, last: StatusChange | null, lastBy: Person | null): boolean {
  if (target.closedAt !== null) return false;                     // closed accounts cannot be changed
  if (actor.id === target.id) return false;                       // never your own status (OWNER handover and closing a group are separate operations)
  if (target.status === Status.OWNER) return false;               // only operators can change the OWNER
  if (!inScope(actor, target)) return false;
  if (target.status >= actor.status) return false;                // only people below you
  if (!(settable[actor.status] ?? []).includes(to)) return false;
  // A revocation or leader appointment made by a higher verifier cannot be overridden.
  if (last && lastBy && (last.kind === "revoke" || last.kind === "appoint") && lastBy.status > actor.status) return false;
  return true;
}
```

### Admission requirements

```ts
// Live vouches = not withdrawn, and the voucher is not REVOKED.
// The admitting verifier's own sign-off counts as the home group leader's vouch. The request must also
// confirm every searcher condition, and for PROVIDER (or a searcher marked Christian) every provider condition too, or it is refused; the "admit"
// history row records the wording confirmed (confirmedConditions).
function canAdmit(actor: Person, applicant: Person, to: Status.SEARCHER | Status.PROVIDER, liveVouches: Vouch[]): boolean {
  if (to === Status.SEARCHER) return applicant.status === Status.PENDING;
  // PROVIDER, from PENDING or SEARCHER: at least one live vouch from someone with a testimony, in any church, other than the admitting verifier.
  return liveVouches.some(v => v.voucherId !== actor.id);
}
```

The one exception: a VERIFIER, ADMIN or OWNER who steps down (in any [succession](#succession)) becomes a PROVIDER, or a SEARCHER if they prefer, without vouches.

### Operations

Every operation marked † appoints a successor in the same transaction (see [Succession](#succession)).

| Operation | Who | Effect |
|---|---|---|
| Set up Skills | First OWNER | Creates OWNER, first church and first home group, with the OWNER as the group's leader and the church's ADMIN |
| Set up from initial config | Platform operators (`initial.json`, read at server start into an empty installation), then the OWNER on the setup page | Creates the tables, then the OWNER, their church (the OWNER is its ADMIN), and its home groups with their leader (→ VERIFIER unless ADMIN or OWNER) from the structure in the file, in one transaction; `"operator"` history rows; `statusSetById = null`. Nobody can log in until setup: the OWNER, with the one-time setup code from the server log, enters their own details and password, the details of every ADMIN and leader, and confirms the conditions' wording; ADMINs and leaders set their own password through a link. Later starts check only the structure against the file |
| Create church | OWNER | Sends an `AdminInvitation`; the church is created when it is accepted |
| Accept ADMIN invitation | Invitee | Creates the church, the ADMIN, and a named home group they lead |
| Volunteer to lead | PROVIDER or searcher marked Christian, leading no group | Opens a `LeaderOffer` (availability, area, travel distance, optional pin); one open per person; changed or withdrawn while open |
| Volunteer a home | An applicant when joining, or a SEARCHER or PROVIDER | Opens a `HomeOffer` (location, optional pin, area, days and window, capacity); `hostStatus` → PENDING_HOST; changed or withdrawn while not in use (→ NONE if it was their last) |
| Pair leader and home † | The church's ADMIN (the OWNER in their own church) | Both offers open and in the church, the host admitted, a day of the home on which the leader's availability overlaps the home's window: group created with the home's location, pin, area and capacity, `hostId`, and a meeting on that day for the overlap; the leader moves in → VERIFIER, set by the ADMIN, recorded as an "appoint"; the host moves in, `hostStatus` → HOST; the leader's offer closes; both notified |
| Stop hosting | The HOST | The group's `hostId` → null, the offer is withdrawn, `hostStatus` → NONE; the group keeps its details; the ADMIN is told. Also happens when a HOST moves, leaves or is revoked |
| Set group location | Group leader only | Sets or clears `location` and `pin` on an open group; readable only by its members (SEARCHER or above), its leader, the ADMIN and the OWNER |
| Look up a community | Anyone | Names the community a pin falls in, from outlines kept on the server; nothing is stored and nothing is sent elsewhere |
| Set group meeting | Group leader only | Sets the day of the week and the start and finish times of an open group; public. While a host's home is in use, the day is one of the home's days and the times are inside its window |
| Set group area | Group leader only | Sets `area` on an open group (it cannot be cleared); public, shown to everyone choosing a group |
| Set group capacity | Group leader only | Sets `capacity` (1 to 1000) on an open group; may be below the people already in it, who stay. Places left are shown to anyone choosing a group |
| Invite to group | Group leader | Shares a link; people who join through it become PENDING in the group |
| Join | Anyone | Choose church, group, then searcher or provider (`requestedStatus`), and introduce themselves (`introduction`); creates PENDING person; notifies the group's leader |
| Ask to be placed | Anyone, when joining | Choose church, give their own public area (`placementArea`), searcher or provider and an introduction; creates a PENDING person with no home group; notifies the leader of every open group in the church (not the ADMIN) |
| Take into group | Leader of an open group in the same church | Only while the person is PENDING and still waiting, and the leader's group is not full: `homeGroupId` = the leader's group, `placementArea = null`; the first leader to take them wins. They then join the usual admission |
| Change choice | PENDING applicant | Moves to another church or group, or changes `requestedStatus`; vouches kept; notifies new leader; ends any waiting to be placed (`placementArea = null`) |
| Vouch / withdraw | With a testimony (PROVIDER or above, or a searcher marked Christian), not REVOKED | Adds or withdraws a `Vouch` via the applicant's vouch link |
| Admit | Group leader, ADMIN, OWNER | PENDING (in a group, not waiting to be placed) → SEARCHER/PROVIDER, or SEARCHER → PROVIDER, if `canAdmit` and the verifier confirmed every condition for that status: the searcher conditions, and for PROVIDER the provider conditions too (`confirmedConditions`); a SEARCHER admitted with the provider conditions too is a searcher marked Christian (`christian`) |
| Mark as Christian | Group leader, ADMIN, OWNER | A plain SEARCHER in scope → searcher marked Christian: the verifier ticks every provider condition; sets `christian`, status unchanged; a `"christian"` history entry records the wording |
| Decline | Group leader, ADMIN, OWNER | Sets `closedAt` on the application; not revoked; can join again |
| Apply to provide | SEARCHER | Sets `requestedStatus` to PROVIDER; status unchanged; notifies the group's leader; vouch link as for an applicant |
| Choose own skills | PROVIDER or above; a SEARCHER whose `requestedStatus` is PROVIDER | Replaces the person's own skill, languages and timings. One skill, with its level (D-64); someone who chose several before keeps them until they change their skill. A SEARCHER who has applied to provide can choose them already, but is listed in search only once admitted as a PROVIDER |
| Suggest a skill | PROVIDER or above; a SEARCHER whose `requestedStatus` is PROVIDER | Opens a `SkillSuggestion` with a name not already a skill or waiting; seen only by them and the OWNER; notifies the OWNER |
| Send feedback about the site | SEARCHER or above | Opens a `Feedback`; seen only by them and the OWNER; notifies the OWNER and counts on their to-do while new |
| Read and mark feedback | OWNER | Marks it new, planned, done or won't do; planned, done and won't do notify the sender |
| Approve or decline a suggested skill | OWNER | Approve: creates the skill (under the name given, or a corrected one) and makes it the skill of the person who suggested it, in place of the one they had, at the level they had (else the first). Decline: nothing is created. Either way the suggestion is deleted and they are notified |
| Decline a provider request | Group leader, ADMIN, OWNER | Clears `requestedStatus` on a SEARCHER; status unchanged, no history row, nothing closed; the vouch link ends; notifies the person |
| Move member | Member + leader of the group they leave + leader of the group they join (`MoveRequest`), or the ADMIN / OWNER directly | Moves an admitted member to another group in the same church. Leaders step down as group leader first †; an ADMIN or the OWNER hands their group on and keeps their status. |
| Leave | PENDING, SEARCHER or PROVIDER | Sets `closedAt` (account kept for history); not revoked; nobody flagged; can join again as a new account. Leaders step down first (a VERIFIER through a step-down request, an ADMIN through a handover request) †; the OWNER hands over |
| Step down / replace VERIFIER † | The church's ADMIN (the OWNER in their own church) | Old VERIFIER → PROVIDER (or SEARCHER); successor, a member of the same group, or one who moves in from another group of the church (PROVIDER or a searcher marked Christian) → VERIFIER; if nobody else is in the group (applicants included) and the old leader is leaving it, the group closes (otherwise they close it themselves) |
| Step down / replace ADMIN † | OWNER | Old ADMIN → PROVIDER (or SEARCHER), or, if they lead a group, they keep leading it → VERIFIER (the OWNER names no group leader); successor, a member of the same church with a testimony → ADMIN; if nobody else is in the church (applicants included), it closes |
| Hand group on | ADMIN or OWNER leading their own group | Appoints another member of it with a testimony as leader; keeps own status |
| Ask to step down | VERIFIER | Opens a `StepDownRequest` (one at a time) and notifies the church's ADMIN; until it is decided they keep leading and cannot move or leave |
| Decide step-down † | ADMIN of the church (the OWNER in their own church) | Appoint a successor (a member of the group, or one who moves in from another group of the church) → VERIFIER unless higher; the old VERIFIER → PROVIDER (or SEARCHER), recorded as set by the ADMIN; or decline, and they keep leading. The VERIFIER is told |
| Withdraw step-down | The VERIFIER who asked | Closes their open request (`outcome = "withdrawn"`) |
| Ask to hand over ADMIN | ADMIN (not the OWNER) | Opens an `AdminHandoverRequest` (one at a time) naming the new ADMIN and, if they lead a group with others in it, its new leader; notifies the OWNER; until it is decided they stay ADMIN and cannot leave |
| Decide ADMIN handover † | OWNER | Accept: the named member → ADMIN, keeping any group they lead; the named leader → VERIFIER unless higher; an ADMIN alone in their group keeps leading it (→ VERIFIER); the old ADMIN → PROVIDER (or SEARCHER, as chosen), recorded as set by the OWNER; fails if anyone named is no longer eligible. Or decline: nothing changes. The ADMIN is told |
| Withdraw ADMIN handover | The ADMIN who asked | Closes their open request (`outcome = "withdrawn"`) |
| Revoke † | Verifier (OWNER: operators only); a VERIFIER only by the church's ADMIN (the OWNER in their own church) | → REVOKED; `homeGroupId = null`, `lastHomeGroupId` set; successor for any group or church they led (for a revoked ADMIN's group, named by the OWNER); anyone whose current status they set is flagged; their vouches stop counting for PENDING applicants |
| Reinstate | Verifier at the revoker's level or higher | REVOKED → a status and a home group |
| Clear flag | Verifier at the revoked leader's level or higher | Re-confirms (a `"reconfirm"` history entry) or changes status; becomes the new `statusSetById` |
| Hand over OWNER † | OWNER proposes a `HandoverRequest`, the chosen ADMIN accepts | Chosen ADMIN → OWNER, still ADMIN of their own church; old OWNER → PROVIDER (or SEARCHER); successor ADMIN for the old OWNER's church; successor leader for any group the old OWNER led. With no possible successor, the old OWNER keeps that role (→ ADMIN) |
| Operator change † | Platform operators | Same appointments as a handover, for an unavailable or untrustworthy OWNER; if breach, old OWNER → REVOKED |
| Close group | The group's leader, once nobody else is in it (applicants included) | One transaction: leader moves to another group in the church, group's `closedAt` is set; a VERIFIER → PROVIDER (or SEARCHER), recorded as set by the ADMIN; an ADMIN or OWNER keeps their status; a home offer it met in is open again (its host → PENDING_HOST) |
| Close church | OWNER, not for their own church | Sets `closedAt` on the church, its groups and all its members' accounts (all kept for history); nobody revoked or flagged; members can join again elsewhere; the revoked list is kept |
