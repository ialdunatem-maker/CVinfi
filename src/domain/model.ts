import { matrixSchema, semanticSchema } from './review-schema.ts'
import { z } from 'zod'

export const groups = [
  'Experiencia laboral',
  'Formación académica',
  'Competencias técnicas',
  'Competencias conductuales',
  'Certificaciones',
  'Idiomas',
  'Proyectos',
  'Logros cuantificables',
  'Conocimientos en desarrollo',
  'Evidencias profesionales',
] as const
export type Group = (typeof groups)[number]
export const levels = ['Sin especificar', 'Inicial', 'Intermedio', 'Avanzado', 'Nativo'] as const
export const origins = [
  'Sin especificar',
  'Laboral',
  'Proyecto personal',
  'Estudios',
  'Autodidacta',
  'Otra',
] as const
export const practices = [
  'Profesional',
  'Personal',
  'Durante estudios',
  'Solo teoría',
  'En aprendizaje',
  'Sin experiencia',
  'Por confirmar',
] as const
export const projectPractices = ['Por confirmar', 'Personal', 'Durante estudios', 'Profesional'] as const
export const statuses = [
  'Guardada',
  'CV generado',
  'Postulado',
  'Entrevista',
  'Prueba técnica',
  'Oferta recibida',
  'Rechazado',
  'Contratado',
  'Descartado',
] as const
const short = z.string().max(180)
export const interviewSchema = z.object({
  source: z.literal('Entrevista guiada'),
  reference: z.string().trim().min(1).max(420),
  question: z.string().trim().min(1).max(1200),
  text: z.string().trim().min(1).max(600),
  practice: z.enum(['Profesional', 'Personal', 'Durante estudios', 'Solo teoría']),
  confirmed: z.literal(true),
})
export type Interview = z.infer<typeof interviewSchema>
const month = z.union([z.literal(''), z.string().regex(/^\d{4}(?:-(0[1-9]|1[012]))?$/)])
export const itemSchema = z
  .object({
    id: z.uuid(),
    group: z.enum(groups),
    title: short.trim().min(1),
    organization: short,
    start: month,
    end: month,
    current: z.boolean(),
    detail: z.string().max(2500),
    tools: z.string().max(600),
    achievements: z.string().max(1000),
    cvAchievement: z.string().max(600).optional(),
    evidence: z.string().max(600),
    interview: interviewSchema.optional(),
    level: z.enum(levels),
    origin: z.enum(origins),
    practice: z.enum(practices),
    confirmed: z.boolean(),
  })
  .refine(
    (x) =>
      (!isSkill(x.group) && x.group !== groups[6]) || !x.confirmed || x.practice !== 'Por confirmar',
    {
      message: 'Indica el tipo de práctica.',
    },
  )
  .refine((x) => !x.start || !x.end || x.start <= (x.end.length === 4 ? x.end + '-12' : x.end), {
    message: 'El término debe ser posterior o igual al inicio.',
  })
