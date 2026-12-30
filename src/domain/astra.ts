import { compact } from './compact.ts'
import { buildMatrix } from './matrix.ts'
import { possibleDuplicate } from './batch.ts'
import { literalTerms } from './keywords.ts'
import { z } from 'zod'
import { redact } from './ai.ts'
import {
  groups,
  newItem,
  emptyProfile,
  blankOffer,
  isSkill,
  printable,
  practices,
  levels,
  type Profile,
  type Offer,
  type Section,
  type Item,
} from './model.ts'
import { achievementText, affinity, normalize, describe, compose } from './resume.ts'
import type { Matrix } from './review-schema.ts'

const clean = (s: string) => redact(s).replace(/(?:sk-|gsk_|www\.)\S+|[<>\p{Cf}]/giu, '[oculto]')
const text = (n: number) =>
  z
    .string()
    .max(n)
    .refine((s) => clean(s) === s)
const ref = z.string().regex(/^F[1-9]\d*$/)
const fact = z.strictObject({
  ref,
  group: z.enum(groups).exclude(['Evidencias profesionales']),
  title: text(240),
  detail: text(3000),
  tools: text(750),
  practice: z.enum(practices).or(z.literal('')),
  level: z.enum(levels),
  localResults: z.boolean().optional(),
})
export const packet = z
  .strictObject({
    offer: text(13000).refine((s) => s.trim().length >= 20),
    facts: z.array(fact).min(1).max(36),
  })
  .refine((p) => new Set(p.facts.map((f) => f.ref)).size === p.facts.length)
