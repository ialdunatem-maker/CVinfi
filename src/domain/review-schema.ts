import { z } from 'zod'
export const priorities = ['obligatorio', 'función', 'deseable', 'sin especificar'] as const
export const states = ['Cumple', 'Cumple parcialmente', 'No cumple', 'Pendiente de confirmar'] as const
const weight = z.number().int().min(1).max(5)
export const matrixSchema = z.object({
  weights: z.object({
    obligatorio: weight,
    función: weight,
    deseable: weight,
    'sin especificar': weight,
  }),
  rows: z.array(
    z.object({
      name: z.string(),
      priority: z.enum(priorities),
      evidence: z.string(),
      state: z.enum(states),
      reason: z.string(),
      source: z.string(),
      excerpt: z.string(),
      title: z.string(),
    }),
  ),
})
export type Matrix = z.infer<typeof matrixSchema>
export type Row = Matrix['rows'][number]
export const semanticSchema = z.strictObject({
  checks: z.array(
    z.strictObject({
      ref: z.string(),
      verdict: z.enum(['respaldado', 'revisar']),
      quote: z.string(),
      comment: z.string(),
    }),
  ),
})
export type Semantic = z.infer<typeof semanticSchema>
