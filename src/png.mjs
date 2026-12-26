// Writes the code as a PNG picture, for the command. The web page lets the browser do this.
import { crc32, deflateSync } from 'node:zlib'
import { darkEnough } from './core.mjs'

export function toPng({ grid, size }, { color = '#000000', dot = Math.max(8, Math.ceil(1000 / (size + 8))) } = {}) {
  if (!darkEnough(color)) throw new Error('That color is too light. Phones could fail to read it')
  const n = (size + 8) * dot, rows = Buffer.alloc((n + 1) * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (grid[Math.floor(y / dot) - 4]?.[Math.floor(x / dot) - 4]) rows[y * (n + 1) + 1 + x] = 1
  const part = (name, data) => { const body = Buffer.concat([Buffer.from(name), data]), b = Buffer.alloc(body.length + 8); b.writeUInt32BE(data.length); body.copy(b, 4); b.writeUInt32BE(crc32(body), body.length + 4); return b }
  const head = Buffer.alloc(13); head.writeUInt32BE(n, 0); head.writeUInt32BE(n, 4); head[8] = 8; head[9] = 3
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('PLTE', Buffer.from([255, 255, 255, r, g, b])), part('IDAT', deflateSync(rows)), part('IEND', Buffer.alloc(0))])
}
