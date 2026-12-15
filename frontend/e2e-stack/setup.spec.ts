import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test, type Page } from '@playwright/test'

// Story S100 end to end, against the real API and database that scripts/e2e-stack.sh starts:
// the one-time setup code from the API log, the setup page, a leader's set-your-password link
// from the log, and the leader admitting an applicant with every condition ticked. Skills sends
// no email yet, so the code and the link are read from the log, as an operator would.

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL ?? 'owner@example.com'
const LEADER_EMAIL = process.env.E2E_LEADER_EMAIL ?? 'leader@example.com'
const HOST_EMAIL = process.env.E2E_HOST_EMAIL ?? 'host@example.com'
// Test passwords for this throw-away stack only.
const OWNER_PASSWORD = 'e2e-owner-Pass-2026' // secret-scan:allow (a throw-away test value)
const LEADER_PASSWORD = 'e2e-leader-Pass-2026' // secret-scan:allow (a throw-away test value)
const APPLICANT_PASSWORD = 'e2e-applicant-Pass-2026' // secret-scan:allow (a throw-away test value)

function apiLog(): string {
  return execFileSync(
    'docker',
    [
      'compose',
      '-p',
      'skills-e2e',
      '-f',
      path.join(ROOT, 'docker-compose.yml'),
      '-f',
      path.join(ROOT, 'frontend/e2e-stack/compose.e2e.yml'),
      'logs',
      '--no-log-prefix',
      'api',
    ],
    { cwd: ROOT, encoding: 'utf8' },
  )
}

/** The last match of `pattern` in the API log, waiting for it to appear. */
async function fromLog(pattern: RegExp): Promise<string> {
  let found: string | undefined
  await expect
    .poll(
      () => {
        const matches = [...apiLog().matchAll(new RegExp(pattern, 'g'))]
        found = matches.at(-1)?.[1]
        return found
      },
      { timeout: 30_000 },
    )
    .toBeTruthy()
  return found!
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto('/sign-in')
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(/\/member/)
}

test('set up from the initial config, set a leader password and admit with the conditions', async ({
  browser,
  request,
}) => {
  // 1. The OWNER completes setup with the code from the log.
  const code = await fromLog(/one-time setup code ([A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4})/)
  const owner = await browser.newPage()
  await owner.goto('/setup')
  await owner.getByLabel('Setup code').fill(code)
  await owner.getByRole('button', { name: 'Continue' }).click()

  const you = owner.getByRole('group', { name: 'You, the owner' })
  await expect(you.getByRole('textbox', { name: 'Email' })).toHaveValue(OWNER_EMAIL)
  await you.getByLabel('New password').fill(OWNER_PASSWORD)
  const leader = owner.getByRole('group', { name: 'Leader of Deira' })
  await expect(leader.getByRole('textbox', { name: 'Email' })).toHaveValue(LEADER_EMAIL)
  // The member whose home the group meets in (decision D-57) gets a link too.
  const host = owner.getByRole('group', { name: 'Deira meets in their home' })
  await expect(host.getByRole('textbox', { name: 'Email' })).toHaveValue(HOST_EMAIL)
  await expect(owner.getByRole('textbox', { name: 'Condition 4' })).toBeVisible()
  await owner.getByRole('button', { name: 'Complete setup' }).click()
  await expect(owner.getByRole('heading', { name: 'Skills is set up' })).toBeVisible()

  // The code works once only.
  const again = await request.post('/api/v1/setup/lookup', { data: { code } })
  expect(again.status()).toBe(400)

  // 2. The leader chooses their password through the link from the log, then logs in.
  const escaped = LEADER_EMAIL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const link = await fromLog(
    new RegExp(`Set-your-password link for ${escaped}, valid \\d+ days: (\\S+)`),
  )
  const lena = await browser.newPage()
  await lena.goto(new URL(link).pathname + new URL(link).search)
  await expect(lena.getByRole('heading', { name: 'Choose your password' })).toBeVisible()
  await lena.getByLabel('New password').fill(LEADER_PASSWORD)
  await lena.getByRole('button', { name: 'Save new password' }).click()
  await expect(lena.getByRole('status')).toContainText('Your password is set')
  await logIn(lena, LEADER_EMAIL, LEADER_PASSWORD)

  // 3. Someone joins the leader's group.
  const churches = await (await request.get('/api/v1/churches')).json()
  const church = churches.items.find((c: { name: string }) => c.name === 'Fellowship E2E')
  const groups = await (await request.get(`/api/v1/churches/${church.id}/home-groups`)).json()
  const deira = groups.items.find((g: { name: string }) => g.name === 'Deira')
  const signup = await request.post('/api/v1/auth/signup', {
    data: {
      full_name: 'Ana Applicant',
      email: 'applicant@example.com',
      mobile_number: '+971500000103',
      password: APPLICANT_PASSWORD,
      requested_status: 'searcher',
      home_group_id: deira.id,
    },
  })
  expect(signup.ok()).toBeTruthy()

  // 4. The leader admits them, but only once every condition is ticked.
  await lena.goto('/member/applicants')
  const ana = lena.getByRole('listitem').filter({
    has: lena.getByRole('heading', { name: 'Ana Applicant' }),
  })
  const admit = ana.getByRole('button', { name: /^Admit Ana Applicant as / }).first()
  await expect(admit).toBeDisabled()
  const boxes = ana.getByRole('checkbox')
  await expect(boxes).toHaveCount(4)
  for (const box of await boxes.all()) await box.check()
  await expect(admit).toBeEnabled()
  await admit.click()
  await expect(lena.getByText('Ana Applicant was admitted.')).toBeVisible()

  // 5. The OWNER can log in with the password they chose.
  const ownerAgain = await browser.newPage()
  await logIn(ownerAgain, OWNER_EMAIL, OWNER_PASSWORD)
})
