# Operations runbook (demo environment)

For the person running the demo at `https://skills-demo.privatedir.in`. The environment is one AWS Lightsail instance with Docker Compose. Setup history and design are in [09-infrastructure.md](specification/09-infrastructure.md); the file layout is in [infra/README.md](../infra/README.md). Production will differ ([ADR-0012](adr/0012-production-on-ecs-fargate-and-rds.md)).

Rules that always apply:

- Secrets live only in the GitHub Environment `demo` and in `/opt/skills/.env` on the server (mode 600). Never paste them into chat, issues, pull requests or logs.
- Change the server only through the pipelines or Terraform, not by editing files by hand. A hand edit is overwritten by the next deploy.

## 1. Quick reference

| Thing | Where |
|---|---|
| Site | `https://skills-demo.privatedir.in` |
| Server | `13.127.253.202` (Lightsail instance `skills`, `ap-south-1`) |
| App folder on the server | `/opt/skills` |
| Deploy | GitHub → Actions → `deploy-demo` |
| Infrastructure changes | `make tf-plan` / `make tf-apply`, or Actions → `terraform-apply` |
| Backups | `s3://skills-demo-backups-<account>/postgres/`, kept 30 days |
| Logs | `docker compose --env-file .env -f compose.demo.yml logs -f api` (on the server) |

On the server, this shorthand saves typing (put it in your shell for the session):

```bash
cd /opt/skills
dc() { docker compose --env-file .env -f compose.demo.yml "$@"; }
dc ps
```

## 2. Log in to the server

SSH is allowed only from your addresses (`TF_SSH_ALLOWED_CIDRS`) and from the Lightsail browser console.

```bash
ssh -i ~/.ssh/skills-deploy deploy@13.127.253.202
```

- **"Operation timed out"**: your public address changed. Find it with `curl -s https://checkip.amazonaws.com`, update `ssh_allowed_cidrs` in `infra/terraform/envs/demo/terraform.tfvars` and the repository variable `TF_SSH_ALLOWED_CIDRS` (a JSON list such as `["203.0.113.10/32"]`), then `make tf-apply`. Meanwhile use the browser SSH: Lightsail console → instance `skills` → Connect.
- The deploy workflow opens port 22 for its own runner and restores your rule when it finishes.

## 3. Deploy

**Normal:** merge to `main` (versions and releases: [releasing.md](releasing.md)). If backend or frontend files changed, `build-images` builds and scans the images, then `deploy-demo` deploys that commit. Approve the `demo` Environment prompt if it appears.

**Infrastructure-only changes** (anything under `infra/`) do not build images. Deploy them by hand: Actions → `deploy-demo` → Run workflow (leave the tag empty to use the latest main commit; if the tag is empty and no image exists for that commit, give the tag of an existing image).

What the deploy does: assumes the `skills-deploy` role, opens SSH for the runner, writes `.env`, copies compose, Caddyfile and scripts, then `deploy.sh` pulls images, checks disk space, backs up the database, runs migrations, starts the stack, reloads Caddy, and the workflow smoke-tests the public URL.

If it fails, the log of the failing step says why. The stack keeps running the previous version when the failure happens before `up -d`.

## 4. Roll back

1. Find the previous good tag: Actions → earlier successful `deploy-demo` run → "Deploying image tag …", or on the server `cat /opt/skills/.deployed_tag` after the failed deploy (it shows the last *successful* tag).
2. Actions → `deploy-demo` → Run workflow → enter that tag: a 40-character commit SHA, or a release such as `v0.2.0`.
3. Migrations are meant to stay backward compatible for one release, so the old code works with the new schema. If a migration was destructive, restore the pre-deploy backup instead (section 6).

## 5. Secrets

Rotate by changing the secret in GitHub (Settings → Environments → `demo`), then running `deploy-demo`, which rewrites `.env`.

| Secret | Notes |
|---|---|
| `POSTGRES_PASSWORD` | Changing it breaks the running database login: the existing database keeps the old password. Change it inside PostgreSQL first (`dc exec db psql -U skills -c "ALTER USER skills PASSWORD '...'"` typed interactively, never with the value in the command history), then update the secret and deploy. |
| `JWT_SECRET` | At least 32 characters. Changing it signs everyone out. |
| `DEMO_USER_PASSWORD` | At least 16 characters. Only used when generating demo accounts; existing accounts keep the password they were created with. |
| `DEPLOY_SSH_PRIVATE_KEY` | Create a new key pair, append the new public key to `/home/deploy/.ssh/authorized_keys`, update the secret, deploy, then remove the old public key. |
| `BACKUP_AWS_ACCESS_KEY_ID` / `BACKUP_AWS_SECRET_ACCESS_KEY` | In the AWS console create a second access key for IAM user `skills-demo-backup`, update both secrets, deploy, then delete the old key. |

