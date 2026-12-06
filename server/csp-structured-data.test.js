import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { baseStructuredData, productStructuredData } from '../src/config/structuredData.js'

test('CSP allows only the exact structured-data payloads', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
  const csp = config.headers
    .flatMap((entry) => entry.headers)
    .find((header) => header.key === 'Content-Security-Policy')?.value

  for (const schema of [baseStructuredData, productStructuredData]) {
    const hash = createHash('sha256').update(JSON.stringify(schema)).digest('base64')
    assert.match(csp, new RegExp(`'sha256-${hash.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`))
  }
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/)
})
