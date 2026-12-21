import { profiles } from './content'
import { type Agreement, signedOn } from './terms-model'

// Render locally with the browser's Arabic shaping and bidirectional text support.
export function download(agreement: Agreement, names: string[]) {
  const page = document.createElement('canvas')
  page.width = 1240
  page.height = 1754
  const ctx = page.getContext('2d')!
  ctx.fillStyle = '#fff7e8'
  ctx.fillRect(0, 0, page.width, page.height)
  ctx.strokeStyle = '#843756'
  ctx.lineWidth = 4
  ctx.strokeRect(47, 47, 1146, 1660)
  ctx.lineWidth = 1
  ctx.strokeRect(58, 58, 1124, 1638)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#a3395e'
  ctx.font = 'bold 27px Nunito, sans-serif'
  ctx.fillText('Y O U N I V E R S E    ♥', 620, 130)
  ctx.fillStyle = '#44223f'
  ctx.font = 'bold 61px Nunito, sans-serif'
  ctx.fillText('Terms & Conditions', 620, 221)
  ctx.font = 'bold 34px Nunito, sans-serif'
  ctx.fillText(names.join('  &  '), 620, 289, 995)
  ctx.fillRect(115, 344, 1010, 2)
  function wrap(clause: string) {
    const lines: string[] = []
    let line = ''
    for (const word of clause.split(/\s+/)) {
      const more = line ? line + ' ' + word : word
      if (ctx.measureText(more).width <= 900) {
        line = more
        continue
      }
      if (line) lines.push(line)
      line = ''
      for (const ch of word) {
        if (ctx.measureText(line + ch).width > 900) {
          lines.push(line)
          line = ''
        }
        line += ch
      }
    }
    if (line) lines.push(line)
    return lines
  }
  let size = 34,
    lines: string[][] = [],
    height = 0
  do {
    ctx.font = size + 'px Nunito, Arial, sans-serif'
    lines = agreement.clauses.map(wrap)
    height = lines.reduce((n, l) => n + size * 1.55 * l.length + 22, 0)
    if (height <= 905) break
    size--
  } while (size > 8)
  let y = 411 + Math.min(80, (905 - height) / 3)
  lines.forEach((group, i) => {
    ctx.direction = 'ltr'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#a3395e'
    ctx.fillText(String(i + 1) + '.', 145, y)
    const rtl = /^[^a-zA-Z\u0590-\u08ff]*[\u0590-\u08ff]/.test(agreement.clauses[i])
    ctx.fillStyle = '#44223f'
    ctx.direction = rtl ? 'rtl' : 'ltr'
    ctx.textAlign = 'start'
    for (const l of group) {
      ctx.fillText(l, rtl ? 1095 : 195, y, 900)
      y += size * 1.55
    }
    y += 22
  })
  ctx.direction = 'ltr'
  ctx.textAlign = 'center'
  profiles.forEach((profile, i) => {
    const stamp = agreement.signatures[profile]
    const center = i ? 870 : 370
    ctx.font = 'bold 32px Nunito, sans-serif'
    ctx.fillText(names[i], center, 1370, 430)
    ctx.strokeStyle = '#4d2969'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 3
    for (const path of stamp.ink) {
      ctx.beginPath()
      path.forEach(([x, y], j) => {
        const px = center + (x - 160) * 1.25,
          py = 1404 + y * 1.25
        if (j) ctx.lineTo(px, py)
        else ctx.moveTo(px, py)
      })
      ctx.stroke()
    }
    ctx.fillRect(center - 202, 1555, 404, 1)
    ctx.font = '25px Nunito, sans-serif'
    ctx.fillText(signedOn(stamp.at), center, 1609)
  })
  const jpeg = Uint8Array.from(atob(page.toDataURL('image/jpeg', 0.95).split(',')[1]), (ch) =>
    ch.charCodeAt(0),
  )
  const url = URL.createObjectURL(pdf(jpeg))
  const a = document.createElement('a')
  a.href = url
  a.download = 'Youniverse-Agreement-v' + agreement.version + '.pdf'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

// One A4 page with one JPEG XObject. Offsets count bytes (including binary image data).
function pdf(jpeg: Uint8Array<ArrayBuffer>) {
  const chunks: BlobPart[] = [],
    offsets: number[] = []
  let pos = 0
  const add = (chunk: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof chunk === 'string' ? new TextEncoder().encode(chunk) : chunk
    chunks.push(bytes)
    pos += bytes.byteLength
  }
  function obj(id: number, body: string, binary?: Uint8Array<ArrayBuffer>) {
    offsets.push(pos)
    add(id + ' 0 obj\n' + body)
    if (binary) {
      add('\nstream\n')
      add(binary)
      add('\nendstream')
    }
    add('\nendobj\n')
  }
  add('%PDF-1.4\n')
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  obj(
    3,
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /PageImage 4 0 R >> >> /Contents 5 0 R >>',
  )
  obj(
    4,
    '<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
      jpeg.length +
      ' >>',
    jpeg,
  )
  const content = 'q 595 0 0 842 0 0 cm /PageImage Do Q'
  obj(5, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream')
  const xref = pos
  add('xref\n0 6\n0000000000 65535 f \n')
  for (const offset of offsets) add(String(offset).padStart(10, '0') + ' 00000 n \n')
  add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n')
  return new Blob(chunks, { type: 'application/pdf' })
}