To check a value is present without showing it: `awk -F= '/^NAME=/{print length($2)}' /opt/skills/.env` prints its length.

## 6. Backups and restore drill

Backups run every night at 02:30 UTC and before every deploy. Do the drill after the first deploy and then every few months; a backup you have not restored is not a backup.

```bash
cd /opt/skills
./list-backups.sh                                    # pick the newest key, e.g. skills-20261022T023001Z.dump
./restore.sh postgres/skills-20261022T023001Z.dump   # restores into a NEW database "skills_restore"
```

It prints how long the restore took and the row counts. Compare with the live database:

```bash
dc exec -T db psql -U skills -d skills -c "SELECT count(*) FROM people"
dc exec -T db psql -U skills -d skills_restore -c "SELECT count(*) FROM people"
```

The numbers match if no one registered since that backup. Clean up afterwards:

```bash
dc exec -T db psql -U skills -d postgres -c 'DROP DATABASE skills_restore'
```

Write the date and the restore time in the project notes. **Disaster recovery** (replace the live database): `CONFIRM_REPLACE=yes ./restore.sh <key> skills`, then `dc up -d`. The instance itself can also be restored from a Lightsail snapshot (daily at 22:00 UTC) in the Lightsail console.

## 7. Monitoring and alarms

Three layers:

1. **Uptime check** (`uptime` workflow): every 15 minutes it calls `/health`, checks the API answers 401 without a login, the web page loads, and the certificate has more than 14 days left. A failed run emails the people who watch the repository's Actions (GitHub → Watch → Custom → Actions, and check Settings → Notifications). Set the repository variable `DEMO_URL` only if the address changes.
2. **Lightsail alarms** for CPU, status checks, burst capacity and outbound traffic. Create them once from your computer with an AWS profile that may use Lightsail:

   ```bash
   ALARM_EMAIL=you@example.com ./infra/scripts/setup-alarms.sh
   ```

   Click the confirmation link in the email Lightsail sends. Re-running the script updates the alarms.
3. **Disk space**: Lightsail has no disk metric, so `deploy.sh` refuses to deploy when the disk is 90% full and prints the usage on every deploy. Check by hand with `df -h /opt/skills`. To free space: `docker image prune -af`.

Test the alarms once: the quickest safe test is to run `setup-alarms.sh` with a very low threshold temporarily, or to stop the stack briefly (`dc stop api`) and see the uptime check fail within 15 minutes; then `dc start api`.

### Wording of this installation

`TERMINOLOGY_PROFILE` (Environment variable, not a secret; default `default`) selects the words and
web addresses from `frontend/src/terminology/profiles.json`, for example `church`. Change it in
GitHub, re-run `deploy-demo`, and the site serves the new words. Existing bookmarks to the old
addresses (for example `/organisation`) stop working after a change.

The API reads the same `TERMINOLOGY_PROFILE` and serves the words at the public `GET /api/v1/app/config`
for the mobile apps. The backend keeps its own copy of the profile file (`backend/app/core/terminology_profiles.json`);
a backend test fails if it differs from the web file, so edit both together. `APP_MIN_VERSION` and
`APP_LATEST_VERSION` (`X.Y.Z`, not secrets, default `0.0.0` = nothing blocked) tell the apps which version they
must at least run and which is newest. The demo deploy does not set them yet, so the defaults apply until the
mobile release workflow does.

The small label at the top of the navigation menu (the role badge) has its own words, so it can differ
from the rest of the screen text: `badge_organisation`, `badge_workhost` and `badge_freelancer` in each
profile. In the `default` profile they are Organisation, Work host and Freelancer. Edit them in
`profiles.json` and redeploy; every profile must define all three.

### Test builds of the mobile app (Downloads)

Signed builds are made and published by the `mobile-release` workflow (how: [docs/android/release.md](android/release.md)). The by-hand steps below are the fallback.

Logged-in people (any role) can list and download Android test builds through the API; there is no public file address and the proxy does not serve the folder.

| Setting | Default | Meaning |
|---|---|---|
| `DOWNLOADS_DIR` | empty (off); the demo sets `/data/downloads` | Folder with `index.json` and `android/<version>/`. Read by the **api** only; the worker has no mount. |
| `DOWNLOAD_MAX_PER_HOUR` | `20` | Downloads per person per hour (`429 download_limit_reached`, `Retry-After`). Counted in the memory of one API process; see below. |

Both are listed in `.env.example` and `infra/docker/demo.env.example`. The deploy workflow writes the defaults above into the server's `.env` (`deploy-demo.yml`), so nothing has to be set in GitHub; change the numbers there if you need other values.

