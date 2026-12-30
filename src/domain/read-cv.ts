import { recognize } from './import'
type Progress = (status: string) => void
export const maxCV = 60000
const asText = (text: string) => {
  const clean = text
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/\u0000/g, '')
    .trim()
  if (!clean || clean.length > maxCV)
    throw Error(
      'No se encontró texto legible o supera los 60.000 caracteres. Pega las secciones por separado.',
    )
  return clean
}

async function readWord(file: File) {
  const { unzipSync } = await import('fflate')
  let total = 0
  const parts = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (entry) => {
      if (!/^word\/(document|header\d+|footer\d+)\.xml$/.test(entry.name)) return false
      total += entry.originalSize
      if (total > 6000000)
        throw Error('El contenido de Word es demasiado grande. Pega el texto por partes.')
      return true
    },
  })
  if (!parts['word/document.xml'])
    throw Error('No encontramos el documento de Word. Prueba con un archivo DOCX o pega el texto.')
  const paragraphs: string[] = []
  const order = (name: string) => (name.includes('header') ? 0 : name.includes('footer') ? 2 : 1)
  for (const name of Object.keys(parts).sort((a, b) => order(a) - order(b))) {
    const xml = new TextDecoder().decode(parts[name])
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error('Documento no compatible.')
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.querySelector('parsererror')) throw Error('Documento no compatible.')
    for (const p of doc.getElementsByTagNameNS('*', 'p')) {
      const text = Array.from(p.getElementsByTagName('*'))
        .filter((n) => n.closest('p') === p || !n.closest('p'))
        .map((n) =>
          n.localName === 't'
            ? n.textContent
            : n.localName === 'tab'
              ? ' '
              : ['br', 'cr'].includes(n.localName)
                ? '\n'
                : '',
        )
        .join('')
        .trim()
      if (text) paragraphs.push(text)
    }
  }
  return paragraphs.join('\n')
}
async function readPdf(file: File, progress: Progress, signal: AbortSignal) {
  const [pdf, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdf.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWasm: false,
    useWorkerFetch: false,
    maxImageSize: 16000000,
    verbosity: 0,
  })
  const pages: string[] = []
  try {
    const document = await task.promise
    if (document.numPages > 15) throw Error('El PDF supera las 15 páginas. Pega el texto por partes.')
    for (let n = 1; n <= document.numPages; n++) {
      signal.throwIfAborted()
      const prefix = 'Página ' + n + ' de ' + document.numPages
      progress(prefix)
      const page = await document.getPage(n)
      const content = await page.getTextContent()
      let line = '',
        y: number | undefined,
        right = 0
      const lines: string[] = []
      for (const token of content.items) {
        if (!('str' in token)) continue
        const [, , , , x, top] = token.transform
        if (line && y !== undefined && Math.abs(top - y) > Math.max(3, token.height * 0.5)) {
          lines.push(line.trim())
          line = ''
        }
        if (line && x - right > 2 && !line.endsWith(' ')) line += ' '
        line += token.str
        y = top
        right = x + token.width
        if (token.hasEOL) {
          lines.push(line.trim())
          line = ''
        }
      }
      lines.push(line.trim())
      let text = lines.join('\n').trim()
      if (text.length < 10) {
        const viewport = page.getViewport({ scale: 1 })
        const scale = Math.min(2.2, 2100 / Math.max(viewport.width, viewport.height))
        const canvas = documentCanvas(viewport.width * scale, viewport.height * scale)
        await page.render({ canvas, viewport: page.getViewport({ scale }) }).promise
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
        if (blob) {
          signal.throwIfAborted()
          text = (
            await recognize(new File([blob], 'pagina.png', { type: 'image/png' }), (s) =>
              progress(prefix + ' · ' + s),
            )
          ).text
        }
      }
      pages.push(text)
      page.cleanup()
    }
    return pages.join('\n\n')
  } finally {
    await task.destroy()
  }
}
function documentCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}
export async function readCV(file: File, progress: Progress, signal: AbortSignal) {
  if (!file.size || file.size > 8 * 1024 * 1024)
    throw Error('Selecciona un archivo de hasta 8 MB con contenido.')
  const ext = file.name.toLowerCase().split('.').pop()
  if (!['pdf', 'docx', 'txt', 'jpg', 'jpeg', 'png', 'webp'].includes(ext ?? ''))
    throw Error(
      'Usa PDF, DOCX, TXT o una imagen. Para un Word antiguo, guárdalo como DOCX o pega el texto.',
    )
  try {
    if (ext === 'pdf') return asText(await readPdf(file, progress, signal))
    if (ext === 'docx') return asText(await readWord(file))
    if (ext === 'txt') return asText(await file.text())
    return asText((await recognize(file, progress)).text)
  } catch (e) {
    if (
      e instanceof Error &&
      /^(El PDF|El contenido|No se encontró|No encontramos|No pudimos|Recorta|Usa una imagen)/.test(
        e.message,
      )
    )
      throw e
    throw Error('No se pudo leer el archivo. Revisa si está protegido o dañado, o pega el texto del CV.')
  }
}
