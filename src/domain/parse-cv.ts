import {
  emptyPersonal,
  groups,
  isSkill,
  levels,
  newItem,
  type Group,
  type Item,
  type Profile,
} from './model'
import { normalize } from './resume'

type Personal = Omit<Profile, 'items'>
type Area = Group | 'cabecera' | 'resumen' | 'ignorar'
const sections: [RegExp, Area][] = [
  [
    /^(perfil( profesional| laboral)?|sobre mi|acerca de mi|resumen( profesional| laboral)?|objetivo( profesional)?|presentacion|summary)$/,
    'resumen',
  ],
  [
    /^(experiencia(s)?( laboral(es)?| profesional(es)?| relevante)?|trayectoria( profesional| laboral)?|historial laboral|work experience|experience)$/,
    groups[0],
  ],
  [
    /^(educacion( superior)?|formacion( academica| profesional)?|antecedentes academicos|estudios( superiores)?|education)$/,
    groups[1],
  ],
  [
    /^(habilidades( tecnicas| digitales)?|herramientas( y tecnologias| digitales)?|competencias( tecnicas| digitales)?|conocimientos( tecnicos)?|tecnologias|skills|technical skills|software)$/,
    groups[2],
  ],
  [
    /^(competencias (conductuales|blandas)|habilidades (blandas|interpersonales)|soft skills)$/,
    groups[3],
  ],
  [
    /^(certificaciones( academicas| profesionales| y cursos)?|cursos( y certificaciones)?|formacion complementaria|cursos y talleres|certificados|certifications)$/,
    groups[4],
  ],
  [/^(idiomas?|languages)$/, groups[5]],
  [/^(proyectos( personales| destacados| academicos)?|projects)$/, groups[6]],
  [/^logros( cuantificables| destacados)?$/, groups[7]],
  [/^(conocimientos en desarrollo|en aprendizaje)$/, groups[8]],
  [/^(datos personales|contacto|informacion personal|informacion de contacto)$/, 'cabecera'],
  [
    /^(referencias( laborales| profesionales)?|evidencias profesionales|informacion adicional|intereses|hobbies|otros datos|disponibilidad)$/,
    'ignorar',
  ],
]
const clean = (s: string) => s.replace(/^[•▪●‣*–-]\s*/, '').trim()
const months = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
const dateRx =
  /\b(?:(?:19|20)\d{2}[-/](?:0?[1-9]|1[0-2])|(?:0?[1-9]|1[0-2])[-/](?:19|20)\d{2}|(?:ene(?:ro)?|feb(?:rero)?|mar(?:zo)?|abr(?:il)?|may(?:o)?|jun(?:io)?|jul(?:io)?|ago(?:sto)?|sept?(?:iembre)?|oct(?:ubre)?|nov(?:iembre)?|dic(?:iembre)?)\.?\s+(?:de\s+)?(?:19|20)\d{2}|(?:19|20)\d{2}|actualidad|presente|actual|en curso|a la fecha|hoy)\b/gi