export type Item = z.infer<typeof itemSchema>
export const newItem = (group: Group): Item => ({
  id: crypto.randomUUID(),
  group,
  title: '',
  organization: '',
  start: '',
  end: '',
  current: false,
  detail: '',
  tools: '',
  achievements: '',
  evidence: '',
  level: levels[0],
  origin: 'Sin especificar',
  practice: 'Sin experiencia',
  confirmed: false,
})
export const personalSchema = z.object({
  name: short,
  headline: short,
  city: short,
  phone: z.string().max(40),
  email: z.union([z.literal(''), z.email().max(180)]),
  link: z.string().max(350),
  summary: z.string().max(1500),
})
export const emptyPersonal = {
  name: '',
  headline: '',
  city: '',
  phone: '',
  email: '',
  link: '',
  summary: '',
}
export const profileSchema = personalSchema.extend({ items: z.array(itemSchema) })
export type Profile = z.infer<typeof profileSchema>
export const emptyProfile: Profile = { ...emptyPersonal, items: [] }
export const hasFacts = (p: Profile) => !!(p.summary.trim() || p.items.some(printable))
export const isSkill = (g: Group) => [groups[2], groups[3], groups[5], groups[8]].some((x) => x === g)
// Los proyectos anteriores se guardaban con el valor inicial «Sin experiencia».
export const scopedProject = (i: Item) => i.group === groups[6] && i.practice !== 'Sin experiencia'
export function printable(i: Item) {
  return (
    i.confirmed &&
    i.group !== 'Evidencias profesionales' &&
    (!isSkill(i.group) || (i.practice !== 'Sin experiencia' && i.practice !== 'Por confirmar'))
  )
}
export function progress(p: Profile) {
  return [
    p.name.trim(),
    p.email || p.phone.trim(),
    p.headline.trim(),
    p.summary.trim(),
    ...[groups[0], groups[1], groups[2]].map((g) => p.items.some((i) => i.group === g && printable(i))),
  ].filter(Boolean).length
}
export const MAX = 12000
export const offerSchema = z.object({
  text: z.string().max(MAX),
  company: short,
  role: short,
  url: z.string().max(2048),
  example: z.boolean(),
})
export type Offer = z.infer<typeof offerSchema>
export const blankOffer: Offer = { text: '', company: '', role: '', url: '', example: false }
// La ausencia de contexto corresponde al contrato original de experiencia laboral.
export const writingContextSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('Formación académica') }),
  z.strictObject({
    kind: z.literal('Proyecto'),
    practice: z.enum(['Profesional', 'Personal', 'Durante estudios']),
  }),
  z.strictObject({
    kind: z.literal('Competencia'),
    practice: z.enum(['Profesional', 'Personal', 'Durante estudios', 'Solo teoría', 'En aprendizaje']),
    skill: short.trim().min(1),
  }),
])
export type WritingContext = z.infer<typeof writingContextSchema>
export function sourceLabel(context?: WritingContext) {
  if (!context) return 'Experiencia laboral'
  if (context.kind === 'Formación académica') return context.kind
  if (context.kind === 'Proyecto') return 'Proyecto · ' + context.practice
  return context.skill + ' · ' + context.practice
}
export const sectionSchema = z.object({
  source: z.string(),
  heading: z.string(),
  body: z.string(),
  astra: z
    .object({
      onePage: z.literal(true).optional(),
      design: z.enum(['moderno', 'clasico', 'editorial']).optional(),
      regenerated: z.boolean().optional(),
      usd: z.number().nonnegative(),
      reviewed: z.boolean(),
      sources: z.array(z.object({ id: z.uuid(), title: short, body: z.string() })),
    })
    .optional(),
  proposal: z.string().max(1400).optional(),
  summaryPart: z.literal(true).optional(),
  secondStage: z.object({ source: z.uuid(), title: short, achievement: z.string().max(240) }).optional(),
  targetCompany: short.optional(),
  localAchievement: z.string().max(240).optional(),
  basis: z
    .object({
      title: short,
      detail: z.string().max(1200),
      tools: z.string().max(300),
      context: writingContextSchema.optional(),
    })
    .optional(),
})
export type Section = z.infer<typeof sectionSchema>
export const recordSchema = z.object({
  id: z.uuid(),
  offer: offerSchema,
  date: z.iso.datetime(),
  status: z.enum(statuses),
  result: z.string().max(1000),
  applied: z.boolean(),
  interviewed: z.boolean(),
  responded: z.boolean(),
  document: z.array(sectionSchema),
  original: z.array(sectionSchema),
  demo: z.boolean(),
  matrix: matrixSchema.optional(),
  semantic: semanticSchema.optional(),
  reviewed: z.boolean().optional(),
})
export type Application = z.infer<typeof recordSchema>
export const dataSchema = z.object({
  profile: profileSchema,
  records: z.array(recordSchema),
  draft: offerSchema,
  light: z.boolean(),
})
export type Data = z.infer<typeof dataSchema>
export const initial: Data = { profile: emptyProfile, records: [], draft: blankOffer, light: false }
export const storageKey = 'cvinfi.v1'
export function updateStatus(a: Application, status: Application['status']): Application {
  const stage = statuses.indexOf(status)
  const applied = stage >= 2 && stage <= 7
  return {
    ...a,
    status,
    applied: applied || (stage === 8 && a.applied),
    interviewed: stage === 3 || (stage > 3 && a.interviewed),
    responded: (stage >= 3 && stage <= 7) || (stage === 8 && a.responded),
  }
}