export type Packet = z.infer<typeof packet>
const claim = z.strictObject({ ref: z.string(), text: z.string() })
export const writingSchema = z.strictObject({
  selected: z.array(z.string()),
  summary: z.array(claim),
  details: z.array(claim),
})
export const draft = writingSchema.partial({ selected: true })
export const review = z.strictObject({
  observations: z.string(),
  gaps: z.array(z.string()),
  changes: z.array(z.strictObject({ id: z.string(), replacement: z.string(), reason: z.string() })),
})
export type Draft = z.infer<typeof draft>
export type Review = z.infer<typeof review>
export const bill = z.strictObject({
  input: z.number().int().nonnegative(),
  output: z.number().int().nonnegative(),
  usd: z.number().nonnegative(),
})
export type Bill = z.infer<typeof bill>
export const models = { profile: 'gpt-6.3-astra', write: 'gpt-6.3-astra', review: 'gpt-6.2-sol' }
export const limits = { profile: 650, write: 2300, review: 1800 }
export type Step = keyof typeof models
export function charge(step: Step, input: number, output: number, cached = 0, written = 0, long = 0) {
  if (cached + written > input || long > written) throw Error()
  return (
    ((step === 'review' ? 1 : 4) *
      (2 * (input - cached - written) + 0.1 * cached + 2.5 * (written + long) + 10 * output)) /
    1e6
  )
}
const topics = [
  /\b(seo|catalogo|e-?commerce|marketplaces?|fichas de producto|comercio electronico)\b/,
  /\b(operaciones|logistica|sku|despachos?|pedidos|inventario|abastecimiento|procesos)\b/,
  /\b(ventas|precios|margen|comercial|ingresos|rentabilidad|stock)\b/,
  /\b(campanas|campaigns?|marketing|ads|publicidad|performance|paid media)\b/,
  /\b(crm|automatizacion|automation|hubspot|email|correo electronico|segmentacion|segmentation|journeys?|flujos)\b/,
  /\b(analitica|conversion(?:es)?|embudos?|ga4|google analytics|cro|metricas|metrics|dashboards?|analytics|reporting)\b/,
  /\b(ia|inteligencia artificial|ai|pruebas|qa|testing)\b/,
]
export function shortlist(profile: Profile, offer: Offer, matrix: Matrix) {
  const rank = affinity(offer.text, [offer.role])
  const focus = normalize(offer.role + ' ' + offer.text)
  const ats = literalTerms(focus)
  const concepts = [
    ['customer lifecycle', 'ciclo de vida del cliente'],
    ['customer service', 'atencion al cliente'],
    ['documentation', 'documentacion', 'documente', 'defini los requisitos'],
    ['reporting', 'reportes', 'informes'],
    ['performance', 'rendimiento', 'desempeno'],
    ['segmentation', 'segmentacion'],
    ['email marketing', 'correo electronico', 'email'],
    ['automation', 'automatizacion'],
    ['artificial intelligence', 'inteligencia artificial', 'ai', 'ia'],
    ['click-through', 'ctr'],
    ['testing', 'pruebas'],
    ['english', 'ingles'],
    ['spanish', 'espanol'],
    ['customer', 'customers', 'cliente', 'clientes'],
    ['assets', 'templates', 'piezas graficas', 'plantillas', 'afiches'],
    ['call to action', 'ctas', 'llamado a la accion'],
    ['campaigns', 'campanas'],
    ['google analytics 4', 'ga4'],
    ['ecommerce', 'e-commerce', 'comercio electronico'],
  ]
  const found = (text: string, term: string) =>
    (' ' + text.replace(/[^a-z0-9-]+/g, ' ') + ' ').includes(' ' + term + ' ')
  const requested = concepts.filter((aliases) => aliases.some((term) => found(focus, term)))
  const rows = profile.items
    .filter(
      (i) =>
        printable(i) &&
        !(i.group === groups[6] && ['Por confirmar', 'Sin experiencia'].includes(i.practice)),
    )
    .map((item) => {
      const achievements = achievementText(item)
      const content = [item.title, item.detail, item.tools, achievements].join(' ')
      const { matches } = rank(content)
      const supported = matrix.rows.filter((r) => r.source === item.id && r.state.startsWith('Cumple'))
      const related = topics.filter((t) => t.test(focus) && t.test(normalize(content)))
      const exact = literalTerms(content).filter((t) => ats.includes(normalize(t)))
      const cross = requested.flatMap((aliases) =>
        aliases.filter((t) => found(normalize(content), t)).slice(0, 1),
      )
      const relevance =
        cross.length * 5 +
        exact.length * 4 +
        supported.reduce((v, r) => v + (r.priority === 'obligatorio' ? 18 : 6), 0) +
        related.reduce((v, t) => v + (t.test(normalize(offer.role)) ? 10 : 3), 0) +
        Math.min(10, matches.length) +
        (achievements && matches.length ? 2 : 0)
      const theory = ['Solo teoría', 'En aprendizaje'].includes(item.practice)
      const applied = item.group === groups[0] || item.practice === 'Profesional'
      const evidence = item.detail.trim() && applied && (exact.length || cross.length) ? 8 : 0
      const score = relevance * (theory ? 0.55 : applied ? 1.25 : 1) + evidence
      return {
        item,
        score,
        matches: [...new Set([...supported.map((r) => r.name), ...exact, ...cross, ...matches])],
        related: related.length > 0,
      }
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.item.current) - Number(a.item.current) ||
        (b.item.end || b.item.start).localeCompare(a.item.end || a.item.start) ||
        b.item.start.localeCompare(a.item.start),
    )
  const selected = new Set<string>()
  const chosen: Item[] = []
  const add = (i: Item) => {
    if (selected.size >= 12 || selected.has(i.id) || chosen.some((other) => possibleDuplicate(i, other)))
      return
    chosen.push(i)
    selected.add(i.id)
  }
  for (const g of [groups[0], groups[1], groups[5]]) {
    const first = rows.find((r) => r.item.group === g)
    if (first) add(first.item)
  }
  const relevant = rows.filter((r) => r.related || r.score >= 2)
  // Reserva espacio para evidencia de distintos contextos antes de completar por puntaje.
  for (const g of [groups[0], groups[6], groups[2], groups[4], groups[7]]) {
    const first = relevant.find(
      (r) =>
        r.item.group === g &&
        !selected.has(r.item.id) &&
        !chosen.some((i) => possibleDuplicate(r.item, i)),
    )
    if (first) add(first.item)
  }
  // Conserva hasta tres etapas laborales y prioriza acciones concretas sobre etiquetas sueltas.
  for (const r of relevant.filter((r) => r.item.group === groups[0]).slice(0, 3)) add(r.item)
  for (const r of relevant) {
    if (r.item.group === groups[6] || r.item.group === groups[0]) continue
    if (r.item.detail.trim() || (r.matches.length && r.score >= 18)) add(r.item)
  }
  for (const r of relevant) add(r.item)
  return {
    rows: rows.map((r) => ({ ...r, duplicate: chosen.some((i) => possibleDuplicate(i, r.item)) })),
    selected,
  }
}
export function candidates(list: ReturnType<typeof shortlist>) {
  const ids = new Set(list.selected)
  for (const r of list.rows) {
    if (ids.size >= 36) break
    if (
      !ids.has(r.item.id) &&
      !list.rows.some((other) => ids.has(other.item.id) && possibleDuplicate(r.item, other.item))
    )
      ids.add(r.item.id)
  }
  return ids
}
export function prepare(profile: Profile, offer: Offer, items: Item[]) {
  const titles = new Set(items.map((i) => normalize(i.title)))
  const mask = (s: string) =>
    [
      profile.name,
      ...profile.items
        .filter((i) => !titles.has(normalize(i.organization)) || !isSkill(i.group))
        .map((i) => i.organization),
    ]
      .filter((x) => x.trim().length > 2)
      .reduce(
        (v, x) => v.replace(new RegExp(x.replace(/[.*+?^$}{()|[\]\\]/g, '\\$&'), 'gi'), '[privado]'),
        clean(s),
      )
  return packet.safeParse({
    offer: mask([offer.role, offer.company, offer.text].join('\n')),
    facts: items.map((i, k) => ({
      ref: 'F' + (k + 1),
      title: mask(i.title),
      group: i.group,
      detail: mask(i.detail),
      tools: mask(i.tools),
      level: i.level,
      localResults: !!achievementText(i),
      practice: isSkill(i.group) || i.group === groups[6] ? i.practice : '',
    })),
  })
}
export function blocks(d: Draft) {
  return [
    ...d.summary.map((x, i) => ({ ...x, id: 'S' + i })),
    ...d.details.map((x, i) => ({ ...x, id: 'D' + i })),
  ]
}
function supported(p: Packet, key: string, value: string) {
  const f = p.facts.find((x) => x.ref === key)
  if (
    !f ||
    !value.trim() ||
    value.length > 900 ||
    clean(value) !== value ||
    /\[(oculto|privado|teléfono|correo|enlace)\]/i.test(value)
  )
    return false
  const source = normalize([f.title, f.tools, f.detail, f.level, f.practice].join(' '))
  const numbers = (s: string) =>
    normalize(s)
      .match(/(?<![a-z])\b\d+(?:[.,]\d+)*\s*%?/g)
      ?.map((t) => t.trim()) ?? []
  if (numbers(value.replace(/google analytics 4/gi, 'GA4')).some((n) => !numbers(source).includes(n)))
    return false
  const restricted =
    /\b(?:vtex|multivende|google tag manager|looker studio|iso 9001|salesforce marketing cloud|crm|seo|sem|a\/b|javascript|sap|jira|wordpress|google sheets|ingles avanzado|ingles nativo|office|canva|photoshop|adobe|certificacion)\b/g
  if (
    normalize(value)
      .match(restricted)
      ?.some((t) => !source.includes(t))
  )
    return false
  if (
    ['Solo teoría', 'En aprendizaje', 'Durante estudios', 'Personal'].includes(f.practice) &&
    !/\b(teori\w*|conocimientos?|estudi\w*|aprend\w*|academi\w*|personal|formacion|curso)\b/.test(
      normalize(value),
    )
  )
    return false
  const terms =
    normalize(value).match(
      /\b(?:excel|sql|python|salesforce|hubspot|pardot|mailchimp|shopify|tableau|power bi|google ads|meta ads|google analytics 4|ga4|google search console|html|gdpr|certificado|avanzado|experto|nativo|intermedio)\b|\d+(?:[.,]\d+)*\s*%?/g,
    ) ?? []
  if (
    terms.some(
      (t) =>
        !source.includes(t.trim()) &&
        !(t === 'ga4' && source.includes('google analytics 4')) &&
        !(t === 'google analytics 4' && source.includes('ga4')),
    )
  )
    return false
  if (
    f.practice &&
    f.practice !== 'Profesional' &&
    /experiencia (laboral|profesional)|dominio profesional/i.test(value)
  )
    return false
  return true
}
export function checkDraft(p: Packet, raw: unknown) {
  const d = draft.parse(raw)
  const chosen = d.selected ?? p.facts.map((f) => f.ref)
  if (
    !chosen.length ||
    chosen.length > 12 ||
    new Set(chosen).size !== chosen.length ||
    chosen.some((k) => !p.facts.some((f) => f.ref === k)) ||
    blocks(d).some((b) => !chosen.includes(b.ref))
  )
    throw Error()
  if (
    !d.summary.length ||
    d.summary.length > 4 ||
    d.details.length > p.facts.length ||
    new Set(d.details.map((x) => x.ref)).size !== d.details.length ||
    blocks(d).some((x) => !supported(p, x.ref, x.text))
  )
    throw Error()
  for (const x of d.details) {
    const f = p.facts.find((y) => y.ref === x.ref)!
    if (!f.detail.trim() || !([groups[0], groups[6]] as string[]).includes(f.group)) throw Error()
    const figures = (s: string) =>
      s
        .match(/\b\d+(?:[.,]\d+)*\s*%?/g)
        ?.map((x) => x.trim())
        .join('|') ?? ''
    if (figures(f.detail) !== figures(x.text)) throw Error()
  }
  return d
}
// Validar cada frase por separado permite rescatar un borrador sin publicar afirmaciones dudosas.
export function checkedWriting(p: Packet, raw: unknown) {
  const parsed = draft.parse(raw)
  if (parsed.summary.length > 4 || parsed.summary.some((b) => !p.facts.some((f) => f.ref === b.ref)))
    throw Error()
  const summary = parsed.summary.filter((b) => supported(p, b.ref, b.text))
  const result = checkDraft(p, { ...parsed, summary })
  return { result, discarded: parsed.summary.length - summary.length }
}
export function checkReview(p: Packet, d: Draft, raw: unknown) {
  const r = review.parse(raw)
  if (
    r.observations.length > 1800 ||
    r.gaps.length > 15 ||
    r.gaps.some((g) => g.length > 500) ||
    r.changes.length > 8 ||
    new Set(r.changes.map((x) => x.id)).size !== r.changes.length
  )
    throw Error()
  for (const c of r.changes) {
    const b = blocks(d).find((x) => x.id === c.id)
    if (!b || !c.reason.trim() || c.reason.length > 650 || !supported(p, b.ref, c.replacement))
      throw Error()
  }
  const updated = blocks(d).map((b) => ({
    ...b,
    text: r.changes.find((c) => c.id === b.id)?.replacement ?? b.text,
  }))
  checkDraft(p, {
    selected: d.selected,
    summary: updated.filter((x) => x.id.startsWith('S')).map(({ ref, text }) => ({ ref, text })),
    details: updated.filter((x) => x.id.startsWith('D')).map(({ ref, text }) => ({ ref, text })),
  })
  return r
}
export function assemble(
  profile: Profile,
  offer: Offer,
  items: Item[],
  d: Draft,
  edits: Map<string, string>,
  usd: number,
  reviewed: boolean,
  originals: ReadonlySet<string> = new Set(),
) {
  const doc: Section[] = [compose({ ...profile, items: [] }, offer)[0]]
  const lines = blocks(d)
  const content = (x: (typeof lines)[number]) => edits.get(x.id) ?? x.text
  const source = (i: Item) => ({
    id: i.id,
    title: i.title,
    body: describe({ ...i, interview: undefined }),
  })
  const summary = lines.filter((x) => x.id.startsWith('S'))
  doc.push({
    heading: 'Perfil profesional',
    source: 'Astra',
    body: summary.map(content).join(' '),
    astra: { usd, reviewed, sources: summary.map((x) => source(items[Number(x.ref.slice(1)) - 1])) },
  })
  const used = new Set<string>()
  const rank = affinity(offer.text, [offer.role])
  const order = [...new Set(items.map((i) => i.group))].sort(
    (a, b) =>
      Number(b === groups[0]) - Number(a === groups[0]) ||
      Number(a === groups[5]) - Number(b === groups[5]),
  )
  // Dentro de cada sección se conserva el orden de afinidad con que se asignaron las referencias.
  for (const [k, item] of [...items.entries()].sort(
    (a, b) => order.indexOf(a[1].group) - order.indexOf(b[1].group),
  )) {
    if (d.selected && !d.selected.includes('F' + (k + 1))) continue
    const line = lines.find((x) => x.id.startsWith('D') && x.ref === 'F' + (k + 1))
    const detail = line && !originals.has(line.ref) ? content(line) : item.detail
    const heading = used.has(item.group) ? '' : item.group
    const lead =
      heading === groups[0]
        ? achievementText(item)
            .split('\n')
            .map((text) => ({ text: text.trim(), score: rank(text).score }))
            .filter(({ score }) => score > 0 || item.cvAchievement?.trim())
            .sort((a, b) => b.score - a.score)[0]?.text
        : undefined
    used.add(item.group)
    doc.push({
      heading,
      source: item.id,
      body: describe({ ...item, detail }, lead),
      astra: { usd, reviewed, sources: [source(item)] },
    })
  }
  return doc
}

