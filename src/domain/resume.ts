import {
  groups,
  isSkill,
  printable,
  scopedProject,
  type Offer,
  type Profile,
  type Item,
  type Section,
  type Interview,
} from './model.ts'
import { reconcile } from './requirements.ts'

export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
const terms = (s: string) =>
  new Set(
    normalize(s)
      .match(/[a-z0-9+#]{3,}/g)
      ?.filter(
        (w) =>
          ![
            'para',
            'con',
            'una',
            'del',
            'las',
            'los',
            'por',
            'que',
            'como',
            'sus',
            'cargo',
            'empresa',
            'experiencia',
            'manejo',
            'conocimiento',
            'conocimientos',
            'requiere',
            'profesional',
            'laboral',
            'deseable',
            'desde',
            'sobre',
            'entre',
            'trabajo',
            'equipo',
            'area',
          ].includes(w),
      ),
  )
export function affinity(text: string, extra: string[] = []) {
  const required = terms(
    reconcile([], text)
      .filter((r) => r.priority === 'obligatorio')
      .map((r) => r.name)
      .join(' '),
  )
  const focus = terms([text, ...extra].join(' '))
  return (detail: string) => {
    const hits = [...terms(detail)].filter((t) => focus.has(t))
    const priority = hits.filter((t) => required.has(t))
    return {
      score: priority.length * (focus.size + 1) + hits.length,
      relevant: priority.length > 0 || hits.length >= 2,
      matches: [...priority, ...hits.filter((t) => !required.has(t))],
    }
  }
}
const join = (xs: string[], sep = ' · ') =>
  xs
    .map((x) => x.trim())
    .filter(Boolean)
    .join(sep)
export function identify(offer: Offer): Offer {
  const text = offer.text.trim()
  const capture = (key: string) =>
    text.match(new RegExp('^(?:' + key + ')\\s*:\\s*(.+)$', 'im'))?.[1].trim()
  return {
    ...offer,
    text,
    role: (
      offer.role.trim() ||
      capture('cargo|puesto|rol') ||
      text.split('\n')[0] ||
      'Oferta sin título'
    ).slice(0, 180),
    company: (offer.company.trim() || capture('empresa|organización') || '').slice(0, 180),
  }
}
export function answerLine(answer: Interview) {
  return answer.practice === 'Profesional' ? answer.text : answer.practice + ' · ' + answer.text
}
export const cvMonths = [
  'ene.',
  'feb.',
  'mar.',
  'abr.',
  'may.',
  'jun.',
  'jul.',
  'ago.',
  'sept.',
  'oct.',
  'nov.',
  'dic.',
]
function cvDate(value: string) {
  const [year, month] = value.split('-')
  return month ? `${cvMonths[Number(month) - 1]} ${year}` : year
}
export const achievementText = (i: Item) => i.cvAchievement?.trim() || i.achievements

export function describe(i: Item, lead = '') {
  const start = cvDate(i.start)
  const end = i.current ? 'Actualidad' : cvDate(i.end)
  const dates = join(
    [start && !end ? 'Inicio ' + start : start, end && !start && !i.current ? 'Hasta ' + end : end],
    ' – ',
  )
  const achievements = achievementText(i)
  const origin =
    (i.practice === 'Durante estudios' && i.origin === 'Estudios') ||
    (i.practice === 'Profesional' && i.origin === 'Laboral')
      ? ''
      : i.origin
  return join(
    [
      join([i.title, i.organization, dates]),
      scopedProject(i) ? 'Proyecto · ' + i.practice : '',
      isSkill(i.group)
        ? join([i.level, i.practice, origin].filter((value) => value !== 'Sin especificar'))
        : '',
      lead,
      i.detail,
      i.tools && 'Herramientas: ' + i.tools,
      lead
        ? achievements
            .split('\n')
            .filter((line) => line.trim() !== lead)
            .join('\n')
        : achievements,
      i.interview ? answerLine(i.interview) : '',
    ],
    '\n',
  )
}
// Ranking changes order only. All displayed claims come from confirmed entries.
export function compose(profile: Profile, offer: Offer, keywords: string[] = []): Section[] {
  const rank = affinity(offer.text, [offer.role, ...keywords])
  const ranked = profile.items
    .filter(printable)
    .map((item) => ({
      item,
      ...rank(
        [item.title, item.detail, item.tools, achievementText(item), item.interview?.text].join(' '),
      ),
    }))
    .sort((a, b) => b.score - a.score || b.item.start.localeCompare(a.item.start))
  const best = (group: Item['group']) => ranked.find((r) => r.item.group === group)?.score ?? 0
  const sections: Section[] = [
    {
      heading: '',
      source: 'Datos personales',
      body: join(
        [
          profile.name,
          profile.headline,
          join([profile.email, profile.phone, profile.city, profile.link]),
        ],
        '\n',
      ),
    },
  ]
  if (profile.summary.trim())
    sections.push({ heading: 'Perfil profesional', source: 'Resumen personal', body: profile.summary })
  const first = ranked.some((r) => r.item.group === groups[0] && r.relevant)
  const order = [...groups].sort((a, b) => best(b) - best(a))
  if (first) {
    order.splice(order.indexOf(groups[0]), 1)
    order.unshift(groups[0])
  }
  for (const group of order) {
    const seen = new Set<string>()
    for (const { item: i } of ranked) {
      if (i.group !== group) continue
      const body = describe(i)
      if (seen.has(normalize(body))) continue
      sections.push({ heading: seen.size ? '' : group, source: i.id, body })
      seen.add(normalize(body))
    }
  }
  return sections
}
