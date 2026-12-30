import { reconcile } from './requirements.ts'
import { z } from 'zod'
import { input, shareable } from './ai.ts'
import { groups, isSkill, printable, writingContextSchema, type Profile, type Section } from './model.ts'
import { affinity } from './resume.ts'
import { conflictingPractice } from './memory.ts'

// Una referencia efímera por ficha. Los identificadores del perfil quedan en el navegador.
const jobSchema = z.strictObject({
  ref: z.string().regex(/^E[1-9]\d{0,5}$/),
  detail: z.string().trim().min(10).max(1200),
  tools: z.string().max(300),
  context: writingContextSchema.optional(),
})
export type Job = z.infer<typeof jobSchema>
const skillName = (job: Job) => (job.context?.kind === 'Competencia' ? job.context.skill : '')
const visibleTerms = (job: Job) => [skillName(job), job.detail, job.tools].join(' ')
function eligible(job: Job) {
  const text = [job.detail, job.tools, skillName(job)].join(' ')
  if (!shareable(text) || /\b(?:sin|no|nunca)\b/i.test(text)) return false
  if (job.context && job.context.kind !== 'Proyecto' && job.tools) return false
  return (
    !!job.context ||
    !/\b(?:solo|teor[ií]a|te[oó]ric[oa]s?|aprendiendo|estudiando|curso|estudios|simulaci[oó]n)\b/i.test(
      text,
    )
  )
}
export const writingInput = z
  .strictObject({
    text: input.shape.text,
    jobs: z.array(jobSchema).min(1).max(3),
  })
  .refine(({ jobs }) => jobs.every(eligible) && new Set(jobs.map((j) => j.ref)).size === jobs.length)
export type WritingInput = z.infer<typeof writingInput>
export function candidates(profile: Profile, base: Section[], text = '') {
  const rank = affinity(text)
  const confirmedProjects = profile.items.filter(
    (i) =>
      i.group === groups[6] &&
      i.confirmed &&
      i.practice !== 'Sin experiencia' &&
      i.practice !== 'Por confirmar',
  )
  return base
    .flatMap((section) => {
      const item = profile.items.find((i) => i.id === section.source)
      if (!item || !printable(item)) return []
      let context
      if (item.group === groups[1]) context = { kind: 'Formación académica' }
      else if (item.group === groups[6]) context = { kind: 'Proyecto', practice: item.practice }
      else if (isSkill(item.group)) {
        if (
          conflictingPractice(item, confirmedProjects) ||
          (item.group === groups[8] && item.practice === 'Profesional')
        )
          return []
        context = { kind: 'Competencia', skill: item.title, practice: item.practice }
      } else if (item.group !== groups[0]) return []
      const job = jobSchema.safeParse({
        ref: 'E1',
        detail: item.detail,
        tools: item.group === groups[0] || item.group === groups[6] ? item.tools.trim() : '',
        ...(context && { context }),
      })
      if (!job.success || !eligible(job.data)) return []
      const match = rank(visibleTerms(job.data))
      return [{ source: item.id, title: item.title, job: job.data, ...match }]
    })
    .sort(
      (a, b) =>
        Number(!b.job.context && b.relevant) - Number(!a.job.context && a.relevant) || b.score - a.score,
    )
    .map((entry, index) => ({ ...entry, job: { ...entry.job, ref: 'E' + (index + 1) } }))
}

