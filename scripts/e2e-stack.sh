#!/bin/sh
# Full-stack end-to-end test of setting Skills up from an initial config (story S100):
# a fresh database, the setup code from the API log, the setup page, a leader's
# set-your-password link from the log, and an admission with every condition ticked.
#
# It starts its own stack (Compose project skills-e2e, ports 55432, 58000 and 55173) next to
# yours, runs the Playwright test in frontend/e2e-stack against it, and removes it afterwards.
#
#   E2E_OWNER_EMAIL   the OWNER's address (default owner@example.com). Your own works; Skills
#                     sends no email yet, so nothing is sent to it.
#   E2E_LEADER_EMAIL  the leader's address (default leader@example.com)
#   E2E_HOST_EMAIL    the address of the member the group meets with (default host@example.com)
#   E2E_KEEP=1        leave the stack running afterwards (open http://localhost:55173)
#
# Extra arguments go to Playwright, for example: sh scripts/e2e-stack.sh --headed
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"

export E2E_WORK_DIR="$root/.e2e-stack"
export E2E_OWNER_EMAIL="${E2E_OWNER_EMAIL:-owner@example.com}"
export E2E_LEADER_EMAIL="${E2E_LEADER_EMAIL:-leader@example.com}"
export E2E_HOST_EMAIL="${E2E_HOST_EMAIL:-host@example.com}"
export DB_PORT=55432 API_PORT=58000 WEB_PORT=55173
export FRONTEND_BASE_URL="http://localhost:$WEB_PORT"
export CORS_ORIGINS="$FRONTEND_BASE_URL"
export E2E_BASE_URL="$FRONTEND_BASE_URL"

compose() {
  docker compose -p skills-e2e -f docker-compose.yml -f frontend/e2e-stack/compose.e2e.yml "$@"
}

mkdir -p "$E2E_WORK_DIR"
# The structure only, as in backend/initial.example.json, with the addresses chosen above.
cat > "$E2E_WORK_DIR/initial.json" <<JSON
{
  "owner": { "email": "$E2E_OWNER_EMAIL" },
  "searcher-conditions": [
    "Attends their home group reasonably regularly",
    "Attends their church reasonably regularly",
    "Agrees with their church's constitution"
  ],
  "provider-conditions": [
    "Has a credible testimony"
  ],
  "currency": "AED",
  "organisation": {
    "name": "Fellowship E2E",
    "admin": { "name": "Olive Owner", "email": "$E2E_OWNER_EMAIL", "mobile": "+971500000101" },
    "homegroups": [
      {
        "name": "Deira",
        "location": "https://www.google.com/maps/place/Deira,+Dubai/@25.2711,55.3075,14z",
        "area": "Deira, near the Clock Tower",
        "pin": { "lat": 25.2711, "lng": 55.3075 },
        "meeting": { "day": "thursday", "starts": "19:30", "ends": "21:30" },
        "capacity": 15,
        "verifier": { "name": "Lena Leader", "email": "$E2E_LEADER_EMAIL", "mobile": "+971500000102" },
        "host": { "name": "Hana Host", "email": "$E2E_HOST_EMAIL", "mobile": "+971500000104", "testimony-confirmed": true }
      }
    ]
  }
}
JSON

finish() {
  status=$?
  cd "$root"
  if [ "${E2E_KEEP:-}" = "1" ]; then
    echo "The stack is still running: $FRONTEND_BASE_URL (remove it with: docker compose -p skills-e2e down -v)"
  else
    compose down -v --remove-orphans >/dev/null 2>&1 || true
    rm -rf "$E2E_WORK_DIR"
  fi
  exit $status
}
trap finish EXIT INT TERM

# Always from an empty database.
compose down -v --remove-orphans >/dev/null 2>&1 || true
compose up -d --build --renew-anon-volumes

echo "Waiting for the web app on $FRONTEND_BASE_URL ..."
i=0
until curl -fsS "$FRONTEND_BASE_URL/api/v1/app/config" >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -gt 90 ]; then
    compose logs --tail 50 api web
    echo "The stack did not start in time." >&2
    exit 1
  fi
  sleep 2
done

cd frontend
npx playwright test -c playwright.stack.config.ts "$@"
