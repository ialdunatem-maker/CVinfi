import type { Analysis } from './ai'
import { groups, isSkill, scopedProject, type Item, type Profile } from './model.ts'
import { reconcile } from './requirements.ts'
import { normalize } from './resume.ts'
import { states, type Matrix, type Row } from './review-schema.ts'

type Criterion = Pick<Row, 'name' | 'priority' | 'evidence'>
const exclusions = new Set(
  'de la el las los en para por con a y e un una al del su que quien nuestra nuestro se manejo experiencia conocimiento conocimientos dominio'.split(
    ' ',
  ),
)
const tokens = (text: string): string[] =>
  normalize(text).match(/[a-z0-9]+(?:[./-][a-z0-9]+)*[+#]*/g) ?? []
const key = (text: string) =>
  tokens(text)
    .join(' ')
    .replace(/\bgoogle analytics 4\b/g, 'ga4')
    .replace(/\bgoogle tag manager\b/g, 'gtm')
const parts = (text: string) => [...new Set(tokens(text).filter((t) => !exclusions.has(t)))]
const actions =
  /^(?:analizar|interpretar|elaborar|preparar|evaluar|coordinar|gestionar|desarrollar|implementar|monitorear|realizar|diseñar|administrar|mantener|liderar|crear|apoyar|planificar|ejecutar|supervisar|optimizar|atender|proponer|buscamos a quien)\b/i
function criteria(text: string, analysis?: Analysis): Criterion[] {
  const requirements = reconcile(analysis?.requirements ?? [], text)
  const rows: Criterion[] = []
  const seen = new Set<string>()
  const add = (row: Criterion) => {
    const id = key(row.name)
    if (!id || seen.has(id) || !text.includes(row.evidence)) return
    seen.add(id)
    rows.push(row)
  }
  for (const r of requirements) {
    // Conserva alternativas como un solo requisito.
    const list = /\b(?:o|u)\b/i.test(r.name)
      ? [r.name]
      : /^(?:deseable|se requiere|se valora)/i.test(r.evidence) && /\bmanejo de\b/i.test(r.evidence)
        ? r.name.split(/\s+y\s+/i)
        : [r.name]
    for (const name of list) add({ ...r, name })
  }
  const lines = text.split(/[\n;]+|(?<=[.!?])\s+/).map((x) => x.trim().replace(/^[-•*]\s*/, ''))
  for (const line of lines) {
    if (!line || line.length > 350 || requirements.some((r) => line.includes(r.evidence))) continue
    if (actions.test(line) || analysis?.responsibilities.some((r) => r.length > 8 && line.includes(r))) {
      add({ name: line.replace(/[.!?]$/, ''), priority: 'función', evidence: line })
    }
  }
  return rows
}
const limits = /\b(?:sin|no|nunca|solo teoria|aprendiendo|teorico|teorica|en curso|en aprendizaje)\b/
const contexts = (item: Item) =>
  [
    item.title,
    ...(item.group === groups[0] &&
    /^(?:práctica profesional|analista|encargado|atención al cliente)\b/i.test(item.organization)
      ? [item.organization]
      : []),
    ...item.detail.replace(/\n(?=[a-záéíóúñ(])/g, ' ').split(/(?<=[.!?])\s+|\n/),
    item.tools,
    item.achievements,
  ]
    .filter(Boolean)
    .map((text) => ({ text, interview: false }))
    .concat(item.interview ? [{ text: item.interview.text, interview: true }] : [])
const includesTerm = (text: string, label: string) =>
  (' ' + key(text) + ' ').includes(' ' + key(label) + ' ')
const adjacent = (label: string, excerpt: string) =>
  key(label) === 'seo' && /\bposicionamiento (web|organico|en buscadores)\b/.test(key(excerpt))
function match(c: Criterion, item: Item): Row | undefined {
  if (!item.confirmed || item.group === groups[9]) return
  const task = c.priority === 'función'
  const options = task ? [c.name] : c.name.split(/\s+(?:o|u)\s+/i)
  let best: Row | undefined
  for (const option of options) {
    const label = option.replace(/^(?:experiencia en|conocimientos? de|manejo de|dominio de)\s+/i, '')
    const terms = parts(label)
    if (!terms.length) continue
    for (const { text: excerpt, interview } of contexts(item)) {
      const words = tokens(excerpt)
      const exact = includesTerm(excerpt, label)
      const related = !task && adjacent(label, excerpt)
      const overlap = terms.filter((w) => words.includes(w))
      if (!exact && !related && (!task || overlap.length < 2 || overlap.length / terms.length < 0.45))
        continue
      const skill = isSkill(item.group)
      let state: Row['state'] = states[0]
      let reason = 'Coincidencia en un antecedente confirmado.'
      if (skill && item.practice === 'Sin experiencia') {
        if (key(item.title) !== key(label)) continue
        state = states[2]
        reason = 'Registraste esta competencia sin experiencia. No la declares como práctica.'
      } else if (
        limits.test(normalize(excerpt)) ||
        ((excerpt === item.tools || excerpt === item.title) && limits.test(normalize(item.detail)))
      ) {
        state = states[3]
        reason = 'Hay una negación o un alcance dudoso. Confirma qué hiciste.'
      } else if (interview && item.interview && item.interview.practice !== 'Profesional') {
        state = states[1]
        reason = item.interview.practice + '. Falta acreditar práctica laboral.'
      } else if (
        ((skill || scopedProject(item)) && item.practice !== 'Profesional') ||
        item.group === groups[1] ||
        item.group === groups[8]
      ) {
        state = states[1]
        reason =
          'Respaldo de ' +
          (skill || scopedProject(item) ? item.practice.toLowerCase() : 'formación') +
          '. Falta acreditar práctica laboral.'
      } else if (
        item.group !== groups[0] &&
        /\b(?:laboral|profesional|experiencia en)\b/i.test(c.evidence) &&
        (!(skill || scopedProject(item)) || item.practice !== 'Profesional')
      ) {
        state = states[1]
        reason =
          'El antecedente aporta contexto. Falta demostrar experiencia laboral para este requisito.'
      } else if (related) {
        state = states[1]
        reason =
          'Hay una mención relacionada con posicionamiento. Confirma si realizaste tareas concretas de SEO.'
      } else if (!exact && (overlap.length / terms.length < 0.7 || item.group !== groups[0])) {
        state = states[1]
        reason = 'Coincidencia parcial en la función. Revisa el alcance y aporta un ejemplo concreto.'
      } else if (!exact) {
        reason =
          'Función relacionada por términos compartidos · ' +
          overlap.join(', ') +
          '. Comprueba el alcance.'
      }
      if (interview) reason = 'Entrevista guiada · ' + reason
      const row = { ...c, state, reason, source: item.id, title: item.title, excerpt }
      if (!best || states.indexOf(state) < states.indexOf(best.state)) best = row
    }
  }
  return best
}
export function buildMatrix(person: Profile, text: string, analysis?: Analysis): Matrix {
  const rows = criteria(text, analysis).map((c) => {
    const matches = person.items.map((i) => match(c, i)).filter((r): r is Row => !!r)
    const best = matches.sort((a, b) => states.indexOf(a.state) - states.indexOf(b.state))[0]
    if (best) return best
    const mentioned = person.items.some(
      (i) =>
        !i.confirmed &&
        i.group !== groups[9] &&
        [i.title, i.organization, i.tools, i.detail].some((s) => includesTerm(s, c.name)),
    )
    return {
      ...c,
      state: states[3],
      title: '',
      source: '',
      excerpt: '',
      reason: mentioned
        ? 'Hay una mención en una ficha pendiente. Revisa la categoría y el tipo de práctica en Mi perfil antes de confirmarla.'
        : 'Falta respaldo confirmado. Si tienes experiencia, agrega una función o competencia en Mi perfil.',
    }
  })
  return { rows, weights: { obligatorio: 3, función: 2, deseable: 1, 'sin especificar': 1 } }
}
export function score(matrix: Matrix) {
  let possible = 0,
    earned = 0
  for (const row of matrix.rows) {
    const weight = matrix.weights[row.priority]
    possible += weight
    earned += weight * (row.state === states[0] ? 1 : row.state === states[1] ? 0.5 : 0)
  }
  return { possible, earned, value: possible ? Math.round((100 * earned) / possible) : null }
}
export function appears(row: Row, body: string) {
  if (row.priority === 'función') {
    const terms = parts(row.name)
    return terms.filter((t) => tokens(body).includes(t)).length >= Math.ceil(terms.length * 0.45)
  }
  return row.name.split(/\s+(?:o|u)\s+/i).some((s) => includesTerm(body, s) || adjacent(s, body))
}