// El esquema de salida de Groq usa solo campos obligatorios y objetos cerrados.
const proposal = z.strictObject({ ref: z.string(), text: z.string() })
export const writing = z.strictObject({ summary: proposal, experiences: z.array(proposal) })
export const mixedWriting = writing.extend({ summary: z.array(proposal) })
export type Proposal = z.infer<typeof proposal>
export type Writing = z.infer<typeof writing> | z.infer<typeof mixedWriting>
const words = (s: string): string[] =>
  s.toLowerCase().match(/[\p{L}\d]+(?:[.+#/-][\p{L}\d]+)*[+#]*/gu) ?? []
const connectors = new Set(
  words(
    'a al ante con de del desde durante e el en entre la las lo los mi mis para por que se su sus un una unos unas y además también así como junto tanto sobre mediante partir',
  ),
)
const neutral = new Set(
  words(
    'experiencia profesional laboral tengo cuento he trabajado trabajo me enfoqué enfoque centrado centrada foco tareas funciones incluye incluyen mi trayectoria abarca vinculadas vinculados orientada orientado relacionadas relacionados combina combino',
  ),
)
const forms = [
  'analicé análisis analizar',
  'coordiné coordinación coordinar',
  'preparé preparación preparar',
  'realicé realización realizar',
  'elaboré elaboración elaborar',
  'gestioné gestión gestionar',
  'desarrollé desarrollo desarrollar',
  'administré administración administrar',
  'diseñé diseño diseñar',
  'implementé implementación implementar',
  'apoyé apoyo apoyar',
  'participé participación participar',
  'actualicé actualización actualizar',
  'evalué evaluación evaluar',
  'organicé organización organizar',
  'revisé revisión revisar',
].map(words)
// Equivalencias acotadas. No elevan una función de apoyo a una de dirección.
const equivalents = [
  ['preparé', 'elaboré'],
  ['preparación', 'elaboración'],
  ['realicé', 'efectué'],
  ['revisé', 'examiné'],
]
function canonical(text: string) {
  return words(
    text
      .toLowerCase()
      .replace(/\b(?:a partir de|sobre la base de|con base en|basad[ao]s? en)\b/g, 'basado')
      .replace(/\b(?:realicé|efectué) (?:tareas|funciones) de\b/g, 'trabajé en'),
  ).map((token) => equivalents.find((group) => group.includes(token))?.[0] ?? token)
}
function leadJob({ jobs, text }: WritingInput) {
  const rank = affinity(text)
  return jobs
    .filter((j) => !j.context)
    .map((job) => ({ job, ...rank(visibleTerms(job)) }))
    .filter((row) => row.relevant)
    .sort((a, b) => b.score - a.score)[0]?.job.ref
}
// Solo sugerir la forma nominal para verbos que tienen objeto directo.
// La respuesta se contrasta con la oración original, no con la sugerencia.
export function subjectFor(line: string) {
  const subject = line
    .replace(/[.!?]$/, '')
    .replace(/^(?:(?:realicé|efectué) (?:tareas|funciones) de|trabajé en) /i, '')
  const verb = forms.find((group) => subject.toLowerCase().startsWith(group[0] + ' '))
  if (!verb || ['apoyé', 'participé', 'realicé'].includes(verb[0])) return subject
  const object = subject.slice(verb[0].length + 1)
  if (/^(?:con|en|a|para|sobre|de|durante)\s/i.test(object)) return subject
  return verb[1] + ' ' + (/^el /i.test(object) ? 'del ' + object.slice(3) : 'de ' + object)
}
// La segunda consulta no necesita el aviso completo ni las habilidades ajenas al perfil.
export function writingContext({ text, jobs }: WritingInput) {
  const source = new Set(jobs.flatMap((job) => words([job.detail, job.tools, skillName(job)].join(' '))))
  const required = reconcile([], text)
    .filter((r) => r.priority === 'obligatorio')
    .flatMap((r) => words(r.name))
  const focus = [...new Set([...required, ...words(text)])].filter(
    (w) => source.has(w) && !connectors.has(w) && !neutral.has(w),
  )
  const lead = leadJob({ text, jobs })
  const main = jobs.find((job) => job.ref === lead)
  // Una segunda función solo si pertenece al mismo empleo y coincide con el aviso.
  const lines = main ? sentences(main.detail) : []
  const topic =
    focus.map((term) => lines.find((line) => words(line).includes(term))).find(Boolean) ?? lines[0]
  const second = lines.find((line) => line !== topic && words(line).some((w) => focus.includes(w)))
  const complement = second && subjectFor(second)
  return {
    focus,
    jobs,
    ...(lead && {
      lead,
      topic,
      subject: subjectFor(topic),
      ...(complement && complement.length + topic.length < 310 && { complement }),
    }),
  }
}

// La IA elige el enfoque. Cada función conserva juntos su acción, objeto y alcance.
export function composedProfile(text: string, subject: string, complement?: string) {
  const clean = (s: string) => s.trim().toLowerCase().replace(/\.$/, '').replace(/\s+/g, ' ')
  const body = clean(text)
  const first = clean(subject)
  if (!first) return false
  const opening =
    /^(?:profesional con experiencia en |mi experiencia (?:combina |abarca |incluye |se centra en )|mi trayectoria (?:combina |abarca |incluye )|cuento con experiencia en |tengo experiencia en |experiencia en |combino |he trabajado en |puedo aportar mi experiencia en )/
  const rest = body.replace(opening, '')
  if (rest === body) return false
  if (rest === first) return true
  if (!complement) return false
  const second = clean(complement)
  return [
    ', ',
    ' y ',
    ' y en ',
    ' con ',
    ', además de ',
    ', junto con ',
    ' y la ',
    ' con la ',
    ' y el ',
    ' con el ',
  ].some((join) =>
    [first + join + second, second + join + first].some((pair) =>
      [pair, 'el ' + pair, 'la ' + pair].includes(rest),
    ),
  )
}
function grounded(text: string, source: string, summary: boolean) {
  const original = canonical(source)
  const allowed = new Set(original)
  if (summary) {
    allowed.add('uso')
    if (original.includes('digital')) allowed.add('digitales')
    if (original.includes('digitales')) allowed.add('digital')
  }
  if (summary)
    for (const group of forms) if (original.includes(group[0])) group.forEach((w) => allowed.add(w))
  const tokens = canonical(summary ? text.replace(/^Puedo aportar mi experiencia en /i, '') : text)
  if (!text.trim() || text.length > (summary ? 450 : 1400) || /[\r\n]/.test(text) || !shareable(text))
    return false
  if (tokens.some((t) => !allowed.has(t) && !connectors.has(t) && !neutral.has(t))) return false
  if (!tokens.some((t) => original.includes(t) && !connectors.has(t) && !neutral.has(t))) return false
  if (summary) return true
  // La reformulación debe conservar los términos sustantivos y la acción original.
  return original.every((w) => connectors.has(w) || neutral.has(w) || tokens.includes(w))
}
// Las prácticas y los estudios solo admiten oraciones completas de su propia ficha.
function sentences(text: string) {
  return text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((line) => line.trim().replace(/([^.!?])$/u, '$1.'))
}
function faithfulExcerpt(text: string, detail: string, summary: boolean) {
  const original = sentences(detail)
  if (summary) return text.length <= 450 && /\p{L}/u.test(text) && original.includes(text)
  const next = sentences(text)
  original.sort()
  return (
    text.length <= 1400 &&
    next.length === original.length &&
    next.sort().every((line, i) => line === original[i])
  )
}
export function verifyWriting(value: unknown, request: WritingInput): Writing {
  const data = request.jobs.some((j) => j.context) ? mixedWriting.parse(value) : writing.parse(value)
  const { lead, subject, complement, topic } = writingContext(request)
  const refs = new Set<string>()
  const check = (part: Proposal, summary: boolean) => {
    const job = request.jobs.find((j) => j.ref === part.ref)
    if (!job || refs.has(part.ref)) throw Error('Fuente no válida')
    refs.add(part.ref)
    part.text = part.text.trim().replace(/([^.!?])$/u, '$1.')
    if (summary && lead && part.ref !== lead) throw Error('Cambió el empleo prioritario')
    if (job.context) {
      if (!faithfulExcerpt(part.text, job.detail, summary)) throw Error('Cambió el alcance de la ficha')
      return
    }
    if (summary && lead) {
      if (
        !subject ||
        part.text.length > 450 ||
        !shareable(part.text) ||
        (part.text !== topic && !composedProfile(part.text, subject, complement))
      )
        throw Error('El resumen debe conservar las funciones del empleo prioritario')
      return
    }
    if (!summary && lead) {
      const actions = (t: string) =>
        sentences(t)
          .map((line) => canonical(line.replace(/^También /i, '')).join(' '))
          .sort()
      const original = actions(job.detail)
      const proposed = actions(part.text)
      if (original.length !== proposed.length || proposed.some((line, i) => line !== original[i]))
        throw Error('Cambió una acción o su contexto')
    }
    const basis = summary ? job.detail + ' ' + job.tools : job.detail
    if (!grounded(part.text, basis, summary)) throw Error('La redacción requiere revisión')
  }
  const summary = Array.isArray(data.summary) ? data.summary : [data.summary]
  if (
    !summary.length ||
    summary.length > request.jobs.length ||
    data.experiences.length !== request.jobs.length
  )
    throw Error('Revisa el resumen')
  summary.forEach((p) => check(p, true))
  if (summary.map((s) => s.text).join(' ').length > 450) throw Error('Resumen demasiado largo')
  if (lead && summary.length !== 1) throw Error('Revisa la fuente del perfil')
  refs.clear()
  data.experiences.forEach((p) => check(p, false))
  return data
}
