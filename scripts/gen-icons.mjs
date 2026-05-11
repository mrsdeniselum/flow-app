/**
 * Generates PWA icons as PNG files using only Node built-ins.
 * Run: node scripts/gen-icons.mjs
 *
 * Produces:
 *   public/icons/icon-192.png  (192×192)
 *   public/icons/icon-512.png  (512×512)
 *   public/apple-touch-icon.png (180×180)
 */
import fs   from 'fs'
import path from 'path'
import zlib from 'zlib'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const outDir    = path.join(__dirname, '..', 'public', 'icons')

/* ── Minimal PNG encoder ── */

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0) }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const t   = Buffer.from(type)
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, crc])
}

function createPNG(w, h, drawFn) {
  const px = new Uint8Array(w * h * 4)   // RGBA

  function plot(x, y, r, g, b, a = 255) {
    if (x < 0 || x >= w || y < 0 || y >= h) return
    const i = (y * w + x) * 4
    // Alpha blend over existing pixel
    const sa = a / 255, da = px[i + 3] / 255
    const oa = sa + da * (1 - sa)
    if (oa === 0) return
    px[i]     = (r * sa + px[i]     * da * (1 - sa)) / oa
    px[i + 1] = (g * sa + px[i + 1] * da * (1 - sa)) / oa
    px[i + 2] = (b * sa + px[i + 2] * da * (1 - sa)) / oa
    px[i + 3] = oa * 255
  }

  drawFn(plot, w, h)

  // Build raw scanlines
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0
    Buffer.from(px).copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
  }

  const compressed = zlib.deflateSync(raw, { level: 9 })

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = 6  // 8-bit RGBA

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', compressed), pngChunk('IEND', Buffer.alloc(0))])
}

/* ── Anti-aliased circle helper ── */
function circle(plot, cx, cy, r, col) {
  const [R, G, B] = col
  const r2 = r * r
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) {
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
      const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2)
      const alpha = Math.min(1, Math.max(0, r - d + 0.5)) * 255
      if (alpha > 0) plot(x, y, R, G, B, alpha)
    }
  }
}

/* ── Filled rectangle ── */
function fillRect(plot, x0, y0, x1, y1, col) {
  const [R, G, B] = col
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++)
      plot(x, y, R, G, B, 255)
}

/* ── Rounded-rect background ── */
function roundedRect(plot, w, h, radius, col, pad = 0) {
  const [R, G, B] = col
  const x0 = pad, y0 = pad, x1 = w - 1 - pad, y1 = h - 1 - pad
  const r = radius

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      // distance to nearest corner centre
      const cx = x < x0 + r ? x0 + r : x > x1 - r ? x1 - r : x
      const cy = y < y0 + r ? y0 + r : y > y1 - r ? y1 - r : y
      const dx = x - cx, dy = y - cy
      const d  = Math.sqrt(dx * dx + dy * dy)
      const alpha = Math.min(1, Math.max(0, r - d + 0.5)) * 255
      if (alpha > 0) plot(x, y, R, G, B, alpha)
    }
  }
}

/* ── Draw the "F" lettermark icon ── */
function drawFlowIcon(plot, w, h) {
  const BG  = [0x18, 0x5f, 0xa5]   // #185FA5
  const FG  = [255, 255, 255]
  const pad = Math.round(w * 0.04)
  const r   = Math.round(w * 0.22)

  // Background rounded rect
  roundedRect(plot, w, h, r, BG, pad)

  // Letter "F" — proportional to canvas size
  const stroke = Math.max(3, Math.round(w * 0.075))   // stroke thickness
  const lx  = Math.round(w * 0.305)                   // vertical bar left edge
  const ty  = Math.round(h * 0.245)                   // top
  const by  = Math.round(h * 0.755)                   // bottom
  const rx  = Math.round(w * 0.695)                   // right edge of top bar
  const mrx = Math.round(w * 0.615)                   // right edge of mid bar
  const midY = Math.round(h * 0.50)                   // mid bar vertical centre

  // Vertical stroke
  fillRect(plot, lx, ty, lx + stroke - 1, by, FG)

  // Top horizontal bar
  fillRect(plot, lx, ty, rx, ty + stroke - 1, FG)

  // Mid horizontal bar
  fillRect(plot, lx, midY - Math.floor(stroke / 2), mrx, midY + Math.floor(stroke / 2), FG)

  // Soft anti-alias corners on bars (cap the ends)
  circle(plot, lx + stroke / 2, ty + stroke / 2, stroke * 0.5, FG)
  circle(plot, rx,               ty + stroke / 2, stroke * 0.5, FG)
  circle(plot, mrx,              midY,            stroke * 0.5, FG)
  circle(plot, lx + stroke / 2, by,              stroke * 0.5, FG)
}

/* ── Generate & save ── */

for (const size of [192, 512]) {
  const buf = createPNG(size, size, drawFlowIcon)
  const out = path.join(outDir, `icon-${size}.png`)
  fs.writeFileSync(out, buf)
  console.log(`✓  ${out}  (${(buf.length / 1024).toFixed(1)} KB)`)
}

const appleBuf = createPNG(180, 180, drawFlowIcon)
const appleOut = path.join(__dirname, '..', 'public', 'apple-touch-icon.png')
fs.writeFileSync(appleOut, appleBuf)
console.log(`✓  ${appleOut}  (${(appleBuf.length / 1024).toFixed(1)} KB)`)
