import { groups, sourceLabel, type Item, type Profile, type Section } from './model'
import { describe, normalize } from './resume'
import { subjectFor, type candidates, type Writing } from './writing'

export const keepSummary = (text: string) => /\b\d|[%$]/.test(text)
type Options = { career?: boolean; promote?: boolean; compact?: boolean; company?: string }
export function targetName(name: string) {
  const clean = name.trim()
  return /^[\p{L}\p{N}][\p{L}\p{N} &.'()-]{0,69}$/u.test(clean) ? clean : ''
}
const lowerInitial = (s: string) => (/^\p{Lu}\p{Ll}/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s)
function personalize(
  section: Section,
  company: string,
  doc: Section[],
  other?: ReturnType<typeof otherStage>,
) {
  const target = targetName(company)
  const { basis, proposal, localAchievement } = section
  if (!target || !basis || basis.context || !proposal) return section
  const role = lowerInitial(basis.title.trim())
  const intro =
    localAchievement && /^\p{Lu}\p{Ll}/u.test(localAchievement)
      ? 'Como ' + role + ', ' + lowerInitial(localAchievement)
      : 'He trabajado como ' + role + '.' + (localAchievement ? ' ' + localAchievement : '')
  const contribution = proposal.replace('Puedo aportar mi ', () => 'Puedo aportar a ' + target + ' mi ')
  const first = intro.replace(/([^.!?])$/u, '$1.')
  const directed = proposal.startsWith('Puedo aportar mi experiencia en ')
  const single = {
    ...section,
    targetCompany: target,
    heading: directed ? section.heading : 'Perfil profesional · ' + target,
    body: directed ? first + ' ' + contribution : contribution + ' ' + first,
  }
  if (!other || !localAchievement) return single
  const { stage, earlier, move } = other
  const next =
    (earlier ? 'Antes' : 'Más adelante') +
    ', como ' +
    lowerInitial(stage.title) +
    ', ' +
    lowerInitial(stage.achievement).replace(/([^.!?])$/u, '$1.')
  const body = (earlier || !directed ? [contribution, first, next] : [first, next, contribution]).join(
    ' ',
  )
  if (body.length > 450 || !removeAchievement(doc, move)) return single
  return { ...single, body, secondStage: stage }
}
function compactDetail(section: Section, item: Item, summary?: string) {
  if (!summary || !section.proposal || item.group !== groups[0]) return
  const topic = summary.replace(
    /^(?:(?:tengo |cuento con |puedo aportar mi )?experiencia en|mi experiencia abarca|he trabajado en) /i,
    '',
  )
  const sentences = section.proposal.split(/(?<=[.!?])\s+/)
  if (sentences.length < 2) return
  const index = sentences.findIndex((s) => {
    const phrase = key(subjectFor(s))
    return (
      phrase === key(topic) ||
      (phrase.length >= 8 && (' ' + key(summary).replace(/, /g, ' ') + ' ').includes(' ' + phrase + ' '))
    )
  })
  if (index < 0) return
  const [removed] = sentences.splice(index, 1)
  const proposal = sentences.join(' ')
  return { removed, section: { ...section, proposal, body: describe({ ...item, detail: proposal }) } }
}
const key = (text: string) =>
  normalize(text)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/, '')

// Se mueve el campo completo. Nunca separar una cantidad de su unidad o de su contexto.
function highlightFor(item: Item, base: Section[], profile: Profile) {
  const text = item.achievements.trim()
  if (
    !item.confirmed ||
    item.group !== groups[0] ||
    !/\b\d/.test(text) ||
    text.length > 240 ||
    /[\r\n@]|https?:|gsk_/i.test(text)
  )
    return
  const at = base.findIndex((s) => s.source === item.id)
  if (at < 0 || base[at].body !== describe(item)) return
  const without = { ...item, achievements: '' }
  if (key(profile.summary).includes(key(text)) || key(describe(without)).includes(key(text))) return
  return { text, at }
}

