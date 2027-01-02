// Has ZBar, a reader made by other people, read pictures of codes: node check/zbar.mjs (needs zbarimg). GitHub runs it on every change.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { HOLDS, makeCode } from '../src/core.mjs'
import { toPng } from '../src/png.mjs'

const dir = mkdtempSync(path.join(tmpdir(), 'qr-')), texts = ['https://alithm.dev', HOLDS.wifi({ name: 'Guests; 2nd floor', password: 'pass:word,12' }), HOLDS.contact({ first: 'Sam', last: 'Smith', phone: '+1 555 0100', email: 'sam@example.com' }),
  HOLDS.wifi({ name: 'Open', hidden: true }), HOLDS.wifi({ name: '"Home" \\ 5G', password: 'a"b;c:d,e\\f' }), HOLDS.contact({ company: 'A, B; Sons', site: 'example.com/a,b', phone: '1-800-555-0100' }),
  HOLDS.link({ link: 'münchen.de/straße?q=1&r=2#top' }), HOLDS.text({ text: 'Table 5\nAsk for the menu, please.' }), HOLDS.text({ text: '7' })]
// Other languages, as a text, a Wi-Fi name and a contact. Without the UTF-8 mark ZBar reads "Café" as "Caf矇".
for (const t of ['Café', 'Señor Muñoz', 'Größe', 'ação', 'Dvořák', 'Şişli', 'Tiếng Việt', '€5', 'مرحبا بالعالم', 'منوی رستوران', 'תפריט המסעדה', '日本', 'メニュー', 'カフェ・東京', '你好', '菜单', '謝謝惠顧', '메뉴', 'Меню ресторана', 'Ελλάδα', 'नमस्ते', 'สวัสดี', '🎉', '🍕 ok', '👨‍👩‍👧 family'])
  texts.push(t, HOLDS.wifi({ name: [...t].slice(0, 8).join(''), password: 'password1' }), HOLDS.contact({ first: t, phone: '+1 555 0100' }))
for (let n = 20; n < 1400; n += 60) texts.push('https://example.com/' + 'abc123-_'.repeat(200).slice(0, n))
for (const [i, t] of texts.entries()) for (const [color, least] of [['#000000', 'L'], ['#1a237e', t.length < 1200 ? 'H' : 'M']]) {
  const f = path.join(dir, `${i}.png`); writeFileSync(f, toPng(makeCode(t, { least }), { color }))
  const got = execFileSync('zbarimg', ['--quiet', '--raw', '--oneshot', f], { encoding: 'utf8' }).replace(/\n$/, '')
  if (got !== t) { console.error(`Read ${JSON.stringify(got.slice(0, 80))}, wanted ${JSON.stringify(t.slice(0, 80))}`); process.exit(1) }
}
console.log(`ZBar read all ${texts.length * 2} codes`)
