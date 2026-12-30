import { normalize } from './resume.ts'
import type { Matrix } from './review-schema'
import type { Section } from './model'

// Mantener símbolos que distinguen C, C++, C# y pruebas A/B.
const tokens = (value: string) => normalize(value).match(/\.?[a-z0-9]+(?:[./-][a-z0-9]+)*[+#]*/g) ?? []
function contains(text: string, term: string) {
  const query = tokens(term).join(' ')
  return !!query && (' ' + tokens(text).join(' ') + ' ').includes(' ' + query + ' ')
}
export function keywords(matrix: Matrix, doc: Section[]) {
  return matrix.rows
    .filter((row) => row.priority !== 'función')
    .map((row) => {
      const supported = row.state === 'Cumple' || row.state === 'Cumple parcialmente'
      const terms = row.name.split(/\s+(?:o|u)\s+/i)
      const present = doc.filter(
        (s) => s.source !== 'Datos personales' && terms.some((t) => contains(s.body, t)),
      )
      const backed = supported && present.some((s) => s.source === row.source)
      const status = backed
        ? row.state === 'Cumple parcialmente'
          ? 'Visible · respaldo parcial'
          : 'Visible con respaldo'
        : present.length
          ? 'Visible · revisar fuente'
          : supported
            ? 'Falta la expresión literal'
            : 'Sin respaldo suficiente'
      return { name: row.name, priority: row.priority, status, source: row.title }
    })
}

const vocabulary =
  /\b(?:canva|seo|sem|crm|sku|ctr|cpc|ga4|google analytics(?: 4)?|chatgpt|impresiones|google ads|meta ads|google search console|google tag manager|looker studio|excel|power bi|tableau|sql|python|shopify|vtex|multivende|marketplaces?|salesforce(?: marketing cloud)?|pardot|hubspot|mailchimp|email marketing|html|gdpr|iso (?:9001|14001|45001)|e-?commerce|stock|retail|reporting|marketing automation|automation|customer lifecycle|conversi[oó]n(?:es)?|log[ií]stica|despachos?|inventario|control de gesti[oó]n|cat[aá]logo|automatizaci[oó]n|segmentaci[oó]n|an[aá]lisis de datos|ia|inteligencia artificial)\b/giu
export function literalTerms(offer: string) {
  return [...new Map((offer.match(vocabulary) ?? []).map((t) => [normalize(t), t])).values()]
}
export function visibleTerms(offer: string, doc: Section[]) {
  return literalTerms(offer).filter((t) =>
    doc.some((s) => s.source !== 'Datos personales' && contains(s.body, t)),
  )
}

// La traducción solo orienta la lectura. Nunca agrega términos al CV.
const equivalents = [
  ['segmentation', 'segmentación'],
  ['reporting', 'reportes'],
  ['advanced English', 'inglés avanzado'],
  ['campaigns', 'campañas'],
  ['AI', 'IA'],
  ['onboarding', 'incorporación de clientes'],
  ['customer lifecycle', 'ciclo de vida del cliente'],
  ['marketing automation', 'automatización de marketing'],
  ['A/B testing', 'pruebas A/B'],
  ['contact lists', 'listas de contactos'],
  ['email flows', 'flujos de correo'],
  ['email marketing', 'marketing por correo electrónico'],
  ['dashboards', 'paneles de control'],
  ['click-through rates', 'CTR'],
  ['automation', 'automatización'],
  ['attention to detail', 'atención al detalle'],
]
export function atsOverview(offer: string, doc: Section[]) {
  const pool = new Map(literalTerms(offer).map((t) => [normalize(t), t]))
  for (const pair of equivalents)
    for (const term of pair) if (contains(offer, term)) pool.set(normalize(term), term)
  const sections = doc.filter((s) => s.source !== 'Datos personales')
  const matches: string[] = [],
    pending: string[] = [],
    related: string[] = [],
    unverified: string[] = []
  for (const term of pool.values()) {
    const pair = equivalents.find((list) => list.some((t) => normalize(t) === normalize(term)))
    const forms = [term, ...(pair ?? []).filter((t) => normalize(t) !== normalize(term))]
    const present = forms.find((t) => sections.some((s) => contains(s.body, t)))
    if (!present) {
      pending.push(term)
      continue
    }
    const backed = sections.some(
      (s) =>
        contains(s.body, present) &&
        s.astra?.sources.some((f) => forms.some((t) => contains(f.body, t))),
    )
    if (!backed) unverified.push(term)
    else if (present === term) matches.push(term)
    else related.push(term + ' → ' + present)
  }
  return { matches, pending, related, unverified }
}
