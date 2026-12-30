import { z } from 'zod'
import { shareable } from './ai.ts'
import { semanticSchema } from './review-schema.ts'
import { writingContextSchema, type Section } from './model.ts'

const plain = (max: number) => z.string().trim().max(max).refine(shareable)
export const auditInput = z
  .strictObject({
    blocks: z
      .array(
        z.strictObject({
          ref: z.string().regex(/^B[1-6]$/),
          context: writingContextSchema
            .refine((c) => c.kind !== 'Competencia' || shareable(c.skill))
            .optional(),
          source: plain(1200),
          tools: plain(300),
          claim: plain(1400),
        }),
      )
      .min(1)
      .max(6),
  })
  .refine(({ blocks }) => blocks.every((b, i) => b.ref === 'B' + (i + 1) && b.source && b.claim))
export type AuditInput = z.infer<typeof auditInput>
export function hasClaim(s: Section) {
  if (!s.basis || !s.proposal) return false
  const claim = s.targetCompany
    ? s.proposal.replace('Puedo aportar mi ', () => 'Puedo aportar a ' + s.targetCompany + ' mi ')
    : s.proposal
  return s.body.includes(claim)
}
export function auditBlocks(original: Section[]) {
  return original.filter(hasClaim).map((s, i) => ({
    ref: 'B' + (i + 1),
    source: s.basis!.detail,
    tools: s.basis!.tools,
    ...(s.basis!.context && { context: s.basis!.context }),
    claim: s.proposal!,
  }))
}
export function verifySemantic(raw: unknown, request: AuditInput) {
  const { checks } = semanticSchema.parse(raw)
  if (checks.length !== request.blocks.length) throw Error('Revisión incompleta')
  return {
    checks: request.blocks.map((b) => {
      const check = checks.find((c) => c.ref === b.ref)
      if (
        !check ||
        !check.quote.trim() ||
        !b.source.includes(check.quote) ||
        !check.comment.trim() ||
        check.comment.length > 500
      )
        throw Error('Revisión sin cita de respaldo')
      return check
    }),
  }
}
