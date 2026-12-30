import { groups, isSkill, type Item, type Offer, type Section } from './model.ts'
import { achievementText, normalize, describe } from './resume.ts'
import { keywords, literalTerms, visibleTerms } from './keywords.ts'
import type { Matrix } from './review-schema.ts'

const sentences = (s: string) =>
  s
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/u)
    .map((x) => x.trim())
    .filter(Boolean)
const words = (s: string) => normalize(s).match(/[a-z0-9+#]+/g) ?? []
const key = (s: string) => words(s).join(' ')
const guards =
  /\b(no|sin|solo|teoria|teoricos?|propuesta|propuse|personal|estudios|academica?|practica|aprendizaje|simulacion)\b/g
function redundant(a: string, b: string) {
  if (key(a) === key(b)) return a.trim() === b.trim() || !/[\d%$]/.test(a + b)
  if (/\d|[%$]/.test(a) || a.length < 45) return false
  const tokens = words(a).filter((w) => w.length > 3)
  const other = new Set(words(b))
  return (
    tokens.length >= 5 &&
    tokens.every((w) => other.has(w)) &&
    (normalize(a).match(guards) ?? []).every((t) => other.has(t))
  )
}

export function lostTerms(matrix: Matrix, offer: string, before: Section[], after: Section[]) {
  const matches = keywords(matrix, after)
  const visible = visibleTerms(offer, after)
  return [
    ...new Set([
      ...keywords(matrix, before)
        .filter((r, i) => r.status.startsWith('Visible') && !matches[i].status.startsWith('Visible'))
        .map((r) => r.name),
      ...visibleTerms(offer, before).filter((t) => !visible.includes(t)),
    ]),
  ]
}

function label(i: Item) {
  const context =
    i.practice === 'Personal'
      ? i.origin === 'Proyecto personal'
        ? 'Proyecto personal'
        : 'Uso personal'
      : i.practice === 'Durante estudios'
        ? 'Durante estudios'
        : i.practice
  const parts = [i.title, i.level === 'Sin especificar' ? '' : i.level, context]
  if (
    i.origin !== 'Sin especificar' &&
    i.origin !== context &&
    !(i.origin === 'Estudios' && i.practice === 'Durante estudios') &&
    !(i.origin === 'Laboral' && i.practice === 'Profesional')
  )
    parts.push(i.origin)
  return parts.filter(Boolean).join(' · ')
}

// La síntesis conserva los identificadores y no modifica las fichas ni la versión completa.
export function compact(doc: Section[], items: Item[], offer: Offer, matrix: Matrix) {
  if (!doc[1]?.astra) return doc
  const result = doc.map((s) => ({ ...s }))
  result[1].astra = { ...doc[1].astra, onePage: true }
  const target = [offer.role, offer.company].filter(Boolean).join(' · ')
  if (offer.company && offer.role && target.length <= 105 && !/[\n@<>]|https?:/i.test(target)) {
    const [name, ...header] = result[0].body.split('\n')
    result[0].body = [name, 'Postulación a ' + target, ...header].join('\n')
  }
  const itemsById = new Map(items.map((i) => [i.id, i]))
  const retained: string[] = []
  for (const s of result.slice(2)) {
    const i = itemsById.get(s.source)
    if (!i) continue
    const achievements = achievementText(i)
    const achievementLines = achievements
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    const original = describe(i)
    // Recupera solo la oración de origen que contiene la expresión del aviso.
    const needed = () => lostTerms(matrix, offer.text, [{ ...s, body: original }], [s])
    if (needed().length) {
      for (const phrase of i.detail.split('\n').flatMap(sentences)) {
        const missing = needed()
        if (!missing.length) break
        // Si una paráfrasis trata la misma tarea, conserva una sola versión con la expresión literal.
        const terms = new Set(words(phrase).filter((w) => w.length >= 3))
        const lines = s.body.split('\n')
        let replaced = false
        if (i.group === groups[0] && terms.size >= 7 && !i.interview && i.detail.includes(phrase)) {
          const detailIndex = achievementLines.includes(lines[1]) ? 2 : 1
          lines[detailIndex] = sentences(lines[detailIndex] ?? '')
            .map((part) => {
              const tokens = [...new Set(words(part).filter((w) => w.length >= 3))]
              if (
                replaced ||
                tokens.length < 7 ||
                /[0-9%]/.test(part) ||
                achievements.includes(part) ||
                part.startsWith('Herramientas:') ||
                tokens.filter((w) => terms.has(w)).length < 0.7 * tokens.length
              )
                return part
              if ((normalize(part).match(guards) ?? []).some((w) => !terms.has(w))) return part
              replaced = true
              return phrase
            })
            .join(' ')
        }
        const next = { ...s, body: replaced ? lines.join('\n') : s.body + '\n' + phrase }
        if (
          !lostTerms(matrix, offer.text, [s], [next]).length &&
          lostTerms(matrix, offer.text, [{ ...s, body: original }], [next]).length < missing.length
        )
          s.body = next.body
      }
    }
    const previous = s.body
    let [head, ...lines] = s.body.split('\n')
    if (isSkill(i.group) && i.practice !== 'Sin experiencia' && !i.start && !i.end && !i.current) {
      const context = i.organization
      const contextNeeded =
        context &&
        (/\d/.test(context) ||
          literalTerms(context).length ||
          (i.practice === 'Profesional' && !/^práctica profesional en /i.test(context)))
      head = label(i) + (contextNeeded ? ' · ' + context : '')
      lines = lines.slice(1)
    } else if (i.group === groups[6] && lines[0]?.startsWith('Proyecto · ')) {
      if (!/\b(?:personal|acad[eé]mic[ao]|durante (?:mis )?estudios)\b/i.test(lines[1] ?? ''))
        head +=
          ' · ' +
          (i.practice === 'Durante estudios'
            ? 'Proyecto académico'
            : i.practice === 'Personal'
              ? 'Proyecto personal'
              : i.practice)
      lines.shift()
    }
    const seen: string[] = []
    const detail = lines
      .map((line) => {
        if (
          achievementLines.includes(line) ||
          line === i.tools ||
          line.startsWith('Herramientas:') ||
          (i.interview && line.includes(i.interview.text))
        )
          return line
        return sentences(line)
          .filter((sentence) => {
            if (seen.some((v) => v === sentence)) return false
            if (achievements && redundant(sentence, achievements)) return false
            seen.push(sentence)
            return true
          })
          .join(' ')
      })
      .filter(Boolean)
    if (
      isSkill(i.group) &&
      !i.start &&
      !i.end &&
      !i.current &&
      i.organization &&
      i.practice === 'Profesional' &&
      /^práctica profesional en /i.test(i.organization)
    )
      head = [i.title, i.level === 'Sin especificar' ? '' : i.level, 'Práctica profesional']
        .filter(Boolean)
        .join(' · ')
    s.body = [head, ...detail].join('\n')
    if (
      lostTerms(matrix, offer.text, [{ ...s, body: previous }], [s]).length ||
      literalTerms(previous).some((t) => !normalize(s.body).includes(normalize(t)))
    )
      s.body = previous
    retained.push(...s.body.split('\n').flatMap(sentences))
  }
  const summary = sentences(result[1].body)
  const keep: string[] = []
  for (const sentence of summary) {
    if ([...retained, ...keep].some((t) => redundant(sentence, t))) continue
    keep.push(sentence)
  }
  const candidate = keep.join(' ')
  if (!candidate && summary.length && summary.every((t) => retained.includes(t)) && result[2]?.astra) {
    result.splice(1, 1)
    result[1].astra = { ...result[1].astra!, onePage: true }
    return result
  }
  if (candidate) result[1].body = candidate
  else if (summary.length) result[1].body = [...new Set(summary)].join(' ')
  if (
    lostTerms(matrix, offer.text, doc, result).length ||
    lostTerms(matrix, doc[1].body, doc, result).length
  )
    result[1].body = doc[1].body
  // Completa perfiles muy breves trasladando una frase del mismo empleo.
  if (result[1].body.length < 125 && result[1].astra.sources.length === 1) {
    const id = result[1].astra.sources[0].id
    const job = result.find((s) => s.source === id)
    const i = itemsById.get(id)
    if (job && i?.group === groups[0] && !i.interview) {
      const lines = job.body.split('\n')
      const detail = sentences(lines[1] ?? '')
      const extra = detail.find(
        (v) =>
          v.length >= 35 &&
          v.length < 130 &&
          !/\d|%|^Herramientas:/.test(v) &&
          !literalTerms(v).length &&
          !achievementText(i).includes(v) &&
          !redundant(v, result[1].body) &&
          !normalize(v).match(guards),
      )
      if (detail.length > 1 && extra) {
        lines[1] = detail.filter((v) => v !== extra).join(' ')
        const next = { ...job, body: lines.join('\n') }
        if (!lostTerms(matrix, offer.text, [job], [next]).length) {
          result[1].body += ' ' + extra
          job.body = next.body
        }
      }
    }
  }
  return result
}
