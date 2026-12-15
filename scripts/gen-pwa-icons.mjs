/**
 * Generiše jednostavne PNG ikone (192 / 512) bez vanjskih paketa.
 * Pokreće se prije builda / ručno: node scripts/gen-pwa-icons.mjs
 */
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = join(__dirname, '..', 'public', 'icons')

function crcTable() {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
}
const CRC = crcTable()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const typeBuf = Buffer.from(type)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function pngSolid(size, rgbaBg, rgbaAccent) {
  const [br, bg, bb, ba] = rgbaBg
  const [ar, ag, ab, aa] = rgbaAccent
  const rows = []
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 4)
    row[0] = 0
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size
      const ny = (y + 0.5) / size
      // Soft diamond / plan motif
      const dx = Math.abs(nx - 0.5)
      const dy = Math.abs(ny - 0.5)
      const inDiamond = dx + dy < 0.38
      const inCore = dx + dy < 0.18
      const i = 1 + x * 4
      if (inCore) {
        row[i] = ar
        row[i + 1] = ag
        row[i + 2] = ab
        row[i + 3] = aa
      } else if (inDiamond) {
        row[i] = Math.round(br * 0.55 + ar * 0.45)
        row[i + 1] = Math.round(bg * 0.55 + ag * 0.45)
        row[i + 2] = Math.round(bb * 0.55 + ab * 0.45)
        row[i + 3] = 255
      } else {
        // rounded-ish corners via distance from center square
        const cx = Math.max(dx - 0.42, 0)
        const cy = Math.max(dy - 0.42, 0)
        const corner = Math.hypot(cx, cy)
        if (corner > 0.08) {
          row[i] = 0
          row[i + 1] = 0
          row[i + 2] = 0
          row[i + 3] = 0
        } else {
          row[i] = br
          row[i + 1] = bg
          row[i + 2] = bb
          row[i + 3] = ba
        }
      }
    }
    rows.push(row)
  }
  const raw = Buffer.concat(rows)
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync(outDir, { recursive: true })
const bg = [27, 42, 51, 255]
const accent = [232, 160, 74, 255]
for (const size of [192, 512]) {
  const file = join(outDir, `icon-${size}.png`)
  writeFileSync(file, pngSolid(size, bg, accent))
  console.log('wrote', file)
}
