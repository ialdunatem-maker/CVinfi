import { reconcile } from './requirements.ts'
import { z } from 'zod'
import { MAX } from './model.ts'
export const MODEL = 'openai/gpt-oss-120b'
export const checked = z.strictObject({
  model: z.literal(MODEL),
  verified: z.literal(true),
  session: z
    .string()
    .regex(/^win_[a-f0-9]{64}$/)
    .optional(),
})
export const input = z.strictObject({ text: z.string().trim().min(20).max(MAX) })
export const analysis = z.strictObject({
  company: z.string(),
  role: z.string(),
  industry: z.string(),
  objective: z.string(),
  responsibilities: z.array(z.string()),
  requirements: z.array(
    z.strictObject({
      name: z.string(),
      priority: z.enum(['obligatorio', 'deseable', 'sin especificar']),
      evidence: z.string(),
    }),
  ),
  tools: z.array(z.string()),
  experience: z.string(),
  technical: z.array(z.string()),
  behavioral: z.array(z.string()),
  keywords: z.array(z.string()),
})
export type Analysis = z.infer<typeof analysis>
export function verifyAnalysis(value: unknown, text: string, supplement = true) {
  const data = analysis.parse(value)
  if (supplement) {
    // Una cita reconstruida nunca se muestra. Se sustituye solo por una frase
    // explícita de la oferta que mencione exactamente ese requisito una vez.
    const explicit = reconcile([], text)
    for (const r of data.requirements) {
      if (text.includes(r.evidence) || !r.name.trim()) continue
      const hits = [
        ...new Set(
          explicit
            .filter((x) => x.evidence.toLowerCase().includes(r.name.toLowerCase()))
            .map((x) => x.evidence),
        ),
      ]
      if (hits.length === 1 && text.toLowerCase().split(r.name.toLowerCase()).length === 2)
        r.evidence = hits[0]
    }
  }
  if (data.requirements.some((r) => !r.evidence.trim() || !text.includes(r.evidence)))
    throw new Error('Sin cita verificable')
  return supplement ? { ...data, requirements: reconcile(data.requirements, text) } : data
}
export function redact(text: string) {
  return text
    .replace(/[^\s@]+@[^\s@]+/g, '[correo]')
    .replace(/\+?\d[\d ().-]{7,}\d/g, '[teléfono]')
    .replace(/https?:\/\/\S+/gi, '[enlace]')
}
export function shareable(text: string) {
  return redact(text) === text && !/gsk_|https?:|www\.|@|\b\d|[%$]|[\p{Cf}<>]/iu.test(text)
}
