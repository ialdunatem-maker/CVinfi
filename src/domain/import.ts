import { z } from 'zod'
import { MAX } from './model'
export function safeUrl(raw: string) {
  const url = new URL(raw)
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    throw Error('Usa una URL pública HTTPS.')
  return url
}
export function leverTarget(raw: string) {
  const u = safeUrl(raw)
  const m = u.pathname.match(/^\/([\w-]{1,100})\/([0-9a-f-]{36})\/?$/i)
  if (u.hostname !== 'jobs.lever.co' || !m) return null
  return 'https://api.lever.co/v0/postings/' + m[1] + '/' + m[2] + '?mode=json'
}
export async function readLink(raw: string) {
  const target = leverTarget(raw)
  if (!target)
    throw Error('Este sitio requiere texto o captura. Conservaremos el enlace como referencia.')
  const reply = await fetch(target, {
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(10000),
  })
  if (!reply.ok) throw Error()
  const data = z
    .object({
      text: z.string().max(180),
      descriptionPlain: z.string(),
      lists: z.array(z.object({ text: z.string(), content: z.string() })).optional(),
      additionalPlain: z.string().optional(),
    })
    .parse(await reply.json())
  return {
    role: data.text,
    text: [
      data.text,
      data.descriptionPlain,
      ...(data.lists ?? []).map((l) => l.text + '\n' + l.content.replace(/<[^>]*>/g, ' ')),
      data.additionalPlain,
    ]
      .filter(Boolean)
      .join('\n\n'),
  }
}
export async function recognize(file: File, progress: (s: string) => void) {
  if (file.size > 8 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw Error('Usa una imagen PNG, JPG o WebP de hasta 8 MB.')
  const bitmap = await createImageBitmap(file)
  const pixels = bitmap.width * bitmap.height
  bitmap.close()
  if (pixels > 16000000) throw Error('Recorta la imagen a menos de 16 megapíxeles.')
  const { createWorker } = await import('tesseract.js')
  const path = location.origin + '/ocr'
  const worker = await createWorker('spa', 1, {
    workerPath: path + '/worker.min.js',
    corePath: path,
    langPath: path,
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === 'recognizing text')
        progress('Leyendo captura · ' + Math.round(m.progress * 100) + ' %')
    },
  })
  try {
    const { data } = await worker.recognize(file)
    if (!data.text.trim()) throw Error('No pudimos leer el texto. Prueba con una captura más nítida.')
    if (data.text.length > MAX) throw Error('El texto supera el máximo. Recorta la captura.')
    return { text: data.text.trim(), role: '' }
  } finally {
    await worker.terminate()
  }
}