const trimSep = (s: string) => s.replace(/^[\s,|·:()–—-]+|[\s,|·:()–—-]+$/g, '')
function date(s: string) {
  const year = s.match(/(?:19|20)\d{2}/)?.[0]
  if (!year) return ''
  const n = months.findIndex((m) => m.startsWith(s.toLowerCase().slice(0, 3)))
  const month = n >= 0 ? n + 1 : Number(s.replace(year, '').replace(/\D/g, ''))
  return month ? year + '-' + String(month).padStart(2, '0') : year
}
function period(line: string) {
  // En «marzo – julio 2023» solo se comparte el año si los meses están en orden.
  line = line.replace(
    /\b([a-z]{3,10})\s*[-–—]\s*([a-z]{3,10})\s+((?:19|20)\d\d)\s*$/i,
    (original, a: string, b: string, year: string) => {
      const start = months.indexOf(a.toLowerCase())
      const end = months.indexOf(b.toLowerCase())
      return start >= 0 && end >= start ? a + ' ' + year + ' – ' + b + ' ' + year : original
    },
  )
  const hits = [...line.matchAll(dateRx)]
  if (!hits.length || hits.length > 2) return
  const first = hits[0],
    last = hits.at(-1)!
  const prefix = line.slice(0, first.index)
  const startOnly = hits.length === 1 && /(?:^|[|·(])\s*inicio\s*$/i.test(prefix)
  const before = trimSep(
    hits.length === 1 ? prefix.replace(/(?:^|[|·(])\s*(?:inicio|hasta)\s*$/i, '') : prefix,
  )
  const after = trimSep(line.slice(last.index! + last[0].length))
  if (!date(first[0]) || (hits.length === 1 && (before || after) && !/[|·(]/.test(line))) return
  if (
    hits.length === 2 &&
    !/^[\s/–—-]*(?:a|al|hasta)?[\s/–—-]*$/i.test(line.slice(first.index! + first[0].length, last.index))
  )
    return
  if ((before && after) || /[%$]/.test(line)) return
  return {
    label: before || after,
    start: hits.length === 2 || startOnly ? date(first[0]) : '',
    end: startOnly ? '' : date(last[0]),
    current: !date(last[0]),
  }
}
function blocks(lines: string[]) {
  const out: string[][] = []
  let current: string[] = []
  const flush = () => {
    if (current.length) out.push(current)
    current = []
  }
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i]
    const time = period(s)
    const previous = current.some((l) => period(l))
    const header = /^(cargo|puesto|carrera|titulo|título)\s*:/i.test(s)
    const next = lines[i + 1] && period(lines[i + 1])
    const later = lines[i + 2] && period(lines[i + 2])
    const title =
      s.length < 105 &&
      !/^[•▪●‣*–-]|[.!?]$|^(?:herramientas|logros?|funciones|aprendizajes|empresa|instituci[oó]n)\s*:/i.test(
        s,
      )
    if (
      current.length &&
      (header ||
        (previous && time) ||
        (previous &&
          title &&
          !time &&
          ((next && !next.label) ||
            (later &&
              !later.label &&
              !next &&
              lines[i + 1].length < 110 &&
              !/[.!?]$/.test(lines[i + 1])))))
    )
      flush()
    current.push(s)
  }
  flush()
  return out
}
const role =
  /^(?:práctica profesional|practicante|encargad[oa]|atención al cliente|analista|administrativ[oa]|ingenier[oa]|asistente|ejecutiv[oa]|coordinador[a]?|jef[ae]|supervisor[a]?|desarrollador[a]?|consultor[a]?|vendedor[a]?)\b/i
const organization = /^(universidad|instituto|centro de formaci[oó]n|colegio|liceo|cft|duoc|inacap)\b/i
function fromBlock(group: Group, lines: string[]): Item | undefined {
  const item = newItem(group)
  const time = lines.map(period).find((t) => t !== undefined)
  const body = lines.map((l) => period(l)?.label ?? l).filter(Boolean)
  if (!body.length) return
  const head = clean(body.shift()!).replace(/^(?:cargo|puesto|carrera|título)\s*:\s*/i, '')
  const pieces = /[|·]/.test(head) ? head.split(/\s*[|·]\s*/) : head.split(/\s+[–—-]\s+|\s+@\s+/)
  item.title = pieces.shift()!
  item.organization = pieces.join(' · ')
  if (
    !item.organization &&
    body[0] &&
    body[0].length <= 120 &&
    !/[.:!?]$|^[•▪●‣*–-]|^(?:funciones|logros?|aprendizajes|herramientas|contenidos|asignaturas|ramos)\s*:|^[A-Za-záéíóúñ]+[éí]\s/i.test(
      body[0],
    )
  ) {
    item.organization = body.shift()!.replace(/^(?:empresa|institución)\s*:\s*/i, '')
  }
  if (group === groups[1] && organization.test(item.title) && item.organization)
    [item.title, item.organization] = [item.organization, item.title]
  if (group === groups[0] && role.test(item.organization) && !role.test(item.title))
    [item.title, item.organization] = [item.organization, item.title]
  if (time) {
    item.start = time.start
    item.end = time.end
    item.current = time.current
  }
  const detail: string[] = [],
    achievements: string[] = [],
    tools: string[] = []
  for (const raw of body) {
    const s = clean(raw)
    if (group !== groups[1] && /^(?:herramientas|tecnologías|software)\s*:/i.test(s))
      tools.push(s.slice(s.indexOf(':') + 1).trim())
    else if (
      group !== groups[1] &&
      (/^(?:logros?|resultados?)\s*:/i.test(s) ||
        /\d[\d.,]*\s*%/.test(s) ||
        (/^\p{L}+[éí]\s/iu.test(s) && /\b\d+\b/.test(s)))
    )
      achievements.push(s.replace(/^(?:logros?|resultados?)\s*:\s*/i, ''))
    else detail.push(s)
  }
  item.detail = detail.join('\n')
  item.achievements = achievements.join('\n')
  item.tools = tools.join(', ')
  item.evidence = lines.join('\n').slice(0, 600)
  return item
}
export function individual(group: Group, line: string): Item[] {
  const skill = isSkill(group)
  return (skill ? line.split(/[,;|•·]/) : [line])
    .map(clean)
    .filter(Boolean)
    .map((title) => {
      const item = { ...newItem(group), title, evidence: title.slice(0, 600) }
      if (skill) {
        item.practice = 'Por confirmar'
        const level = levels
          .slice(1)
          .find((l) => new RegExp('[ (:-]' + normalize(l) + '\\)?$').test(normalize(title)))
        if (level) {
          item.level = level
          item.title = title
            .slice(0, normalize(title).lastIndexOf(normalize(level)))
            .replace(/[\s(:–-]+$/, '')
        }
      }
      return item
    })
}
function personal(header: string[], summary: string[]): Personal {
  const p = { ...emptyPersonal, summary: summary.join('\n') }
  const names: string[] = []
  for (const raw of header.flatMap((l) => l.split(/[|·]/))) {
    const s = clean(raw)
    if (!s || /^(curr[ií]culum( vitae)?|cv|datos ficticios|ejemplo)$/i.test(s)) continue
    if (/^(?:rut|run|edad|nacionalidad|estado civil|fecha de nacimiento|dirección)\s*:/i.test(s))
      continue
    const email = s.match(/[^\s:@]+@[^\s@,;]+\.[^\s@,;]+/)?.[0]
    const phone = s.match(/(?:\+?56[ .-]?)?(?:\(?[29]\)?[ .-]?)\d(?:[ .-]?\d){7}\b/)?.[0]
    const url = s.match(/(?:https?:\/\/|(?:www\.)?linkedin\.com\/)[^\s]+/i)?.[0]
    if (email) p.email ||= email
    if (phone) p.phone ||= phone
    if (url) p.link ||= url
    if (email || phone || url) continue
    if (/^(ciudad|ubicación|residencia)\s*:/i.test(s) || /,\s*Chile$/i.test(s))
      p.city ||= s.replace(/^[^:]+:\s*/, '')
    else if (/^(?:título profesional|profesión|cargo)\s*:/i.test(s))
      p.headline ||= s.split(':').slice(1).join(':').trim()
    else if (/^(?:nombre|nombre completo)\s*:/i.test(s)) p.name ||= s.split(':')[1].trim()
    else if (!/[@:\d]/.test(s) && s.length <= 120) names.push(s)
  }
  if (!p.name && names[0] && /^[\p{L}.'’ -]+$/u.test(names[0]) && names[0].includes(' '))
    p.name = names.shift()!
  p.headline ||= names[0] ?? ''
  return p
}
export function parseCV(text: string) {
  const areas = new Map<Area, string[]>()
  let area: Area = 'cabecera'
  for (const raw of text.split(/\r?\n/)) {
    let s = raw.trim().replace(/\s+/g, ' ')
    if (!s) continue
    const heading = normalize(clean(s).split(':')[0].trim())
    const category =
      /^(?:marketing y ventas|gestion y operaciones|marketing digital y ventas|datos y analitica|informatica|ofimatica)$/.test(
        heading,
      ) &&
      s.includes(':') &&
      /[|·]/.test(s)
    const next = category ? groups[2] : sections.find(([pattern]) => pattern.test(heading))?.[1]
    const inside = area === groups[0] || area === groups[6]
    if (
      next &&
      (category || !(inside && s.includes(':') && [groups[2], groups[7]].some((g) => g === next)))
    ) {
      area = next
      if (!s.includes(':')) continue
      s = s.slice(s.indexOf(':') + 1).trim()
      if (!s) continue
    }
    const lines = areas.get(area) ?? []
    lines.push(s)
    areas.set(area, lines)
  }
  const items: Item[] = []
  for (const group of groups.slice(0, 9)) {
    const lines = areas.get(group) ?? []
    if (group === groups[0] || group === groups[1] || group === groups[6]) {
      for (const block of blocks(lines)) {
        const item = fromBlock(group, block)
        if (item) items.push(item)
      }
    } else if (group === groups[4]) {
      const institution = lines.find((l) => !/[|·]/.test(l) && organization.test(clean(l)))
      for (const line of lines) {
        if (line === institution) continue
        for (const label of clean(line)
          .split(/\s*[|·]\s*/)
          .filter(Boolean)) {
          const item = individual(group, label)[0]
          if (item) items.push({ ...item, organization: institution ? clean(institution) : '' })
        }
      }
    } else for (const line of lines) items.push(...individual(group, line))
  }
  return { personal: personal(areas.get('cabecera') ?? [], areas.get('resumen') ?? []), items }
}
export function sameEntry(a: Item, b: Item) {
  const id = (x: Item) =>
    [x.group, x.title, x.organization, x.start, x.end]
      .map((t) => normalize(t.trim()).replace(/\s+/g, ' '))
      .join('|')
  return id(a) === id(b)
}
