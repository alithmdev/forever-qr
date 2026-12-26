import { darkEnough, HOLDS, makeCode, middleman, printWidth, toSvg } from '../src/core.mjs'
const $ = id => document.getElementById(id)
const el = (tag, words, cls) => { const e = document.createElement(tag); if (words) e.textContent = words; if (cls) e.className = cls; return e }
const val = id => $(id).value
const kind = () => document.querySelector('input[name=kind]:checked').value
const FIELDS = {
  link: () => ({ link: val('link') }),
  wifi: () => ({ name: val('wifi-name'), password: val('wifi-pass'), hidden: $('wifi-hidden').checked }),
  contact: () => ({ first: val('c-first'), last: val('c-last'), phone: val('c-phone'), email: val('c-email'), company: val('c-company'), site: val('c-site') }),
  text: () => ({ text: val('words') }),
}
let now = null

function draw({ grid, size }, color, label) {
  const canvas = $('code'), dot = Math.max(6, Math.ceil(1200 / (size + 8))), wide = (size + 8) * dot, pen = canvas.getContext('2d')
  canvas.width = wide; canvas.height = wide + (label ? Math.round(wide * 0.13) : 0)
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height)
  pen.fillStyle = color
  grid.forEach((row, r) => row.forEach((d, c) => { if (d) pen.fillRect((c + 4) * dot, (r + 4) * dot, dot, dot) }))
  if (!label) return
  let px = Math.round(wide * 0.085)
  do pen.font = `700 ${px}px Arial, Helvetica, sans-serif`; while (pen.measureText(label).width > wide * 0.92 && (px -= 2) > 10)
  pen.textAlign = 'center'; pen.textBaseline = 'middle'
  pen.fillText(label, wide / 2, wide + wide * 0.045)
}

/** Draws while you type. A mistake is only pointed out after you press the button. */
function make(asked) {
  const say = $('say'), k = kind()
  say.replaceChildren()
  try {
    const holds = HOLDS[k](FIELDS[k]()), color = val('color'), label = val('label').trim()
    if (!darkEnough(color)) throw new Error('That color is too light. Phones could fail to read it')
    const code = makeCode(holds)
    draw(code, color, label)
    now = { code, color, label, name: k === 'link' ? new URL(holds).hostname.replace(/[^a-z\d]+/gi, '-') : k }
    const cm = printWidth(code.size)
    if (k === 'link') say.append(el('p', `It holds: ${holds.length > 160 ? holds.slice(0, 159) + '…' : holds}`))
    if (k === 'wifi') say.append(el('p', 'Anybody who scans it can read the password. Use it for guests, not on a public poster.', 'yellow'))
    const m = k === 'link' && middleman(holds)
    if (m) say.append(el('p', `Careful: ${m} only passes people on to another address. If that company stops, this code stops. Use the final address instead.`, 'yellow'))
    say.append(el('p', `Print it at least ${cm} cm (${(cm / 2.54).toFixed(1)} inches) wide. Scan it once with your own phone before you print many.`))
    $('result').hidden = false
    $('code').setAttribute('aria-label', 'Your QR code')
    return true
  } catch (e) {
    now = null; $('result').hidden = true
    if (asked) say.append(el('p', e.message + '.', 'error'))
    return false
  }
}
const save = (file, name) => { const a = document.createElement('a'), url = URL.createObjectURL(file); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30_000) }
const picture = () => new Promise((good, bad) => $('code').toBlob(b => b ? good(b) : bad(new Error('no picture')), 'image/png'))

$('form').addEventListener('submit', e => { e.preventDefault(); if (make(true)) $('result').scrollIntoView({ block: 'nearest' }) })
$('form').addEventListener('input', e => {
  if (e.target.name === 'kind') for (const k of Object.keys(FIELDS)) $('for-' + k).hidden = k !== kind()
  make(false)
})
$('png').addEventListener('click', async () => { if (now) save(await picture(), `qr-${now.name}.png`) })
$('svg').addEventListener('click', () => { if (now) save(new Blob([toSvg(now.code, now)], { type: 'image/svg+xml' }), `qr-${now.name}.svg`) })
$('copy').addEventListener('click', async e => {
  const b = e.currentTarget, was = 'Copy'
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture() })]); b.textContent = 'Copied' } catch { b.textContent = 'Not possible here' }
  setTimeout(() => { b.textContent = was }, 2500)
})
$('old-go').addEventListener('click', () => {
  const out = $('old-out'), link = val('old').trim(), m = middleman(link)
  out.replaceChildren()
  let host = ''; try { host = new URL(/^[a-z][a-z\d+.-]*:/i.test(link) ? link : 'https://' + link).hostname } catch { /* said below */ }
  if (!host.includes('.')) out.append(el('p', 'Paste the address your phone shows when you scan the code.', 'error'))
  else if (m) out.append(el('p', `This code goes through ${m} first. It works as long as that company keeps it on. Make a new one with your final address before you print more.`, 'yellow'))
  else out.append(el('p', `I don’t know ${host} as a middleman. If that is your own website, the code is yours. If you have never heard of it, it probably passes people on.`))
})
