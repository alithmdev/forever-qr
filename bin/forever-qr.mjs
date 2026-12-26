#!/usr/bin/env node
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { HOLDS, makeCode, middleman, printWidth, toSvg } from '../src/core.mjs'
import { toPng } from '../src/png.mjs'

const HELP = `forever-qr: a QR code with nobody in the middle, so nobody can switch it off

  forever-qr example.com                        shows the code here
  forever-qr example.com --out code.svg         saves it, .svg for print or .png
  forever-qr --wifi "Cafe" --password "secret1234" --out wifi.png
  forever-qr --text "Any words"

  --label <words>   words under the code, .svg only, up to 40 letters
  --color <#hex>    a dark color, black if you leave it out
  -h, --help

Nothing is sent anywhere.`

try {
  const { values: v, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: 'string' }, wifi: { type: 'string' }, password: { type: 'string' }, text: { type: 'string' }, label: { type: 'string' }, color: { type: 'string' }, help: { type: 'boolean', short: 'h' } } })
  if (v.help || (!positionals.length && v.wifi === undefined && v.text === undefined)) { console.log(HELP); process.exit(v.help ? 0 : 2) }
  const holds = v.wifi !== undefined ? HOLDS.wifi({ name: v.wifi, password: v.password }) : v.text !== undefined ? HOLDS.text({ text: v.text }) : HOLDS.link({ link: positionals[0] })
  const code = makeCode(holds), color = v.color || '#000000', svg = toSvg(code, { color, label: v.label })
  if (v.out) {
    if (!/\.(svg|png)$/i.test(v.out)) throw new Error('--out has to end in .svg or .png')
    if (v.label && /\.png$/i.test(v.out)) throw new Error('Words under the code only work with .svg here. The web page can do both')
    writeFileSync(v.out, /\.svg$/i.test(v.out) ? svg : toPng(code, { color }))
    console.log(`${v.out}: print it at least ${printWidth(code.size)} cm wide, and scan it once before you print many.`)
  } else {
    // Two rows in one line of text. White is drawn, so it also reads in a dark window.
    const at = (r, c) => code.grid[r]?.[c] ? 1 : 0, n = code.size
    for (let r = -2; r < n + 2; r += 2) { let s = ''; for (let c = -2; c < n + 2; c++) s += [['█', '▀'], ['▄', ' ']][at(r, c)][at(r + 1, c)]; console.log(s) }
  }
  console.log(`It holds: ${v.wifi !== undefined ? `the Wi-Fi “${v.wifi}”${v.password ? ' and its password. Anybody who scans it can read both' : ''}` : holds}`)
  const m = middleman(holds)
  if (m) console.log(`Careful: ${m} only passes people on. If that company stops, this code stops. Use the final address instead.`)
} catch (e) { console.error(e.message); process.exitCode = 2 }
