// A small reader for the tests. It finds the size, strength and pattern in the squares themselves, and gets nothing from the maker.
// It doesn't repair damage: every byte has to be right.
const MARKS = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118], [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170]]
// Data bytes at each size for L, M, Q, H, and blocks, from the tables of the standard.
import { readFileSync } from 'node:fs'
const T = JSON.parse(readFileSync(new URL('./sizes.json', import.meta.url), 'utf8'))
const M = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => (r * c) % 2 + (r * c) % 3, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2]

export function read(g) {
  const n = g.length, v = (n - 17) / 4
  let f = 0
  for (const [r, c] of [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]]) f = f << 1 | g[r][c]
  f ^= 0x5412
  const level = ['M', 'L', 'H', 'Q'][f >> 13], mask = f >> 10 & 7, at = MARKS[v - 1]
  const taken = (r, c) => r === 6 || c === 6 || r < 9 && c < 9 || r < 9 && c >= n - 8 || r >= n - 8 && c < 9 || v >= 7 && (r < 6 && c >= n - 11 || c < 6 && r >= n - 11) ||
    at.some(y => at.some(x => !(y === 6 && x === 6 || y === 6 && x === at.at(-1) || y === at.at(-1) && x === 6) && Math.abs(r - y) < 3 && Math.abs(c - x) < 3))
  const bits = []
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const x of [c, c - 1]) if (!taken(r, x)) bits.push(g[r][x] ^ (M[mask](r, x) === 0 ? 1 : 0)) } }
  const all = []; for (let i = 0; i + 8 <= bits.length; i += 8) all.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  const [room, blocks] = T[level][v - 1], short = Math.floor(room / blocks), firstLong = blocks - room % blocks, parts = Array.from({ length: blocks }, () => [])
  let k = 0
  for (let i = 0; i <= short; i++) for (let b = 0; b < blocks; b++) if (i < short || b >= firstLong) parts[b].push(all[k++])
  const s = parts.flat().map(b => b.toString(2).padStart(8, '0')).join('')
  // Letters outside plain English need the mark that says "this is UTF-8". Without it a reader has to guess the alphabet.
  const marked = s.startsWith('011100011010'), from = marked ? 12 : 0
  if (s.slice(from, from + 4) !== '0100') throw new Error('not bytes: ' + s.slice(from, from + 4))
  const w = v < 10 ? 8 : 16, start = from + 4 + w, len = parseInt(s.slice(from + 4, start), 2), bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) bytes[i] = parseInt(s.slice(start + i * 8, start + 8 + i * 8), 2)
  if (!marked && bytes.some(b => b > 127)) throw new Error('special letters without the UTF-8 mark')
  return new TextDecoder().decode(bytes)
}
