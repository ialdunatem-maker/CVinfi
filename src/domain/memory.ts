import { z } from 'zod'
import {
  groups,
  isSkill,
  itemSchema,
  levels,
  newItem,
  origins,
  practices,
  projectPractices,
  type Item,
} from './model.ts'
import { normalize } from './resume.ts'

export const memoryLimit = 1024 * 1024
const text = (max: number) => z.string().trim().min(1).max(max)
const common = {
  titulo: text(180),
  detalle: text(2500),
  fuente: text(560),
}
const period = {
  ...common,
  institucion: text(180).optional(),
  inicio: itemSchema.shape.start.optional(),
  fin: itemSchema.shape.end.optional(),
  enCurso: z.boolean().optional(),
}
const work = {
  ...period,
  herramientas: text(600).optional(),
  logros: text(1000).optional(),
}
const categories = {
  tecnica: groups[2],
  conductual: groups[3],
  idioma: groups[5],
  'en desarrollo': groups[8],
}
const entry = z.discriminatedUnion('tipo', [
  z.strictObject({
    ...work,
    tipo: z.literal('proyecto'),
    practica: z.enum(projectPractices).optional(),
  }),
  z.strictObject({ ...work, tipo: z.literal('experiencia') }),
  z.strictObject({ ...period, tipo: z.literal('estudio') }),
  z.strictObject({ ...period, tipo: z.literal('certificacion') }),
  z.strictObject({
    ...common,
    tipo: z.literal('competencia'),
    clase: z.enum(['tecnica', 'conductual', 'idioma', 'en desarrollo']),
    contexto: text(180).optional(),
    origen: z.enum(origins).optional(),
    practica: z.enum(practices).optional(),
    nivel: z.enum(levels).optional(),
  }),
])
const memory = z.strictObject({ version: z.literal(1), antecedentes: z.array(entry).min(1).max(120) })

function convert(row: z.infer<typeof entry>, index: number): Item {
  const fields = { title: row.titulo, detail: row.detalle, evidence: 'Memoria CVinfi · ' + row.fuente }
  if (row.tipo === 'competencia') {
    return {
      ...newItem(categories[row.clase]),
      ...fields,
      practice: row.practica ?? 'Por confirmar',
      organization: row.contexto ?? '',
      level: row.nivel ?? 'Sin especificar',
      origin: row.origen ?? 'Sin especificar',
    }
  }
  const group = {
    proyecto: groups[6],
    estudio: groups[1],
    experiencia: groups[0],
    certificacion: groups[4],
  }[row.tipo]
  const item: Item = {
    ...newItem(group),
    ...fields,
    organization: row.institucion ?? '',
    start: row.inicio ?? '',
    end: row.fin ?? '',
    current: row.enCurso ?? false,
  }
  if (row.tipo === 'proyecto' || row.tipo === 'experiencia') {
    item.tools = row.herramientas ?? ''
    item.achievements = row.logros ?? ''
  }
  if (row.tipo === 'proyecto') item.practice = row.practica ?? 'Por confirmar'
  if ((item.end && item.current) || !itemSchema.safeParse(item).success)
    throw Error(
      'Ficha ' + (index + 1) + '. Revisa el orden de las fechas. Si está en curso, omite el fin.',
    )
  return item
}

export function parseMemory(raw: string) {
  if (new TextEncoder().encode(raw).length > memoryLimit)
    throw Error('Divide la memoria en archivos de hasta 1 MB.')
  let value: unknown
  try {
    value = JSON.parse(raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1'))
  } catch {
    throw Error(
      'No se pudo leer el JSON. Pega solo el contenido del archivo o pídele al chat que corrija el formato.',
    )
  }
  const result = memory.safeParse(value)
  if (!result.success) {
    const issue = result.error.issues[0]
    const [, index, field] = issue.path
    if (typeof index !== 'number')
      throw Error(
        'Usa la versión 1 de Memoria CVinfi con 1 a 120 antecedentes. Revisa el ejemplo descargable.',
      )
    const problem =
      issue.code === 'unrecognized_keys'
        ? 'Quita los campos no admitidos para este tipo de ficha.'
        : 'Revisa el campo «' + String(field ?? 'tipo') + '» y su valor según las instrucciones.'
    throw Error('Ficha ' + (index + 1) + '. ' + problem)
  }
  return result.data.antecedentes.map(convert)
}

const key = (s: string) => normalize(s).trim().replace(/\s+/g, ' ')

export function linkedSkills(item: Item, items: Item[]) {
  if (isSkill(item.group) || !item.title.trim()) return []
  return items.filter((skill) => isSkill(skill.group) && key(skill.organization) === key(item.title))
}

export function conflictingPractice(skill: Item, items: Item[]) {
  if (!isSkill(skill.group) || skill.practice !== 'Profesional' || !skill.organization.trim())
    return false
  const sources = items.filter((i) => i.group === groups[6] && key(i.title) === key(skill.organization))
  return (
    sources.length > 0 &&
    sources.every((i) => i.practice === 'Personal' || i.practice === 'Durante estudios')
  )
}

// Un chat puede omitir fechas o contexto que sí existen en el perfil.
export function overlaps(a: Item, b: Item) {
  const compatible = (x: string, y: string) => !x || !y || key(x) === key(y)
  return (
    a.group === b.group &&
    key(a.title) === key(b.title) &&
    compatible(a.organization, b.organization) &&
    compatible(a.start, b.start) &&
    compatible(a.end, b.end)
  )
}
