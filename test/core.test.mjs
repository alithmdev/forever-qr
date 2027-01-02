import assert from 'node:assert/strict'
import test from 'node:test'
import { darkEnough, HOLDS, makeCode, middleman, printWidth, toSvg } from '../src/core.mjs'
import { toPng } from '../src/png.mjs'
import { read } from './reader.mjs'

test('every size and strength reads back', () => {
  const seen = new Set()
  for (const least of ['L', 'M', 'Q', 'H']) for (let n = 1; n <= 2953; n += n < 200 ? 3 : 17) {
    const text = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + (i * i + n) % 90)).join('')
    let c; try { c = makeCode(text, { least }) } catch { continue }
    if (seen.has(c.version + c.level)) continue
    seen.add(c.version + c.level)
    assert.equal(read(c.grid), text, `size ${c.version} ${c.level}`)
  }
  assert.equal(seen.size, 160)
})
test('all eight patterns get used', () => {
  const used = new Set(); for (let i = 0; i < 200; i++) used.add(makeCode('https://example.com/' + i * 7919).mask)
  assert.equal(used.size, 8)
})
test('other languages read back', () => { for (const t of ['مرحبا بالعالم', '日本語', '🎉 ok', 'Größe']) assert.equal(read(makeCode(t).grid), t) })
test('special letters read back at every size', () => {
  const seen = new Set()
  for (let n = 1; n <= 1476; n += n < 200 ? 3 : 17) { const t = 'é'.repeat(n), c = makeCode(t, { least: 'L' }); seen.add(c.version); assert.equal(read(c.grid), t, `${n} letters`) }
  assert.equal(seen.size, 40)
  assert.equal(read(makeCode('é'.repeat(1476), { least: 'L' }).grid).length, 1476)
  assert.throws(() => makeCode('é'.repeat(1477), { least: 'L' }), /too much/)
})
test('plain codes stay as small as they were', () => {
  for (const [n, size] of [[14, 1], [15, 2], [26, 2], [27, 3]]) assert.equal(makeCode('x'.repeat(n)).version, size, `${n} letters`)
  assert.equal(makeCode(HOLDS.link({ link: 'münchen.de/ä' })).version, 3)
})
test('the longest one fits, one more does not', () => {
  assert.equal(makeCode('x'.repeat(2953), { least: 'L' }).version, 40)
  assert.throws(() => makeCode('x'.repeat(2954), { least: 'L' }), /too much/)
  assert.throws(() => makeCode(''), /nothing/)
})
test('links', () => {
  for (const [typed, want] of [['example.com', 'https://example.com'], [' https://example.com/ ', 'https://example.com'], ['http://example.com/a?b=1#c', 'http://example.com/a?b=1#c'], ['example.com:8080/x', 'https://example.com:8080/x'], ['münchen.de/ä', 'https://xn--mnchen-3ya.de/%C3%A4']]) assert.equal(HOLDS.link({ link: typed }), want)
  for (const bad of ['', 'two words.com', 'javascript:alert(1)', 'menu', 'https://']) assert.throws(() => HOLDS.link({ link: bad }), Error, bad)
})
test('Wi-Fi, with the signs that need care', () => {
  assert.equal(HOLDS.wifi({ name: 'Caf;e', password: 'a\\b:c,d"e' }), 'WIFI:T:WPA;S:Caf\\;e;P:a\\\\b\\:c\\,d\\"e;;')
  assert.equal(HOLDS.wifi({ name: 'Open', hidden: true }), 'WIFI:T:nopass;S:Open;H:true;;')
  assert.throws(() => HOLDS.wifi({ name: 'A', password: 'short' }), /8 characters/)
  assert.throws(() => HOLDS.wifi({ name: '' }), /name/)
})
test('a contact cannot smuggle in extra lines', () => {
  const card = HOLDS.contact({ first: 'Sam\nTEL:1', last: 'Smith; Jr', phone: '+1 555 0100' })
  assert.equal(card.split('\r\n').filter(l => /^TEL/.test(l)).length, 1)
  assert.match(card, /N:Smith\\; Jr;Sam\\nTEL:1;;;/)
  assert.throws(() => HOLDS.contact({ first: 'Sam' }), /Add a phone/)
})
test('knows addresses that only pass people on', () => {
  for (const m of ['https://qrco.de/abc', 'bit.ly/x', 'https://www.tinyurl.com/x']) assert.ok(middleman(m), m)
  for (const ok of ['https://example.com', 'habit.ly', 'https://notbit.ly/x', 'not a link', '']) assert.equal(middleman(ok), '', ok)
})
test('a color a camera cannot see is refused', () => {
  for (const ok of ['#000000', '#1a237e', '#7a0000']) assert.ok(darkEnough(ok), ok)
  for (const bad of ['#ffffff', '#ffcc00', '#888888', 'red', '#000"/><script>']) assert.ok(!darkEnough(bad), bad)
  assert.throws(() => toSvg(makeCode('a'), { color: '#ffee00' }), /too light/)
})
test('the print picture has the same squares, an empty edge, and safe words', () => {
  const c = makeCode('https://example.com'), svg = toSvg(c, { label: '<b>"Menu" & more' })
  let dark = 0; for (const m of svg.matchAll(/h(\d+)v1/g)) dark += Number(m[1])
  assert.equal(dark, c.grid.flat().filter(Boolean).length)
  assert.ok(svg.includes(`viewBox="0 0 ${c.size + 8} ${c.size + 13}"`))
  assert.ok(svg.includes('&lt;b&gt;&quot;Menu&quot; &amp; more') && !svg.includes('<b>'))
})
test('the PNG starts like a PNG and has the right width', () => { const c = makeCode('hello'), p = toPng(c, { dot: 10 }); assert.equal(p.toString('latin1', 1, 4), 'PNG'); assert.equal(p.readUInt32BE(16), (c.size + 8) * 10) })
test('a code with more in it is printed bigger', () => { assert.equal(printWidth(25), 2.5); assert.ok(printWidth(177) > 10) })
test('an email address is not a link', () => {
  assert.throws(() => HOLDS.link({ link: 'ana@example.com' }), /email address/)
  assert.equal(HOLDS.link({ link: 'example.com/@ana' }), 'https://example.com/@ana')
  assert.equal(HOLDS.link({ link: 'mastodon.example.com/@ana@example.org' }), 'https://mastodon.example.com/@ana@example.org')
})
test('the website of a contact opens with a tap', () => {
  assert.match(HOLDS.contact({ first: 'Ana', site: 'example.com' }), /URL:https:\/\/example\.com\r/)
  assert.match(HOLDS.contact({ first: 'Ana', site: 'http://example.com/a,b' }), /URL:http:\/\/example\.com\/a\\,b\r/)
  assert.throws(() => HOLDS.contact({ first: 'Ana', site: 'my site' }), /spaces/)
})
test('Wi-Fi names and passwords that no router can have', () => {
  assert.throws(() => HOLDS.wifi({ name: 'n'.repeat(33), password: '12345678' }), /32/)
  assert.throws(() => HOLDS.wifi({ name: 'Home', password: 'p'.repeat(65) }), /63/)
  assert.ok(HOLDS.wifi({ name: 'n'.repeat(32), password: 'p'.repeat(63) }))
  assert.ok(HOLDS.wifi({ name: 'Home', password: 'a1'.repeat(32) }))
})
test('more companies in the middle, and Google Maps is not one', () => {
  for (const link of ['https://rb.gy/abc', 'tiny.cc/abc', 'https://buff.ly/3x', 'https://dub.sh/x', 'https://l.ead.me/x', 'https://scnv.io/x']) assert.ok(middleman(link), link)
  for (const link of ['https://maps.app.goo.gl/AbC', 'https://photos.app.goo.gl/x', 'https://youtu.be/x', 'https://example.com']) assert.equal(middleman(link), '', link)
})
test('a label with an emoji at the cut stays whole', () => {
  const svg = toSvg(makeCode('x'), { label: 'a'.repeat(39) + '🍕🍕' })
  assert.ok(svg.isWellFormed()); assert.ok(svg.includes('🍕'))
})
test('a mistyped address is caught before it is printed', () => {
  for (const link of ['www.example,com', 'example.com,', '(example.com)', 'example.com;menu', 'example..com', 'www.mysite', 'https://www.mysite/menu', 'example.c']) assert.throws(() => HOLDS.link({ link }), /typing mistake|ending/, link)
  assert.throws(() => HOLDS.link({ link: 'www.mysite' }), /ending/)
})
test('a number never turns into another address', () => {
  for (const link of ['12.50', '1.5', 'https://3.14/x']) assert.throws(() => HOLDS.link({ link }), /number/, link)
  assert.equal(HOLDS.link({ link: '192.168.1.5/menu' }), 'https://192.168.1.5/menu')
})
test('unusual addresses that are right still pass', () => {
  for (const [typed, want] of [['münchen.de', 'https://xn--mnchen-3ya.de'], ['مثال.إختبار', 'https://xn--mgbh0fb.xn--kgbechtv'], ['my_shop.example.com', 'https://my_shop.example.com'], ['a--b-.example.co.uk/x', 'https://a--b-.example.co.uk/x'], ['www.example.museum', 'https://www.example.museum'],
    ['www.com', 'https://www.com'], ['www.de/x', 'https://www.de/x'], ['EXAMPLE.COM/Menu', 'https://example.com/Menu'], ['example.com/a,b;c', 'https://example.com/a,b;c'], ['example.com.', 'https://example.com'], ['https://example.com.:8080/x', 'https://example.com:8080/x']]) assert.equal(HOLDS.link({ link: typed }), want, typed)
})
test('the email and website of a contact have to be possible', () => {
  for (const email of ['ana@', 'ana', 'ana example.com', 'ana@example', 'ana@example,com', 'ana@example..com', 'ana@@example.com', 'mailto:ana@example.com', 'Ana <ana@example.com>']) assert.throws(() => HOLDS.contact({ first: 'Ana', email }), /email/, email)
  for (const email of ['ana@example.com', ' ana@example.com ', 'ana.o\'neil+shop@mail.example.co.uk', 'ana@münchen.de']) assert.ok(HOLDS.contact({ first: 'Ana', email }).includes(`\r\nEMAIL:${email.trim()}\r\n`), email)
  assert.throws(() => HOLDS.contact({ first: 'Ana', site: 'www.example,com' }), /typing mistake/)
})
test('an old kind of line break cannot start a new line in a contact', () => {
  assert.match(HOLDS.contact({ first: 'Sam\rTEL:1', phone: '+1 555 0100' }), /FN:Sam\\nTEL:1\r\n/)
})