- **Where:** `/opt/skills/data/downloads` on the server, mounted **read-only** at `/data/downloads` in the API container. On a server that was set up before this existed, create it once: `sudo install -d -m 755 -o deploy -g deploy /opt/skills/data/downloads`, then deploy. (Without it Docker creates a root-owned folder and publishing fails.)
- **Publish a build** (as the deploy user, with a signed release APK; never a debug build):
  `python3 scripts/add-download.py --dir /opt/skills/data/downloads --apk app-release.apk --version 1.2.0 --build 17 --notes-file notes.md`
  It writes `android/<version>/skills-demo-<version>.apk` and `index.json` (version, build, date, size, SHA-256, notes), replaces the same version, and keeps the newest 10. It prints only the version, size and SHA-256. Files are made mode `0644` and folders `0755` whatever the umask, because the API runs as another user (uid 10001). A damaged `index.json` is refused **before** anything is copied; the script says so and you fix or remove the file.
- **Check after the first publish:** the API must be able to read it: `docker compose -f /opt/skills/compose.demo.yml exec api ls -l /data/downloads/android/<version>` shows the file, and `GET /api/v1/app/downloads` (logged in) lists the build.
- **Remove a build:** delete its entry from `index.json` and its `android/<version>` folder. A file that is not in `index.json` can never be fetched.
- **API:** `GET /api/v1/app/downloads` (list, newest first) and `GET /api/v1/app/downloads/android/{version}` (the APK, `Cache-Control: private, no-store`). A download is logged with the version only, never the person or the token, and only after the limit check passed. If `index.json` is unreadable the list is empty and an error without content is logged.
- **Several API instances:** the hourly counter lives in each process's memory, so each instance allows its own share. Before running more than one API task (ECS, ADR-0012), replace it with a shared counter (for example a database table, like the reveal limits).
- **Install on a phone:** the web **Downloads page is not built yet** (it is a separate change), and the API needs the bearer token, so a phone browser cannot fetch the APK on its own. Until the page exists, the operator gives testers the file directly (for example `adb install`, or a file transfer) and testers compare the SHA-256 from the list. After the page ships: log in, open Downloads, install, allow "install from this source" once.

### Privacy statement in the mobile app

The settings of the app show a Privacy row only when the build is made with `--dart-define=PRIVACY_URL=https://<address of the statement>`. It is optional and not a secret. The value must start with `https://`; a release build that sets anything else is refused by the "this build is not configured" screen, naming `PRIVACY_URL`. The release workflow (`.github/`, an owner change) has to pass it; until then release builds show no Privacy row. The statement is the web page `https://<demo-domain>/privacy` (S7.4); the owner reads it, changes the wording if needed (`privacy.*` in `frontend/src/i18n/index.ts`) and gives that address as `PRIVACY_URL`.

### Chat limits

The chat limits are settings with safe defaults (like the reveal limits); set them in the API's environment only to change them: `CHAT_MAX_NEW_CONVERSATIONS_PER_DAY` (10: conversations one person may start in 24 hours), `CHAT_MAX_MESSAGES_PER_MINUTE` (20 per person), `CHAT_MAX_SOCKETS_PER_PERSON` (5 open sockets in one API process), `CHAT_PUSH_DELAY_SECONDS` (3: how long a notification waits for the app to say it got the message). The tests use smaller values (3 and 5). Messages are never logged.

### Turning chat off in an emergency

There is no switch for chat in the application. If something serious is wrong on the server side (abuse that cannot be stopped by the limits, a bug that exposes messages), block the path `/api/v1/chat` at the reverse proxy so that it answers `503` (people then see an error where their messages are; log-in and everything else carry on). Fix the problem, then open the path again. Push stops by itself when `PUSH_ENABLED` is `false` for the API and the worker (restart both). To stop one abusive person, the OWNER revokes them or the other person blocks them. The staged rollout notes in `docs/android/release.md` say what to look at and when to stop a store rollout.

### Chat push

Push is off until the owner has a Firebase project (`PUSH_ENABLED=false`). To switch it on: create the Firebase project and a service account that may send messages, put the key file's JSON in the worker's environment as `FCM_SERVICE_ACCOUNT_JSON` (a secret: environment only, never in a file in the repository, ADR-0011) and set `PUSH_ENABLED=true` for **both** the API (so messages make outbox rows) and the worker (which sends). The worker stops at start with a clear message if the key is missing. Settings with defaults: `CHAT_PUSH_DELAY_SECONDS` (3), `CHAT_MAX_DEVICES_PER_PERSON` (10), `CHAT_PUSH_KEEP_DAYS` (7). Run exactly one worker. Check: the worker log says "Chat push is on"; a refused or failed push is logged by status only, never with a token or text. Rows that stay `pending` with `attempts` above 0 mean Firebase is refusing: check the key and the project.

### The chat socket

