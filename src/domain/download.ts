import { singlePdf, singleWord } from './page.ts'
import type { Section } from './model'

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
function lines(doc: Section[], demo: boolean) {
  const result: { text: string; size: number; bold: boolean; gap: number }[] = []
  if (demo) result.push({ text: 'EJEMPLO · DATOS FICTICIOS', size: 11, bold: true, gap: 0 })
  doc.forEach((s, i) => {
    if (!s.body.trim()) return
    if (s.heading) result.push({ text: s.heading.toUpperCase(), size: 12, bold: true, gap: 10 })
    s.body.split('\n').forEach((text, j) =>
      result.push({
        text,
        size: !i && !j ? 19 : 10.5,
        bold: !j && !s.summaryPart && s.heading !== 'Perfil profesional',
        gap: j ? 0 : 5,
      }),
    )
  })
  return result
}
export async function pdf(doc: Section[], demo: boolean) {
  if (doc[1]?.astra?.onePage)
    return download(await singlePdf(doc, demo), demo ? 'CV-ejemplo.pdf' : 'CV.pdf')
  const { PDFDocument, StandardFonts } = await import('pdf-lib')
  const pdf = await PDFDocument.create()
  const normal = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const chars = new Set(normal.getCharacterSet())
  let page = pdf.addPage([595, 842]),
    y = 798
  for (const row of lines(doc, demo)) {
    const font = row.bold ? bold : normal
    const size = row.size
    const content = row.text.replace(/\t/g, ' ').normalize()
    if ([...content].some((c) => !chars.has(c.codePointAt(0)!)))
      throw Error('Hay caracteres incompatibles con el PDF. Usa Word o quita los símbolos especiales.')
    y -= row.gap
    const draw = (line: string) => {
      if (y < (row.bold ? 80 : 60)) {
        page = pdf.addPage([595, 842])
        y = 798
      }
      y -= size
      page.drawText(line, { x: 46, y, size, font })
      y -= 4
    }
    let line = ''
    for (const word of content.split(/\s+/)) {
      const next = line ? line + ' ' + word : word
      if (font.widthOfTextAtSize(next, size) <= 503) {
        line = next
        continue
      }
      if (line) draw(line)
      line = ''
      for (const c of word) {
        if (font.widthOfTextAtSize(line + c, size) > 503) {
          draw(line)
          line = ''
        }
        line += c
      }
    }
    draw(line)
  }
  download(
    new Blob([new Uint8Array(await pdf.save())], { type: 'application/pdf' }),
    demo ? 'CV-ejemplo.pdf' : 'CV.pdf',
  )
}
export async function word(doc: Section[], demo: boolean) {
  if (doc[1]?.astra?.onePage)
    return download(await singleWord(doc, demo), demo ? 'CV-ejemplo.docx' : 'CV.docx')
  const { Document, Packer, Paragraph, TextRun } = await import('docx')
  const children = lines(doc, demo).map(
    (r, index, rows) =>
      new Paragraph({
        keepNext: r.bold && (r.size === 12 || rows[index + 1]?.gap === 0),
        keepLines: true,
        spacing: { before: r.gap * 20, after: 60 },
        children: [new TextRun({ text: r.text, bold: r.bold, size: r.size * 2, font: 'Arial' })],
      }),
  )
  const file = new Document({
    sections: [
      { properties: { page: { margin: { top: 900, left: 900, right: 900, bottom: 900 } } }, children },
    ],
  })
  download(await Packer.toBlob(file), demo ? 'CV-ejemplo.docx' : 'CV.docx')
}
