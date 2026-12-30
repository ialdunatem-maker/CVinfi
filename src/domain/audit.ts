import type { Application } from './model'
import { appears } from './matrix'
import { auditBlocks, hasClaim } from './semantic'
import { cvMonths, normalize } from './resume'

type Issue = { index: number; label: string; message: string; confirm: boolean }
const datedMonth = `\\b(?:${cvMonths.map((month) => month.slice(0, -1)).join('|')})\\.\\s+\\d{4}`
const figurePattern = new RegExp(`${datedMonth}|\\d{4}-\\d{2}|\\d+(?:[.,]\\d+)*\\s*%?|Actualidad`, 'gi')
const looseMonth = new RegExp(
  `·\\s*(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\\s*·\\s*(?:Hasta\\s+)?(?:${datedMonth}|\\d{4}-\\d{2})\\s*$`,
  'i',
)
const figures = (s: string) =>
  s
    .match(figurePattern)
    ?.map((x) => x.trim())
    .join('|') ?? ''
const tools = (s: string) =>
  s
    .split('\n')
    .filter((l) => /^Herramientas:/i.test(l))
    .join('\n')
const terms = (s: string) => new Set(normalize(s).match(/[a-z0-9]+(?:[./-][a-z0-9]+)*[+#]*/g))
export function audit(a: Application) {
  const issues: Issue[] = []
  const seen = new Set<string>()
  const blocks = auditBlocks(a.original)
  let blockIndex = 0
  a.document.forEach((section, index) => {
    const original = a.original[index]
    const label =
      section.heading || (!index ? 'Datos personales' : original?.body.split('\n')[0] || 'Antecedente')
    const add = (message: string, confirm = true) => issues.push({ index, label, message, confirm })
    const body = section.body
    if (!original || original.source !== section.source) {
      add('Falta la fuente original. Verifica este bloque.')
      return
    }
    if (!body.trim()) add('Se eliminó el contenido del bloque. Verifica que sea intencional.')
    if (index > 0 && looseMonth.test(body.split('\n')[0]))
      add('Hay un mes suelto junto a una fecha. Revisa la empresa, el cargo y el inicio en Mi perfil.')
    if (index > 0 && body !== original.body) {
      if (figures(original.body) !== figures(body))
        add('Cambiaron fechas, cifras o porcentajes. Comprueba el valor y la unidad.')
      if (tools(original.body) !== tools(body))
        add('Cambió la lista de herramientas. Confirma su uso real.')
      const before = terms(original.body)
      const added = [...terms(body)].filter((t) => !before.has(t))
      if (added.length) add('Términos nuevos por confirmar · ' + added.slice(0, 10).join(', '))
      if (!issues.some((i) => i.index === index))
        add('La redacción cambió. Verifica que conserva el sentido y los logros.')
    }
    if (index === 0 && body !== original.body)
      add('Se modificó la presentación o el contacto. Confirma los datos.')
    const normalized = normalize(body.trim()).replace(/\s+/g, ' ')
    if (normalized && seen.has(normalized)) add('Bloque repetido. Revisa el contenido duplicado.', false)
    seen.add(normalized)
    if (/(?:^|\s)(\p{L}{2,})\s+\1(?:\s|[.,]|$)/iu.test(body))
      add('Posible palabra repetida. Revisa la ortografía.', false)
    if (hasClaim(original)) {
      const ref = blocks[blockIndex++]?.ref
      const check = a.semantic?.checks.find((c) => c.ref === ref)
      if (check?.verdict === 'revisar' && body === original.body)
        add('Groq pide revisar el significado · ' + check.comment)
    }
  })
  for (const row of a.matrix?.rows ?? []) {
    if (row.state !== 'Cumple' && row.state !== 'Cumple parcialmente') continue
    // El resumen puede contener una función o un logro trasladado desde esta misma ficha.
    const source = a.original.findIndex((s) => s.source === row.source && appears(row, s.body))
    if (source >= 0 && !a.document.some((s) => s.source === row.source && appears(row, s.body))) {
      issues.push({
        index: source,
        label: row.title,
        message: 'Ya no aparece el respaldo de «' + row.name + '». Revisa la omisión.',
        confirm: true,
      })
    }
  }
  return issues
}
