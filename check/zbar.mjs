// Has ZBar, a reader made by other people, read pictures of codes: node check/zbar.mjs (needs zbarimg). GitHub runs it on every change.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { HOLDS, makeCode } from '../src/core.mjs'
import { toPng } from '../src/png.mjs'

const dir = mkdtempSync(path.join(tmpdir(), 'qr-')), texts = ['https://alithm.dev', HOLDS.wifi({ name: 'Guests; 2nd floor', password: 'pass:word,12' }), HOLDS.contact({ first: 'Sam', last: 'Smith', phone: '+1 555 0100', email: 'sam@example.com' })]
for (let n = 20; n < 1400; n += 60) texts.push('https://example.com/' + 'abc123-_'.repeat(200).slice(0, n))
for (const [i, t] of texts.entries()) for (const color of ['#000000', '#1a237e']) {
  const f = path.join(dir, `${i}.png`); writeFileSync(f, toPng(makeCode(t), { color }))
  const got = execFileSync('zbarimg', ['--quiet', '--raw', '--oneshot', f], { encoding: 'utf8' }).replace(/\n$/, '')
  if (got !== t) { console.error(`Read ${JSON.stringify(got.slice(0, 80))}, wanted ${JSON.stringify(t.slice(0, 80))}`); process.exit(1) }
}
console.log(`ZBar read all ${texts.length * 2} codes`)
