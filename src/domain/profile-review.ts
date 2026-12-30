import { groups, profileSchema, type Item, type Profile } from './model'
import { parseCV, sameEntry, individual } from './parse-cv'
import { normalize } from './resume'

export type Correction = { before: Item[]; after: Item[]; reason: string }
export function suggestions(profile: Profile) {
  const changes: Correction[] = []
  const pending = profile.items.filter((i) => !i.confirmed)
  for (const item of profile.items) {
    if (item.group === groups[0] && item.evidence) {
      const header = item.evidence.split(/[\n●•]/)[0].trim()
      const candidate = parseCV('Experiencia laboral\n' + header).items[0]
      if (
        candidate?.organization === item.title &&
        candidate.title !== item.title &&
        candidate.title !== '' &&
        item.organization.startsWith(candidate.title.split(/\s+[–—-]\s+/)[0]) &&
        header.includes('|') &&
        (!item.end || item.end === candidate.end)
      ) {
        changes.push({
          before: [item],
          after: [
            {
              ...item,
              title: candidate.title,
              organization: candidate.organization,
              start: item.start || candidate.start,
            },
          ],
          reason: 'Posible intercambio de empresa y cargo. Revisa también las fechas.',
        })
      }
    }
    if (
      !item.confirmed &&
      item.group === groups[6] &&
      /^(marketing y ventas|gestion y operaciones|informatica|ofimatica):/.test(normalize(item.title)) &&
      item.evidence.includes('|')
    ) {
      const lines = item.evidence.replace(/[●•]/g, '\n')
      const after = parseCV('Competencias técnicas\n' + lines).items.filter((i) => i.group === groups[2])
      if (after.length > 1 && !item.detail && !item.achievements && !item.interview) {
        changes.push({
          before: [item],
          after,
          reason:
            'Lista de competencias importada como proyecto. Cada herramienta quedará pendiente de confirmar.',
        })
      }
    }
    if (
      !item.confirmed &&
      item.group === groups[2] &&
      /^(?:marketing y ventas|gestion y operaciones):/.test(normalize(item.title)) &&
      !item.detail
    ) {
      const [skill] = individual(groups[2], item.title.slice(item.title.indexOf(':') + 1))
      if (skill)
        changes.push({
          before: [item],
          after: [{ ...item, title: skill.title }],
          reason: 'Separar el nombre de la competencia de su categoría.',
        })
    }
  }
  const soft = pending.filter((i) => i.group === groups[3])
  const start = soft.findIndex((i) =>
    /^certificaciones( academicas| profesionales)?$/.test(normalize(i.title)),
  )
  const end = soft.findIndex((i, k) => k > start && /^informacion adicional$/.test(normalize(i.title)))
  if (start >= 0 && end > start + 1) {
    const before = soft.slice(start, end + 1)
    const after = parseCV(before.map((i) => i.title).join('\n')).items.filter(
      (i) => i.group === groups[4],
    )
    if (
      after.length &&
      before.every((i) => !i.detail && !i.organization && !i.tools && !i.achievements)
    ) {
      changes.push({
        before,
        after,
        reason:
          'Separar las certificaciones de las habilidades blandas. Los títulos de sección dejarán de figurar como competencias.',
      })
    }
  }
  return changes.filter((c) =>
    c.after.every((i) => !profile.items.some((old) => old.id !== i.id && sameEntry(old, i))),
  )
}
export function applyCorrections(profile: Profile, selected: Correction[]) {
  const items = profile.items.flatMap((item) => {
    const change = selected.find((c) => c.before.some((i) => i.id === item.id))
    if (!change) return [item]
    return change.before[0].id === item.id ? change.after : []
  })
  return profileSchema.safeParse({ ...profile, items })
}
