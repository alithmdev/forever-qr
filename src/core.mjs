// Makes QR codes that hold the link itself, so there is no company in the middle that can switch them off.
// Pure functions: no network, no dependencies. Follows ISO/IEC 18004, sizes 1 to 40.

// Error correction, for sizes 1 to 40: codewords per block, and number of blocks.
const PER_BLOCK = {
  L: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
}
const BLOCKS = {
  L: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
}
const LEVEL_BITS = { L: 1, M: 0, Q: 3, H: 2 }

// Everything in the square that is not a finder, a timing line, an alignment mark or a format field.
const roomInBits = v => {
  let n = (16 * v + 128) * v + 64
  if (v >= 2) { const marks = Math.floor(v / 7) + 2; n -= (25 * marks - 10) * marks - 55; if (v >= 7) n -= 36 }
  return n
}
const dataBytes = (v, level) => Math.floor(roomInBits(v) / 8) - PER_BLOCK[level][v - 1] * BLOCKS[level][v - 1]

// Arithmetic in GF(256), which Reed-Solomon needs.
const EXP = new Uint8Array(510), LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x >> 7) * 0x11d }
const times = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0

function checkBytes(data, count) {
  let poly = [1]
  for (let i = 0; i < count; i++) {
    const next = new Array(poly.length + 1).fill(0)
    poly.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= times(c, EXP[i]) })
    poly = next
  }
  const rest = new Uint8Array(count)
  for (const b of data) {
    const f = b ^ rest[0]
    rest.copyWithin(0, 1); rest[count - 1] = 0
    for (let j = 0; j < count; j++) rest[j] ^= times(poly[j + 1], f)
  }
  return rest
}

const markPlaces = v => {
  if (v === 1) return []
  const count = Math.floor(v / 7) + 2, last = v * 4 + 10
  const step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (count * 2 - 2)) * 2
  const places = [6]
  for (let i = count - 2; i >= 0; i--) places.push(last - i * step)
  return places
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => r * c % 2 + r * c % 3 === 0,
  (r, c) => (r * c % 2 + r * c % 3) % 2 === 0, (r, c) => ((r + c) % 2 + r * c % 3) % 2 === 0,
]

/** How hard a pattern is to read for a camera. Lower is better. */
function trouble(grid) {
  const n = grid.length
  let score = 0, dark = 0
  const line = at => {
    let run = 0, before = -1, bits = 0
    for (let i = 0; i < n; i++) {
      const b = at(i)
      if (b === before) { if (++run === 5) score += 3; else if (run > 5) score++ } else { before = b; run = 1 }
      bits = (bits << 1 | b) & 0x7ff
      if (i >= 10 && (bits === 0x5d0 || bits === 0x05d)) score += 40
    }
  }
  for (let r = 0; r < n; r++) {
    line(i => grid[r][i]); line(i => grid[i][r])
    for (let c = 0; c < n; c++) {
      dark += grid[r][c]
      if (r && c && grid[r][c] === grid[r - 1][c] && grid[r][c] === grid[r][c - 1] && grid[r][c] === grid[r - 1][c - 1]) score += 3
    }
  }
  return score + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10
}

/**
 * Turns text into a QR code.
 * @param {string} text
 * @param {{least?: 'L'|'M'|'Q'|'H'}} [options] how much damage it has to survive. It takes more when that costs no size.
 * @returns {{grid: number[][], size: number, version: number, level: string, mask: number}} grid[row][column], 1 is dark
 */