function endsBefore(a: Item, b: Item) {
  return !a.current && !!a.end && !!b.start && (a.end.length === 4 ? a.end + '-12' : a.end) < b.start
}
function otherStage(
  main: Item,
  entries: ReturnType<typeof candidates>,
  base: Section[],
  profile: Profile,
) {
  for (const entry of [...entries].sort((a, b) => b.score - a.score)) {
    const item = profile.items.find((x) => x.id === entry.source)
    if (!item || item.id === main.id || item.title === main.title || entry.job.context) continue
    const move = highlightFor(item, base, profile)
    if (!move || key(move.text) === key(main.achievements) || !/^\p{Lu}\p{Ll}/u.test(move.text)) continue
    const earlier = endsBefore(item, main)
    if (!earlier && !endsBefore(main, item)) continue
    return { move, earlier, stage: { source: item.id, title: item.title, achievement: move.text } }
  }
}
function removeAchievement(doc: Section[], move: { at: number; text: string }) {
  const job = doc[move.at]
  const lines = job.body.split('\n')
  const index = lines.indexOf(move.text)
  if (index < 0 || index !== lines.lastIndexOf(move.text)) return false
  lines.splice(index, 1)
  doc[move.at] = { ...job, body: lines.join('\n') }
  return true
}

export function changesFor(
  profile: Profile,
  base: Section[],
  entries: ReturnType<typeof candidates>,
  draft: Writing,
) {
  const changes = []
  const seen = new Set<string>()
  const summaries = Array.isArray(draft.summary) ? draft.summary : [draft.summary]
  for (const [i, part] of [...summaries, ...draft.experiences].entries()) {
    const entry = entries.find((e) => e.job.ref === part.ref)
    const item = profile.items.find((x) => x.id === entry?.source)
    if (!entry || !item) throw Error('Falta la fuente')
    const { detail, tools, context } = entry.job
    const summary = i < summaries.length
    const proposal = summary && context ? sourceLabel(context) + ' · ' + part.text : part.text
    const original = summary ? profile.summary : detail
    if (key(proposal) === key(original)) continue
    if (summary) {
      const phrase = key(proposal)
      if (seen.has(phrase) || (keepSummary(original) && key(original).includes(phrase))) continue
      if (!context && detail.split(/(?<=[.!?])\s+/).some((line) => key(line) === phrase)) continue
      seen.add(phrase)
    }
    const at = base.findIndex((s) => (summary ? s.source === 'Resumen personal' : s.source === item.id))
    if (!summary && at < 0) throw Error('Falta la ficha')
    const section: Section = {
      heading: summary ? 'Perfil profesional' : base[at].heading,
      source: item.id,
      body: summary ? proposal : describe({ ...item, detail: proposal }),
      proposal,
      ...(summary && { summaryPart: true as const }),
      basis: { title: item.title, detail, tools, context },
    }
    const highlight =
      summary && !context && entry.relevant ? highlightFor(item, base, profile) : undefined
    // Si Groq dejó el detalle intacto, la opción de acortarlo vive en la tarjeta del resumen.
    const originalAt = base.findIndex((s) => s.source === item.id)
    const unchanged =
      summary &&
      !context &&
      originalAt >= 0 &&
      draft.experiences.some((e) => e.ref === part.ref && key(e.text) === key(detail))
    const compact = unchanged
      ? compactDetail({ ...base[originalAt], basis: section.basis, proposal: detail }, item, proposal)
      : summary
        ? undefined
        : compactDetail(section, item, summaries.find((s) => s.ref === part.ref)?.text)
    const other =
      highlight && summaries.length === 1 ? otherStage(item, entries, base, profile) : undefined
    changes.push({ other, at, section, original, proposal, summary, highlight, compact, originalAt })
  }
  return changes
}
export function applyChanges(
  base: Section[],
  changes: ReturnType<typeof changesFor>,
  { career, promote, compact, company }: Options = {},
) {
  const doc = [...base]
  const parts = changes.filter((change) => change.summary)
  for (const change of changes) {
    if (change.summary) {
      if (compact && change.compact) doc[change.originalAt] = change.compact.section
      continue
    }
    const both = parts.some((p) => p.section.source === change.section.source)
    doc[change.at] = compact && both && change.compact ? change.compact.section : change.section
  }
  if (parts.length) {
    const at = parts[0].at
    const summary = parts.map(({ section }, i) => (i ? { ...section, heading: '' } : section))
    const index = parts.findIndex((c) => c.highlight)
    const move = parts[index]?.highlight
    if (promote && move) {
      if (!removeAchievement(doc, move)) return applyChanges(base, changes, { compact, company })
      const current = summary[index]
      summary[index] = { ...current, body: current.body + ' ' + move.text, localAchievement: move.text }
    }
    if (company && summary.length === 1)
      summary[0] = personalize(summary[0], company, doc, career ? parts[0].other : undefined)
    if (at >= 0 && keepSummary(base[at].body)) {
      summary.push({ ...base[at], heading: '', summaryPart: true })
    }
    doc.splice(at < 0 ? 1 : at, at < 0 ? 0 : 1, ...summary)
  }
  return doc
}