The API runs with `--ws-max-size 16384` (set in the image, the local compose file and the demo compose file): a WebSocket frame over 16 KiB is refused by the server itself. Caddy proxies WebSocket upgrades without further settings. A load balancer in front of several API processes needs an idle timeout above 60 seconds (the app sends a ping every 25 seconds; a socket with no frame for 70 seconds is closed). Chat sockets end when the person's access token runs out (at most 15 minutes) and the app reconnects.

### What the logs hold

The API's own log shows paths without query strings, and names no person except in the password reset line (which carries the address and the reset link until email delivery exists). The web container's access log shows the path only, with a `/join/`, `/vouch/` or `/invite/` page (any letter case) logged as `/link/redacted`; the proxy writes no access log. The only secret a log holds is therefore the reset link, in the API log: keep that log readable by the operators only.

## 8. Security headers and limits

- Caddy adds HSTS, `nosniff`, a strict Content-Security-Policy (everything from the site's own origin, except the small Google map of a home group, which is framed from maps.google.com), `X-Frame-Options: DENY`, a Permissions-Policy and removes the `Server` header. A page that suddenly breaks after a change may be blocked by the policy: open the browser developer console and look for "Content Security Policy" messages, then fix the page rather than loosening the policy.
- Login throttling: five failed passwords for the same email and account type from the same address lock that login for 15 minutes (HTTP 429). There is no general request rate limit at the proxy in the demo; production adds one at the edge (ADR-0012).
- Public list of churches and home groups (the sign-up screen reads it before anyone has an account): each IP address may ask `PUBLIC_LIST_MAX_PER_MINUTE` times per minute (default 60); beyond that HTTP 429 `rate_limited` with `Retry-After`. The count is kept in the memory of one API process. The setting is not in the compose files; set it in the environment only to change the default.
- Joining and links: each IP address may join `SIGNUP_MAX_PER_HOUR` times per hour (default 10) and look up links `LINK_LOOKUP_MAX_PER_HOUR` times per hour (default 30), with HTTP 429 `rate_limited` and `Retry-After`; a home group invitation link lives `INVITATION_LINK_DAYS` days (default 30); a vouch link does not expire (it ends when the person is admitted, declined or leaves); a person may vouch `VOUCH_MAX_PER_DAY` times in 24 hours (default 20, counted in the database, so it holds across API processes). The per-IP counts (sign-up, link lookup, vouch attempts) are kept in the memory of one API process; the daily vouch count is in the database. None of these settings is in the compose files.
- Notifications: kept 12 calendar months (decision D-28). Delete older ones with `python -m app.cli purge-notifications` (`--months N` to change it); run it by hand or from a scheduled job, for example monthly. Nothing deletes them automatically yet.
- Inviting an ADMIN: the OWNER creates the invitation on the web (roadmap 4.9) or through `POST /owner/churches` and shares the link; it lives `ADMIN_INVITATION_DAYS` days (default 14). Accepting is limited per IP address like a sign-up (`SIGNUP_MAX_PER_HOUR`) and looking a link up like the other links (`LINK_LOOKUP_MAX_PER_HOUR`); both counts are kept in the memory of one API process, like the other per-IP counts. An expired invitation stays in the list until the OWNER cancels it (which clears the invited address); nothing deletes them automatically yet (open detail O-07). `/invite/<token>` is one of the three link paths for the proxy log change (see "Links in addresses").
- Phone number views: each `GET /verifier/people/{id}` adds a row to `contact_views` (who, whom, when, never the number). The OWNER reads the log at `GET /owner/contact-views`. It is kept 12 calendar months (decision O-03, D-40): delete older rows with `python -m app.cli purge-contact-views` (`--months N` to change it; run it by hand or from a scheduled job, for example monthly). Nothing deletes them automatically.
- Links in addresses: the home group invitation, the vouch link and the invitation to be an ADMIN are shared as web addresses (`/join/<token>`, `/vouch/<token>`, `/invite/<token>`), so the web server's own access log records them. The API never has the token in an address (the lookups take it in the body). To keep the tokens out of the proxy logs as well, drop the path of these three routes from the Caddy and nginx log format; that is an infrastructure change for the owner, and this is the one place that lists the paths. The web server sends `Referrer-Policy: strict-origin-when-cross-origin`, so other sites only ever get the origin, never the path with a token.
- Downloads of mobile test builds: each person may download `DOWNLOAD_MAX_PER_HOUR` files per hour (default 20); beyond that HTTP 429 `download_limit_reached` with `Retry-After`. The count is kept in the memory of one API process, so with several instances each allows its own share.
- Mobile number reveals: each person (a SEARCHER or above) may reveal `REVEAL_MAX_PER_HOUR` numbers per hour and `REVEAL_MAX_PER_DAY` per day (default: 10 and 20 when not set); beyond that the API answers HTTP 429 `reveal_limit_reached` with `Retry-After`. Every reveal is a row in `phone_reveals` (no number is stored); the OWNER's report RP-08 "Mobile number reveals" shows the activity. To investigate misuse, run RP-08 for the period and look at "Reveals per searcher" (people are shown by a short code; the log of reveals ties the code to the person).
- Port 22 is open only to your addresses; ports 80 and 443 to the world.

## 9. Data tasks

Run these on the server in `/opt/skills` (see the [local guide](local-development.md) for what they create). The `tools` service gives the commands the demo password without exposing it to the running API:

```bash
dc run --rm -T tools python -m app.cli generate-demo-data --csv - > demo-logins.csv   # umask 077 first; refuses when demo people exist (the demo is made once, see below)
dc run --rm tools python -m app.cli seed-demo
```

Starting the demo over means wiping the demo database, because the history of people is append-only and cannot be removed row by row (D-45). `generate-demo-data` on a server that has demo people refuses, and `seed-demo` says that they exist and does nothing.

### Reset the demo (the owner's action on the live server)

This **deletes every person, group, rating and report run in the demo**, real sign-ups included. Do it only on the demo, only when the owner has agreed, and not on a server that holds anything that must be kept.

```bash
cd /opt/skills
dc() { docker compose --env-file .env -f compose.demo.yml "$@"; }

./backup.sh                                   # 1. a backup first (it is kept 30 days, section 6)
dc stop api worker                            # 2. nothing writes while the database is replaced
dc exec -T db psql -U skills -d postgres \
  -c 'DROP DATABASE skills WITH (FORCE)' \
  -c 'CREATE DATABASE skills OWNER skills'    # 3. an empty database
dc run --rm api alembic upgrade head          # 4. the schema (also the labels the app needs)
dc run --rm tools python -m app.cli create-owner --name "Your Name" --email you@example.com \
  --mobile "<+country-code-number>" --church "Your church" --group "Your home group"   # 5. asks for the password twice
umask 077 && dc run --rm -T tools python -m app.cli generate-demo-data --csv - > demo-logins.csv   # 6. optional: the 200 demo people
dc up -d                                      # 7. start everything again
curl -fsS https://<demo-domain>/health/ready   # 8. it answers ok (the domain is in the quick reference above)
```

Check: log in as the OWNER from step 5 and open the churches page. `demo-logins.csv` contains the demo password: keep it on the server, never share it, and delete it when done. To go back, restore the backup of step 1 (section 6, disaster recovery) and start the stack again.

### The migration that removes the older accounts (migration 0018, at the cut-over)

Migration `0018` drops the tables of freelancers, work hosts, organisations and administrators with their data, and ends the sessions and reset links of those accounts. It is destructive: the downgrade brings the older tables back **empty**, never their data. It belongs to the cut-over to the church model (roadmap S6) and is run only with the owner's approval:

1. Make a backup now and check it can be restored (section 6). The deploy takes one too, but this one is yours to keep until the new model has run for a while.
2. Get the owner's approval to remove the older accounts.
3. Deploy as usual (section 3); `deploy.sh` runs the migration. Afterwards create the OWNER (next section) if the database has none.
4. To go back, restore the backup of step 1 (section 6) with the previous release; do not rely on the downgrade for data.

### Cut-over checklist (merging `model/verification` into `main`)

Merging to `main` builds the images and deploys the demo on its own, and the deploy runs migration `0018` (above). What was rehearsed (2026-11-15): the whole migration chain from the schema the demo runs today, with rows in every older table, ends at revision `0018` with the older tables gone and the labels and report schedules kept.

Before: all required checks green on the pull request; a backup is taken by the deploy itself (`deploy.sh` runs `backup.sh` first), and you may take one by hand (section 6). The demo holds no real users (decision 2 of the roadmap).

After the deploy the people and everything about them are gone (the labels and the report schedules are kept): **there is no OWNER and nobody can log in** until an operator creates one on the server:

1. `dc run --rm tools python -m app.cli create-owner ...` (the command in "Set up Skills: the first OWNER" below).
2. Optional: `umask 077 && dc run --rm -T tools python -m app.cli generate-demo-data --csv - > demo-logins.csv`.
3. Smoke test: `curl -fsS https://<demo-domain>/health/ready`; log in as the OWNER on the web; open the churches page; log in on the phone app (version 1.0.0 or later) and open the member home.

Old app builds cannot log in any more (their requests name an account type the API no longer has) and show a message; install the new build. Builds are published to the server's downloads folder (section 7, test builds of the mobile app) and listed by `GET /app/downloads` for a signed-in person; the web Downloads page is S7.1, so until then give the person the file directly. `APP_MIN_VERSION` and `APP_LATEST_VERSION` are passed by the deploy workflow from the repository variables of the same names in the `demo` Environment (default `0.0.0`, which asks nobody to update; the format is `1.2.3`). Set `APP_MIN_VERSION` to the first build that works with the church model, and `APP_LATEST_VERSION` to the newest build (it must not be older than the minimum: the deploy refuses), then deploy again, and old builds are asked to update.

Rollback: restore the backup taken by the deploy (section 6, disaster recovery) and deploy the previous image tag (section 4). The migration's downgrade brings the older tables back empty and is not a rollback of data.

### Set up Skills from an initial config (story S100)

Instead of `create-owner`, the API can set up the OWNER, their church and its home groups with their leaders from a JSON file when it starts (`backend/initial.example.json` is an example, `backend/schema.json` the format). It is off unless `INITIAL_CONFIG_PATH` names a file the API container can read; `infra/docker/compose.demo.yml` does not set it yet, so on the server add the variable and mount the file read-only, readable by the container user (uid 10001) and nobody else, before starting the stack.

- Tables: when the API starts on a database that has **no tables at all** (a new installation), it creates them (every migration, up to the newest) before reading the file. A database that has tables is never migrated at start-up: `deploy.sh` does that, after its backup. `CREATE_TABLES_AT_STARTUP=false` turns this off.
- Empty database: the structure is created in one transaction (operator rows in the history), and the log gives a **one-time setup code** and the setup page (`FRONTEND_BASE_URL/setup`). Nobody can log in yet. Until setup is done, every restart logs a new code and the old one stops working.
- Setup: the OWNER opens the page with the code, enters their own details and password and those of each leader, and confirms the verification conditions. The log then has each leader's set-your-password link (valid `SETUP_LINK_DAYS`, default 7); send each to its owner privately. An expired link: the leader uses "Forgot password".
- Set-up database: only the structure is checked against the file. When it differs the API does not start, and the log names what differs (no emails). Update or remove the file after a legitimate change in the app.
- The file holds no passwords, but may hold personal details: never commit it (the repository is public).

### Set up Skills: the first OWNER (church trust model)

Once per installation, on a database that has the church trust schema (migration `0007` and later), the operators create the OWNER with the first church and home group. The command asks for the password (twice) or reads one line with `--password-stdin`; it is never a command-line argument and is never printed.

```bash
dc run --rm tools python -m app.cli create-owner --name "Full Name" --email you@example.com \
    --mobile +971500000000 --church "Church name" --group "Home group name"
```

It creates the OWNER, the church (the OWNER is its ADMIN) and the home group (the OWNER leads it) in one transaction, and records an operator change in the status history. It refuses when an OWNER already exists; replacing the OWNER is a handover, or an operator change (next section). In `demo` and `prod` the password must be strong and long enough.

Copy `demo-logins.csv` to your computer with `scp` and delete it from the server. It contains the shared demo password.

### Change the OWNER when they cannot hand over (church trust model)

Normally the OWNER hands the role over in the app (a proposal the chosen ADMIN accepts). When the OWNER is unavailable and cannot, or has breached trust, the operators change the OWNER on the server. Back up the database first (the usual dump, see above): the command changes several people in one transaction, and a refusal changes nothing.

```bash
dc run --rm tools python -m app.cli change-owner --new-owner minister@example.org \
    --church-admin new-admin@example.com --group-leader new-leader@example.com
```

- `--new-owner`: the email of an ADMIN of **another** church. They become the OWNER and stay the ADMIN of their own church.
- `--church-admin` and `--group-leader`: members of the old OWNER's church and of the group they led, who take those roles over. Each may be left out only when nobody else is in the church (or the group); the old OWNER then keeps that role.
- `--former-status provider|searcher` (default `provider`): what the old OWNER becomes when they keep neither role.
- `--revoke-old-owner`: for a breach of trust. The old OWNER is revoked (they cannot keep a role: both successors are needed, or the group closes if they were alone in it), and everyone whose status they set is flagged for re-checking; they keep their access, and the new OWNER (or an ADMIN at that level) re-confirms them in the app (`POST /verifier/people/{id}/reconfirm`).

The command prints the new and the old OWNER's ids and what the old OWNER is now, and how many people are flagged; it prints no password or address. The change is recorded in the status history as an operator change (no person behind it), a handover the old OWNER proposed and the new OWNER has not accepted is cancelled, and the sessions of everyone stay valid (they carry only the person; the new statuses show at once). Not for planned changes: those are a handover in the app.

### Look at or edit the database with pgAdmin

pgAdmin runs as a container on the demo server, **only when you start it**, and listens on the server's own address (`127.0.0.1:5050`). You reach it through an SSH tunnel, so nothing new is open to the internet and the existing SSH rule (`TF_SSH_ALLOWED_CIDRS`) protects it.

One-time setup (GitHub → Settings → Environments → `demo`):
- Secret `PGADMIN_PASSWORD`: a long random password (16+ characters, no spaces). It is only the pgAdmin login.
- Optional variable `PGADMIN_EMAIL`: your login name, a real-looking address such as `you@yourdomain.com` (default `pgadmin4@pgadmin.org`).
- Re-run `deploy-demo` so the settings and `pgadmin-servers.json` reach the server.

Each time:
1. Start it on the server (as `deploy`):
   `cd /opt/skills && docker compose --env-file .env -f compose.demo.yml --profile pgadmin up -d pgadmin`
2. On your Mac, open the tunnel and leave it running:
   `ssh -i ~/.ssh/skills-deploy -N -L 5050:127.0.0.1:5050 deploy@13.127.253.202`
3. Open `http://localhost:5050` and log in with `PGADMIN_EMAIL` / `PGADMIN_PASSWORD`.
4. The server `skills (demo)` is already listed. Open it and enter the database password once. Copy it without showing it:
   `ssh -i ~/.ssh/skills-deploy deploy@13.127.253.202 "sed -n 's/^POSTGRES_PASSWORD=//p' /opt/skills/.env" | pbcopy`
5. When you are done, close the tunnel (Ctrl-C) and stop pgAdmin:
   `docker compose --env-file .env -f compose.demo.yml --profile pgadmin stop pgadmin`

Safety:
- For looking around, use a read-only login. On the server: `docker compose --env-file .env -f compose.demo.yml exec db psql -U skills -d skills -c "CREATE ROLE viewer LOGIN"`, then `... -c "\password viewer"` (type the password there), then `... -c "GRANT pg_read_all_data TO viewer"`. Add it as a second connection in pgAdmin.
- Before changing data, run `cd /opt/skills && ./backup.sh`. In pgAdmin turn auto-commit off (Query Tool toolbar), run your `UPDATE`, check the rows, then commit or roll back.
- Do not edit `password_hash` or tokens by hand. Reset passwords through the app and create admins with the CLI. Changes in pgAdmin bypass the app's checks.
- Never open port 5050 or 5432 in the Lightsail firewall.

## 10. Common problems

| Symptom | Likely cause and fix |
|---|---|
| Deploy stops at "Missing Environment setting" | A secret or variable is missing in the Environment `demo`; the log names it. |
| "Not authorized to perform sts:AssumeRoleWithWebIdentity" | The role trust does not match the token (repository IDs). Compare with `bootstrap/main.tf`; see ADR notes on the immutable subject. |
| Pre-deploy backup fails on reports | The reports folder must be group-readable by `deploy` (see `infra/README.md`). |
| Smoke test: TLS error on the first tries | Caddy is still obtaining the certificate; the test retries for about a minute. If it never succeeds, check DNS (`dig +short skills-demo.privatedir.in` must return `13.127.253.202`) and that port 80 is open. |
| Site shows a bad gateway | The `api` or `web` container is restarting: `dc ps`, `dc logs --tail=100 api`. |
| "DEMO_USER_PASSWORD must be strong and long enough" | The secret has fewer than 16 characters; update it and deploy. |
| Terraform plan wants to replace the instance | Stop. Do not apply. Compare the plan with the imported instance settings in `modules/lightsail_host`. |
| A work host reports "revealed many numbers recently" | The per-hour or daily reveal limit was reached. It clears by itself; to change the limits, set `REVEAL_MAX_PER_HOUR` / `REVEAL_MAX_PER_DAY` and deploy. |
| Disk nearly full | `docker image prune -af`; old backups are deleted from S3 automatically after 30 days. |

## Gemini pull request reviewer

Advisory review comment on a pull request, **started by hand** (it does not run automatically, so it costs nothing until you ask for it). It can review any PR number. It is not a required check. See [ADR-0013](adr/0013-gemini-agent-as-pull-request-reviewer.md).

- Secret: repository secret `GEMINI_API_KEY` (Settings > Secrets and variables > Actions). Never commit it or print it.
- Use a paid-tier or Vertex key so submitted code is not retained or used for model training (ADR-0013), and set a budget alert on the Google Cloud project.
- The model is set in the workflow (`GEMINI_MODEL`, default `gemini-3.8-flash`; if a model is retired, the log shows a 404 and the name to switch to).
- Run: Actions > "Gemini PR Review (manual)" > Run workflow, with the PR number (optional: `components`, `focus`). Run it again after pushing changes; the comment and the review threads are updated, not duplicated.
- Files: workflow `.github/workflows/gemini-pr-review.yml`, script `.github/scripts/review_agent.py` with tests `test_review_agent.py`, review briefs (see "How a review is built" below).
- The workflow checks out the base commit, so changes to the script or brief take effect after they are merged.
- Review skipped with a notice: the PR looks like it contains a secret (test files are not scanned by the reviewer; `ci-secrets` still covers them). Empty or failed model answers post nothing and fail the job.

### How a review is built (components)

One workflow per reviewer and one script serve every component. The script groups the changed files by component using `.github/review/components.json` (backend, frontend, mobile, infra, ci, docs; longest path prefix wins, anything else is "other") and builds each request from:

- the common brief `.github/review_context.md` (max 6000 characters), plus
- one short brief per component that changed, in `.github/review/<name>.md` (max 3000 characters each; `contract.md` for the API-contract pass). The script fails with a clear message if a brief is too long.

Size handling: generated and bulky files are dropped (lock files, `*.g.dart`, `build/`, images, Gradle wrapper, ...) and listed as "excluded asset". Within the budget (40 000 characters per request) files are taken in the order source, configuration, tests, documentation. When the whole change does not fit, each component is reviewed in its own request (at most four, smallest merged) and the answers are merged into the one summary comment. If the backend and a client (web or mobile) changed together, one extra request compares the API files with the client files (the contract pass). Each request also gets the first lines of the changed source files, so a name imported at the top of a file is not reported as undefined.

Added a component? Add an entry to `components.json`, a brief in `.github/review/`, and (if it has generated files or its own test layout) the patterns in `scripts/review_components.py` with a test. Like the script, the map and briefs are read from the default branch.

Files that must not be in git (key stores, `key.properties`, `google-services.json`, `.env` files, private keys) make the reviewer stop with a notice that names them; the diff is not sent to a model.

Manual runs accept two optional inputs: `components` (for example `mobile,docs`) to review only those components, and `focus` (up to 300 characters) to say what to look at most closely.

### Reading and answering the review

Each reviewer (Gemini, Claude) leaves two kinds of output:

- **One summary comment**, updated on every run: "What this PR does" (a short overview so reviewers do not depend on the PR description), the risk level, general findings and files not reviewed.
- **Inline review comments** on the changed lines. These are normal review threads: reply with how you handled the point or why it is a false positive, then click "Resolve conversation". On the next run the reviewer sees earlier points and the replies, and does not raise them again.

If GitHub refuses the inline comments (for example a line is outside the diff), those points appear in the summary instead. If the model's answer cannot be read (cut off or not in the expected format), a short notice is posted instead, and the raw answer is never shown.

### Reviewer settings

- `REVIEW_BOT_LOGIN` (optional environment variable of the review step): the account that posts the review comments, default `github-actions[bot]`. Set it when a personal access token or a GitHub App is used instead of the workflow token; otherwise the reviewer cannot find its own earlier comments and repeats itself.
- If the model's answer cannot be read (cut off or wrong format), the reviewer posts a short notice and never the raw answer.

### Claude review (manual)

A second advisory review from the Claude API. Like the Gemini one it is run only by hand. It posts its own comment ("Claude Advisory Code Review") next to the Gemini one and uses the same script and review brief.

- Secret: repository secret `ANTHROPIC_API_KEY`. Optional variable `CLAUDE_MODEL` (default `claude-sonnet-5-5`).
- Run: Actions > "Claude PR Review (manual)" > Run workflow, with the PR number.
- It reads the script and brief from the default branch, so reviewer changes take effect after merge. It can review any PR number, including from forks, because it only sends the diff to the API and never runs PR code.
- API usage is billed to the Anthropic account that owns the key; set a spend limit there.

## Pull requests from forks

No workflow runs for a pull request from a fork. Every job in a workflow that starts on `pull_request` has this condition, so forked code never runs on our runners and never sees secrets:

```yaml
if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository
```

- `scripts/check-fork-guard.py` (run by `ci-docs`) fails a pull request when any job of a `pull_request` workflow has an `if:` that could be true for a fork PR (a missing `if:`, `always() || <guard>`, a negated guard and similar), when a job key is not a plain name, or when a workflow uses `pull_request_target`. Every new job needs the condition. Never use `pull_request_target` to check out or run PR code.
- The job shows as "skipped", and GitHub counts a skipped required check as passing, so required checks alone do not stop a fork PR from being merged: keep "Require a pull request before merging" with at least one approving review in the repository ruleset, and do not approve a fork PR until a maintainer has read it and, if needed, re-pushed it to a branch here.
- A fork PR is therefore **not** tested automatically: review the code by reading it. To test it, a maintainer pushes the change to a branch in this repository and opens a PR from there.
- Also set, once, in Settings > Actions > General: "Fork pull request workflows from outside collaborators" to "Require approval for all outside collaborators". Then nothing starts for a fork PR until a maintainer approves it, even if a workflow forgets the condition.
- On a public repository GitHub already withholds secrets from fork pull requests and gives them a read-only token; there is no setting for that. (The options "Run workflows from fork pull requests" and "Send secrets to workflows from fork pull requests" exist only for private repositories and organisations.)
- Workflows that do not start on `pull_request` (push to main, schedule, manual, release) are not affected.