export function makeCode(text, { least = 'M' } = {}) {
  const bytes = new TextEncoder().encode(String(text ?? ''))
  if (!bytes.length) throw new Error('There is nothing to put in the code yet')
  // Letters outside plain English get the mark that says "this is UTF-8". Without it some readers guess, and show other letters.
  const mark = bytes.some(b => b > 127) ? 12 : 0
  const bitsFor = v => mark + 4 + (v < 10 ? 8 : 16) + bytes.length * 8
  let v = 1, level = least
  while (v <= 40 && bitsFor(v) > dataBytes(v, level) * 8) v++
  if (v > 40) throw new Error('That is too much for one QR code. Put it on a web page and use the link')
  for (const more of ['M', 'Q', 'H']) if ('LMQH'.indexOf(more) > 'LMQH'.indexOf(level) && bitsFor(v) <= dataBytes(v, more) * 8) level = more

  // 1. The data: the UTF-8 mark if needed, "bytes" sign, length, the bytes, then filler.
  const room = dataBytes(v, level), data = new Uint8Array(room)
  let at = 0
  const put = (value, count) => { for (let i = count - 1; i >= 0; i--, at++) if (value >> i & 1) data[at >> 3] |= 128 >> (at & 7) }
  if (mark) put(0x71a, mark)
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16)
  for (const b of bytes) put(b, 8)
  at = Math.min(at + 4, room * 8)
  for (let i = Math.ceil(at / 8), odd = false; i < room; i++, odd = !odd) data[i] = odd ? 0x11 : 0xec

  // 2. Split into blocks, add the repair bytes, and weave them together.
  const blocks = BLOCKS[level][v - 1], repair = PER_BLOCK[level][v - 1], short = Math.floor(room / blocks), longer = room % blocks
  const parts = []
  for (let i = 0, from = 0; i < blocks; i++) { const len = short + (i >= blocks - longer ? 1 : 0), d = data.subarray(from, from += len); parts.push({ d, e: checkBytes(d, repair) }) }
  const all = []
  for (let i = 0; i <= short; i++) for (const p of parts) if (i < p.d.length) all.push(p.d[i])
  for (let i = 0; i < repair; i++) for (const p of parts) all.push(p.e[i])

  // 3. The fixed parts of the square.
  const n = v * 4 + 17, grid = Array.from({ length: n }, () => new Array(n).fill(0)), fixed = Array.from({ length: n }, () => new Array(n).fill(false))
  const set = (r, c, dark) => { if (r >= 0 && c >= 0 && r < n && c < n) { grid[r][c] = dark ? 1 : 0; fixed[r][c] = true } }
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [r, c] of [[3, 3], [3, n - 4], [n - 4, 3]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(r + y, c + x, d !== 2 && d !== 4) }
  const marks = markPlaces(v), end = marks.length - 1
  marks.forEach((r, i) => marks.forEach((c, j) => {
    if (i === 0 && j === 0 || i === 0 && j === end || i === end && j === 0) return
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(r + y, c + x, Math.max(Math.abs(x), Math.abs(y)) !== 1)
  }))
  const format = mask => {
    const d = LEVEL_BITS[level] << 3 | mask
    let rest = d
    for (let i = 0; i < 10; i++) rest = rest << 1 ^ (rest >> 9) * 0x537
    const bits = (d << 10 | rest) ^ 0x5412, bit = i => bits >> i & 1
    for (let i = 0; i <= 5; i++) set(i, 8, bit(i))
    set(7, 8, bit(6)); set(8, 8, bit(7)); set(8, 7, bit(8))
    for (let i = 9; i < 15; i++) set(8, 14 - i, bit(i))
    for (let i = 0; i < 8; i++) set(8, n - 1 - i, bit(i))
    for (let i = 8; i < 15; i++) set(n - 15 + i, 8, bit(i))
    set(n - 8, 8, 1)
  }
  format(0)
  if (v >= 7) {
    let rest = v
    for (let i = 0; i < 12; i++) rest = rest << 1 ^ (rest >> 11) * 0x1f25
    const bits = v << 12 | rest
    for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, b = Math.floor(i / 3); set(b, a, bits >> i & 1); set(a, b, bits >> i & 1) }
  }

  // 4. The data, in a snake of two columns from the bottom right.
  let i = 0
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let step = 0; step < n; step++) for (const c of [right, right - 1]) {
      const r = (right + 1 & 2) === 0 ? n - 1 - step : step
      if (!fixed[r][c] && i < all.length * 8) { grid[r][c] = all[i >> 3] >> 7 - (i & 7) & 1; i++ }
    }
  }

  // 5. The mask that is easiest to read.
  const flip = mask => { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!fixed[r][c] && MASKS[mask](r, c)) grid[r][c] ^= 1 }
  let best = 0, lowest = Infinity
  for (let m = 0; m < 8; m++) { flip(m); format(m); const t = trouble(grid); if (t < lowest) { lowest = t; best = m } flip(m) }
  flip(best); format(best)
  return { grid, size: n, version: v, level, mask: best }
}