// Reconstruye la página con los únicos campos autorizados, nunca con el perfil privado.
export function reviewPage(p: Packet, d: Draft) {
  const items = p.facts.map((f) => ({
    ...newItem(f.group),
    id: f.ref,
    title: f.title,
    detail: f.detail,
    tools: f.tools,
    practice: f.practice || ('Sin experiencia' as const),
    level: f.level,
    confirmed: true,
    achievements: f.localResults ? '[logros reservados]' : '',
  }))
  const profile = { ...emptyProfile, items }
  const offer = { ...blankOffer, text: p.offer }
  const doc = compact(
    assemble(profile, offer, items, d, new Map(), 0, false),
    items,
    offer,
    buildMatrix(profile, offer.text),
  )
  return doc.slice(1).map(({ heading, body, source }) => ({ heading, body, source }))
}

export const profileReply = z.strictObject({ summary: z.array(claim) })
export function profilePacket(p: Packet, d: Draft) {
  const checked = checkDraft(p, d)
  return packet.parse({
    ...p,
    facts: p.facts.filter((f) => !checked.selected || checked.selected.includes(f.ref)),
  })
}
export function checkProfile(p: Packet, raw: unknown) {
  const result = profileReply.parse(raw)
  if (
    p.facts.length > 12 ||
    result.summary.length > 3 ||
    result.summary
      .map((x) => x.text)
      .join(' ')
      .split(/\s+/).length > 65
  )
    throw Error()
  checkDraft(p, { ...result, details: [] })
  return result
}
export function changeProfile(doc: Section[], items: Item[], summary: Draft['summary']) {
  const basis = doc[1]?.astra
  if (!basis) throw Error()
  const sources = summary.map((b) => {
    const i = items[Number(b.ref.slice(1)) - 1]
    if (!i || !doc.some((s) => s.source === i.id)) throw Error()
    return { id: i.id, title: i.title, body: describe({ ...i, interview: undefined }) }
  })
  const rest = doc.slice(doc[1].source === 'Astra' ? 2 : 1)
  return [
    doc[0],
    {
      heading: 'Perfil profesional',
      source: 'Astra',
      body: summary.map((b) => b.text).join(' '),
      astra: { ...basis, regenerated: true, sources },
    },
    ...rest,
  ]
}
