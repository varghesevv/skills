// Writes or checks src/api/schema.gen.ts, the TypeScript types of the API, from the committed
// contract docs/openapi.json (ADR-0005).
//
//     npm run api:types            # after docs/openapi.json changed (make openapi)
//     npm run api:types -- --check # CI: fails when the committed file is out of date
//
// It mirrors `python -m app.openapi_export --check` for docs/openapi.json itself: the output is
// deterministic (formatted with the project's Prettier settings), so comparing the text is enough.
// Types only: nothing here reaches the browser bundle except through `import type`.

import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import openapiTS, { astToString } from 'openapi-typescript'
import * as prettier from 'prettier'

const contract = new URL('../../docs/openapi.json', import.meta.url)
const target = fileURLToPath(new URL('../src/api/schema.gen.ts', import.meta.url))

const HEADER = `// GENERATED FILE: do not edit by hand.
// Made by openapi-typescript from docs/openapi.json. After an API change, run \`make openapi\`
// and then \`make api-types\` (or \`npm run api:types\` in frontend/), and commit both files.
// CI fails when this file does not match docs/openapi.json. Name the types in api/types.ts.

`

// Field types that look like secrets to scripts/check-secrets.sh but are part of the contract.
// Each is marked on its own line, so the rest of the generated file is still scanned.
const NOT_SECRETS = [/^(\s*token_type: 'bearer')$/gm] // secret-scan:allow (the pattern itself)

async function render() {
  const ast = await openapiTS(JSON.parse(await readFile(contract, 'utf-8')))
  const config = await prettier.resolveConfig(target)
  const text = await prettier.format(HEADER + astToString(ast), { ...config, filepath: target })
  return NOT_SECRETS.reduce(
    (marked, pattern) => marked.replace(pattern, '$1 // secret-scan:allow (a field type)'),
    text,
  )
}

const check = process.argv.includes('--check')
const expected = await render()

if (!check) {
  await writeFile(target, expected, 'utf-8')
  console.log('Wrote src/api/schema.gen.ts')
} else {
  const current = await readFile(target, 'utf-8').catch(() => null)
  if (current === expected) {
    console.log('src/api/schema.gen.ts is up to date.')
  } else {
    console.error(
      'src/api/schema.gen.ts is missing or out of date with docs/openapi.json.\n' +
        'Run: make api-types   (or: cd frontend && npm run api:types)\n' +
        'and commit the result.',
    )
    process.exitCode = 1
  }
}
