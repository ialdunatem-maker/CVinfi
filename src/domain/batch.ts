import { groups, isSkill, itemSchema, profileSchema, type Item, type Profile } from './model.ts'
import { conflictingPractice } from './memory.ts'
import { normalize } from './resume.ts'

const key = (s: string) =>
  normalize(s)
    .replace(/[^\p{L}\d+#]+/gu, ' ')
    .trim()
const month =
  /\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/
const compatible = (a: string, b: string) =>
  !a || !b || a === b || a.startsWith(b + '-') || b.startsWith(a + '-')
export function possibleDuplicate(a: Item, b: Item) {
  if (a.id === b.id || a.group !== b.group || !compatible(a.start, b.start) || !compatible(a.end, b.end))
    return false
  const title = key(a.title),
    other = key(b.title),
    org = key(a.organization),
    company = key(b.organization)
  if (!title || !other) return false
  if (title === other && (!org || !company || org === company)) return true
  if (
    isSkill(a.group) &&
    [title, other].every((t) => ['ga4', 'google analytics 4', 'google analytics'].includes(t)) &&
    (!org || !company || org === company)
  )
    return true
  if (a.group !== groups[0]) return false
  if (
    title === other &&
    [company, org].some((x) => ['atencion al cliente', 'practica profesional'].includes(x))
  )
    return true
  if (org && company && org === other && company === title) return true
  const practice = (s: string) => /\bpractica\b/.test(s)
  return (
    (org !== '' && org === company && practice(title) && practice(other)) ||
    (title === company && practice(org) && practice(other)) ||
    (other === org && practice(company) && practice(title))
  )
}
export function needsPractice(i: Item) {
  return (
    (isSkill(i.group) && i.practice === 'Por confirmar') ||
    (i.group === groups[6] && !['Profesional', 'Durante estudios', 'Personal'].includes(i.practice))
  )
}
export function importWarnings(i: Item) {
  const warnings: string[] = []
  if (i.group === groups[0]) {
    if (!i.organization.trim()) warnings.push('Falta indicar la empresa.')
    if (!i.start || (!i.end && !i.current)) warnings.push('Comprueba las fechas del empleo.')
    if (month.test(key(i.organization)) || month.test(key(i.title)) || /\b(?:19|20)\d\d\b/.test(i.title))
      warnings.push('Puede haber una fecha mezclada con el cargo o la empresa.')
    if (
      key(i.organization) === key(i.title) ||
      /^(practica profesional|atencion al cliente|encargado|analista)\b/.test(key(i.organization))
    )
      warnings.push('Comprueba si el cargo y la empresa están intercambiados.')
  }
  if (i.current && i.end) warnings.push('El término y el estado en curso se contradicen.')
  if (
    /^(informacion adicional|certificaciones( academicas| profesionales)?|habilidades|experiencia laboral|competencias tecnicas)$/.test(
      key(i.title),
    ) ||
    i.title.includes('|') ||
    /^(marketing y ventas|gestion y operaciones|informatica|ofimatica):/.test(normalize(i.title))
  )
    warnings.push('Parece un encabezado o una lista importada como ficha.')
  return warnings
}
export function inspectBatch(items: Item[], repairIds: ReadonlySet<string>) {
  return items.map((item) => {
    const duplicates = items.filter((other) => possibleDuplicate(item, other))
    const alerts = importWarnings(item)
    if (repairIds.has(item.id)) alerts.push('Hay una propuesta en Revisar sugerencias.')
    if (!item.evidence.trim()) alerts.push('Comprueba la fuente antes de confirmar.')
    if (conflictingPractice(item, items))
      alerts.push('La práctica profesional no coincide con el proyecto asociado.')
    if (item.group === groups[9] || (isSkill(item.group) && item.practice === 'Sin experiencia'))
      alerts.push('No se incluirá en el CV.')
    const blocked =
      needsPractice(item) ||
      !itemSchema.safeParse({ ...item, confirmed: true }).success ||
      !!(item.current && item.end)
    return { item, duplicates, alerts, blocked, ready: !blocked && !alerts.length && !duplicates.length }
  })
}
export function confirmBatch(profile: Profile, drafts: Item[], selected: ReadonlySet<string>) {
  if (!selected.size || drafts.length !== profile.items.length) return
  const items = profile.items.map((old, k) => {
    if (!selected.has(old.id)) return old
    const i = drafts[k]
    if (
      old.confirmed ||
      i.id !== old.id ||
      i.group !== old.group ||
      needsPractice(i) ||
      (i.current && i.end)
    )
      return old
    return { ...i, confirmed: true }
  })
  if (items.filter((i, k) => i !== profile.items[k]).length !== selected.size) return
  return profileSchema.safeParse({ ...profile, items }).data
}
