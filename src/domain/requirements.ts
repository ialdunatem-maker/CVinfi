import type { Analysis } from './ai.ts'

type Requirement = Analysis['requirements'][number]
// Solo intervenimos cuando el texto señala una prioridad inequívoca.
// Una lista de alternativas o una frase ambigua se conserva para revisión.
const signal =
  /^(?:(?:se requieren?|requerimos|requisitos? obligatorios?|obligatorio|imprescindible|excluyente)|(se valorar[áa]n?|se valoran?|deseables?|idealmente|no excluyente))(?=[\s:\-])\s*[:\-]?\s*/i
export function reconcile(requirements: Requirement[], text: string) {
  let result = requirements.filter(
    (r) => r.name.trim() && r.evidence.toLowerCase().includes(r.name.trim().toLowerCase()),
  )
  for (const line of text.split(/[\n;]+|(?<=[.!?])\s+/)) {
    const evidence = line.trim().replace(/^[-•*]\s*/, '')
    const match = evidence.match(signal)
    if (!match || evidence.length > 350) continue
    const priority = match[1] ? 'deseable' : 'obligatorio'
    const clause = evidence
      .slice(match[0].length)
      .replace(/[.!?]$/, '')
      .trim()
    if (
      !clause ||
      /\b(?:salvo|excepto|pero|opcional|deseable|excluyente|obligatori[oa]s?|no|se valorará)\b/i.test(
        clause,
      )
    )
      continue
    const content = clause.replace(
      /^(?:(?:experiencia|conocimientos?|manejo|dominio)\s+(?:en|de)\s+)/i,
      '',
    )
    // Una conjunción puede pertenecer al nombre de una sola competencia.
    const local = result.filter(
      (r) => evidence.includes(r.evidence) && text.indexOf(r.evidence) === text.lastIndexOf(r.evidence),
    )
    result = result.filter((r) => !local.includes(r))
    const names = local.map((r) => r.name.trim()).filter((name) => content.includes(name))
    const covered =
      names.reduce((s, name) => s.replace(name, ''), content).replace(/\b(?:y|e)\b|[,\s]/gi, '') === ''
    const parts = /\b(?:o|u)\b/i.test(content)
      ? [content]
      : covered && names.length > 1
        ? names
        : content.includes(',') && !/\d,\d/.test(content)
          ? content.split(/,\s*|\s+(?:y|e)\s+/i)
          : [content]
    for (const name of parts) if (name.trim()) result.push({ name: name.trim(), priority, evidence })
  }
  return result.filter(
    (r, i) =>
      result.findIndex(
        (s) => s.name.toLowerCase() === r.name.toLowerCase() && s.evidence === r.evidence,
      ) === i,
  )
}
