import type { Section } from './model.ts'
import type { PDFFont } from 'pdf-lib'

type Kind = 'name' | 'target' | 'contact' | 'section' | 'title' | 'text'
type Row = ReturnType<typeof presentation> & {
  text: string
  kind: Kind
  size: number
  bold: boolean
  gap: number
  height: number
  lines: string[]
}
const width = 595
const height = 842
const margin = 40
export const designs = { moderno: 'Moderno', clasico: 'Clásico', editorial: 'Editorial' }
export type Design = keyof typeof designs
export function styled(doc: Section[], design: Design) {
  return doc.map((s, i) => (i === 1 && s.astra ? { ...s, astra: { ...s.astra, design } } : s))
}
function presentation(kind: Kind, design: Design) {
  const head = ['name', 'contact', 'target'].includes(kind)
  const label = kind === 'section'
  const band = design === 'editorial' && label
  const color = band
    ? 'FFFFFF'
    : design === 'clasico'
      ? '191919'
      : design === 'editorial'
        ? kind === 'target'
          ? '963B25'
          : '1B2E48'
        : label || kind === 'target'
          ? '00685F'
          : '1A3040'
  return {
    color,
    band,
    center: design === 'clasico' && head,
    line: design === 'clasico' && label,
    font: design === 'clasico' ? 'Times New Roman' : 'Arial',
  }
}

function wrap(text: string, font: PDFFont, size: number) {
  const lines: string[] = []
  let line = ''
  const fits = (v: string) => font.widthOfTextAtSize(v, size) <= width - 2 * margin - 10
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word
    if (fits(next)) {
      line = next
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const c of word) {
      if (!fits(line + c)) {
        lines.push(line)
        line = ''
      }
      line += c
    }
  }
  if (line) lines.push(line)
  return lines
}

export async function pageLayout(doc: Section[], demo: boolean) {
  const { PDFDocument, StandardFonts } = await import('pdf-lib')
  const file = await PDFDocument.create()
  const design = doc[1]?.astra?.design ?? 'moderno'
  const serif = design === 'clasico'
  const normal = await file.embedFont(serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica)
  const bold = await file.embedFont(serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold)
  const valid = new Set(normal.getCharacterSet())
  const source: { text: string; kind: Kind }[] = []
  if (demo) source.push({ text: 'EJEMPLO · DATOS FICTICIOS', kind: 'title' })
  for (const [idx, s] of doc.entries()) {
    if (!s.body.trim()) continue
    if (s.heading) source.push({ text: s.heading.toUpperCase(), kind: 'section' })
    for (const [j, line] of s.body.split('\n').entries()) {
      const text = line.trim().replace(/\s+/g, ' ').normalize()
      if (!text) continue
      if ([...text].some((c) => !valid.has(c.codePointAt(0)!)))
        throw Error(
          'Hay caracteres incompatibles con el PDF. Usa la versión completa para descargar Word.',
        )
      const kind: Kind =
        idx === 0
          ? j === 0
            ? 'name'
            : text.startsWith('Postulación a ')
              ? 'target'
              : 'contact'
          : s.heading === 'Perfil profesional' || j > 0
            ? 'text'
            : 'title'
      source.push({ text, kind })
    }
  }
  for (const base of [11, 10.5, 10]) {
    const rows: Row[] = source.map(({ text, kind }) => {
      const size =
        kind === 'name'
          ? serif
            ? 24
            : design === 'editorial'
              ? 25
              : 21
          : kind === 'section'
            ? base + 0.5
            : kind === 'contact'
              ? 10
              : base
      const strong = ['name', 'section', 'title', 'target'].includes(kind)
      const gap =
        kind === 'section' ? (base === 10 ? 6 : 9) : kind === 'title' ? 4 : kind === 'name' ? 0 : 1
      return {
        ...presentation(kind, design),
        text,
        kind,
        size,
        bold: strong,
        gap,
        height: size + (design === 'editorial' && kind === 'section' ? 5 : base === 10 ? 2 : 3),
        lines: wrap(text, strong ? bold : normal, size),
      }
    })
    const used = rows.reduce((sum, r) => sum + r.gap + r.height * r.lines.length, 0)
    if (used <= height - 2 * margin - 12) return { file, normal, bold, rows, used }
  }
  throw Error('El contenido excede una página. Reduce la selección o conserva la versión completa.')
}

export async function singlePdf(doc: Section[], demo: boolean) {
  const { rgb } = await import('pdf-lib')
  const { file, normal, bold, rows } = await pageLayout(doc, demo)
  const page = file.addPage([width, height])
  let y = height - margin
  for (const row of rows) {
    y -= row.gap
    const hex = row.color
    const tone = rgb(
      ...([0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as [number, number, number]),
    )
    for (const line of row.lines) {
      const font = row.bold ? bold : normal
      if (row.band)
        page.drawRectangle({
          x: margin,
          y: y - row.height,
          width: width - 2 * margin,
          height: row.height,
          color: rgb(0.106, 0.18, 0.282),
        })
      if (row.line)
        page.drawLine({
          start: { x: margin, y: y - row.height },
          end: { x: width - margin, y: y - row.height },
          thickness: 0.55,
        })
      page.drawText(line, {
        x: row.center
          ? (width - font.widthOfTextAtSize(line, row.size)) / 2
          : margin + (row.band ? 5 : 0),
        y: y - row.size - (row.band ? 1 : 0),
        font: row.bold ? bold : normal,
        size: row.size,
        color: tone,
      })
      y -= row.height
    }
  }
  return new Blob([new Uint8Array(await file.save())], { type: 'application/pdf' })
}

export async function singleWord(doc: Section[], demo: boolean) {
  const { Document, Paragraph, TextRun, Packer, LineRuleType, BorderStyle, AlignmentType } =
    await import('docx')
  const { rows } = await pageLayout(doc, demo)
  const children = rows.map(
    (r) =>
      new Paragraph({
        alignment: r.center ? AlignmentType.CENTER : AlignmentType.LEFT,
        shading: r.band ? { fill: '1B2E48' } : undefined,
        border: r.line
          ? { bottom: { style: BorderStyle.SINGLE, size: 4, color: '191919', space: 1 } }
          : undefined,
        spacing: { before: r.gap * 20, after: 0, line: r.height * 20, lineRule: LineRuleType.EXACT },
        keepNext: r.kind === 'section',
        keepLines: true,
        children: [
          new TextRun({
            text: r.text,
            bold: r.bold,
            size: r.size * 2,
            font: r.font,
            color: r.color,
          }),
        ],
      }),
  )
  const m = margin * 20
  return Packer.toBlob(
    new Document({
      sections: [
        {
          properties: {
            page: {
              size: { width: width * 20, height: height * 20 },
              margin: { top: m, right: m, bottom: m, left: m },
            },
          },
          children,
        },
      ],
    }),
  )
}