const escapeWifi = s => s.replace(/([\\;,:"])/g, '\\$1')
const escapeCard = s => s.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n').replace(/([;,])/g, '\\$1')

/** Stops an address no phone can open. The browser's own check lets "www.example,com" through and turns "12.50" into 12.0.0.50. */
function realHost(host, typed) {
  if (/^[\d.]+$/.test(host)) { if (!typed.includes(host)) throw new Error('That is a number, not a web address. Try one like example.com'); return }
  const parts = host.split('.'), end = parts.at(-1)
  if (!parts.every(p => /^[a-z\d_-]+$/.test(p)) || !/^(?:[a-z]{2,}|xn--[a-z\d-]+)$/.test(end)) throw new Error('There is a typing mistake in that address. Look for a comma, a bracket or a dot too many')
  // www.com and www.de are real, www.mysite is an address without its ending.
  if (parts.length === 2 && parts[0] === 'www' && !/^(?:com|net|org|[a-z]{2})$/.test(end)) throw new Error('The ending of that address is missing, such as .com')
}

/** What goes into the code for each kind. Throws with a sentence a person can act on. */
export const HOLDS = {
  link({ link = '' }) {
    let s = link.trim()
    if (!s) throw new Error('Type the link first')
    if (/\s/.test(s)) throw new Error('A link can’t have spaces in it')
    if (!/^[a-z][a-z\d+.-]*:/i.test(s) || /^[\w.-]+\.[a-z]{2,}:\d/i.test(s)) s = 'https://' + s
    if (/^[^\s/@]+@[\w.-]+$/.test(link.trim())) throw new Error('That is an email address. Choose Contact or Text for it')
    let u; try { u = new URL(s) } catch { throw new Error('That is not a web address. Try one like example.com') }
    if (!/^https?:$/.test(u.protocol)) throw new Error('The link has to start with https://')
    if (!u.hostname.includes('.')) throw new Error('That is not a public web address. Try one like example.com')
    if (u.hostname.endsWith('.')) u.hostname = u.hostname.slice(0, -1)
    realHost(u.hostname, s)
    return u.pathname === '/' && !u.search && !u.hash ? u.origin : u.href
  },
  wifi({ name = '', password = '', hidden = false }) {
    if (!name) throw new Error('Type the name of the Wi-Fi first')
    if (new TextEncoder().encode(name).length > 32) throw new Error('That name is too long. Wi-Fi names have at most 32 letters')
    if (password.length > 63 && !/^[\da-f]{64}$/i.test(password)) throw new Error('That password is too long. Wi-Fi passwords have at most 63 characters')
    if (password && password.length < 8) throw new Error('Wi-Fi passwords have at least 8 characters. Check it again')
    return `WIFI:T:${password ? 'WPA' : 'nopass'};S:${escapeWifi(name)};${password ? `P:${escapeWifi(password)};` : ''}${hidden ? 'H:true;' : ''};`
  },
  contact({ first = '', last = '', phone = '', email = '', company = '', site = '' }) {
    if (site.trim()) site = HOLDS.link({ link: site })
    const f = Object.fromEntries(Object.entries({ first, last, phone, email, company, site }).map(([k, v]) => [k, escapeCard(v.trim())]))
    if (!f.first && !f.last && !f.company) throw new Error('Type a name first')
    if (!f.phone && !f.email && !f.site) throw new Error('Add a phone number, an email or a website')
    if (email.trim() && !/^[^\s@:<>",]+@[^\s@:<>",.]+(?:\.[^\s@:<>",.]+)*\.[^\s@:<>",.]{2,}$/.test(email.trim())) throw new Error('That email address can’t be right. Check it again')
    return ['BEGIN:VCARD', 'VERSION:3.0', `N:${f.last};${f.first};;;`, `FN:${[f.first, f.last].filter(Boolean).join(' ') || f.company}`, f.company && `ORG:${f.company}`, f.phone && `TEL;TYPE=CELL:${f.phone}`, f.email && `EMAIL:${f.email}`, f.site && `URL:${f.site}`, 'END:VCARD'].filter(Boolean).join('\r\n')
  },
  text({ text = '' }) {
    if (!text.trim()) throw new Error('Type the text first')
    return text
  },
}

// Addresses that only pass you on to another one. A code that holds one of these stops working when the company behind it stops.
const MIDDLE = /^(?:qrco\.de|qr\.io|qr1\.be|me-qr\.com|qr-code-generator\.com|bit\.ly|tinyurl\.com|t\.ly|is\.gd|rebrand\.ly|ow\.ly|cutt\.ly|shorturl\.at|t\.co|goo\.gl|rb\.gy|tiny\.cc|buff\.ly|dub\.sh|v\.gd|l\.ead\.me|scnv\.io)$/i
// Google's own short links for its maps and photos lead to Google anyway.
const GOOGLE = /^(?:maps|photos)\.app\.goo\.gl$/i

/** Says if a link goes through a company that could switch it off. Returns that address, or an empty string. */
export function middleman(link) {
  try { const h = new URL(/^[a-z][a-z\d+.-]*:/i.test(link.trim()) ? link.trim() : 'https://' + link.trim()).hostname.replace(/^www\./, ''); return !GOOGLE.test(h) && (MIDDLE.test(h) || MIDDLE.test(h.split('.').slice(-2).join('.'))) ? h : '' } catch { return '' }
}

const light = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
/** Cameras need a dark code on white. 7 to 1 is on the safe side. */
export const darkEnough = hex => /^#[\da-f]{6}$/i.test(hex) && 1.05 / (light(hex) + 0.05) >= 7

const clean = s => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

/** A picture for printing, sharp at every size. Four empty squares around it, because cameras need them. */
export function toSvg({ grid, size }, { color = '#000000', label = '' } = {}) {
  if (!darkEnough(color)) throw new Error('That color is too light. Phones could fail to read it')
  const edge = 4, wide = size + edge * 2, words = [...label.trim()].slice(0, 40).join(''), tall = wide + (words ? 5 : 0)
  let path = ''
  grid.forEach((row, r) => { for (let c = 0; c < size; c++) if (row[c]) { let run = 1; while (row[c + run]) run++; path += `M${c + edge} ${r + edge}h${run}v1h-${run}z`; c += run } })
  const text = words ? `<text x="${wide / 2}" y="${wide + 1.6}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${Math.min(3.6, wide * 1.55 / words.length).toFixed(2)}" fill="${color}">${clean(words)}</text>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${tall}" width="${wide * 10}" height="${tall * 10}"><rect width="${wide}" height="${tall}" fill="#fff"/><path fill="${color}" shape-rendering="crispEdges" d="${path}"/>${text}</svg>\n`
}

/** The smallest width to print it, in centimetres: at least 2.5, and more when there is a lot in it. */
export const printWidth = size => Math.max(2.5, Math.ceil((size + 8) * 0.06 * 2) / 2)
