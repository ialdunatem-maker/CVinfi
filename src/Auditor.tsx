import { useEffect, useRef, useState } from 'react'
import { sourceLabel, type Application } from './domain/model'
import { audit } from './domain/audit'
import { auditBlocks, auditInput, verifySemantic } from './domain/semantic'

type Props = {
  a: Application
  update: (record: Application) => void
  token: string
  disconnect: () => void
  issues: ReturnType<typeof audit>
}
export function Auditor({ a, update, token, disconnect, issues }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, fail] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  const blocks = auditBlocks(a.original)
  const needs = issues.some((i) => i.confirm)
  const edited = a.document.some((s, i) => i > 0 && s.body !== a.original[i]?.body)
  const current = useRef(a)
  current.current = a
  async function check() {
    if (!token || busy) return
    const request = auditInput.safeParse({ blocks })
    if (!request.success)
      return fail('No se pueden compartir estos textos. Revisa las fuentes en este equipo.')
    setBusy(true)
    fail('')
    const controller = new AbortController()
    abort.current = controller
    try {
      const response = await fetch('/api/audit', {
        method: 'POST',
        redirect: 'error',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(request.data),
      })
      const data = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok) {
        if (response.status === 401 || response.status === 503) disconnect()
        return fail(
          typeof data?.error === 'string'
            ? data.error
            : 'No se pudo revisar. Puedes continuar con los controles locales.',
        )
      }
      const semantic = verifySemantic(data, request.data)
      update({ ...current.current, semantic, reviewed: false })
    } catch {
      if (!controller.signal.aborted)
        fail('No se pudo verificar la revisión. Prueba otra vez o revisa localmente.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="reviewPanel">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3>Auditor del CV</h3>
        <strong className={!issues.length || a.reviewed ? 'accent' : ''}>
          {a.reviewed && needs
            ? 'Revisión confirmada'
            : issues.length
              ? issues.length + ' alerta' + (issues.length === 1 ? '' : 's')
              : 'Sin alertas locales'}
        </strong>
      </div>
      <p className="mt-2">
        Control local de cambios, cifras, fechas, herramientas y omisiones frente al borrador inicial.
      </p>
      {issues.map((issue, i) => (
        <div className="aiCard" key={i}>
          <b>{issue.label}</b>
          <p>{issue.message}</p>
        </div>
      ))}
      {needs && (
        <>
          {[...new Set(issues.filter((i) => i.confirm).map((i) => i.index))].map((index) => {
            const s = a.original[index]
            if (!s || s.body === a.document[index].body) return null
            return (
              <details key={index}>
                <summary>Comparar bloque {index + 1} con el original</summary>
                <p className="whitespace-pre-wrap mb-3">{s.body}</p>
                <button
                  className="btn"
                  onClick={() =>
                    update({
                      ...a,
                      reviewed: false,
                      document: a.document.map((d, i) => (i === index ? s : d)),
                    })
                  }
                >
                  Restaurar bloque {index + 1}
                </button>
              </details>
            )
          })}
          <label className="confirmAudit">
            <input
              type="checkbox"
              checked={!!a.reviewed}
              onChange={(e) => update({ ...a, reviewed: e.target.checked })}
            />
            Revisé las alertas y confirmo que el contenido tiene respaldo.
          </label>
          {!a.reviewed && <p role="alert">Corrige o confirma los cambios antes de descargar.</p>}
        </>
      )}
      {blocks.length > 0 && (
        <details open={a.semantic ? true : undefined}>
          <summary>
            {a.semantic
              ? 'Revisión de Groq · ' +
                a.semantic.checks.filter((c) => c.verdict === 'respaldado').length +
                ' de ' +
                blocks.length +
                ' con respaldo'
              : 'Revisar significado y ortografía con Groq'}
          </summary>
          <p>
            Compara las propuestas de IA aceptadas con sus fuentes.{' '}
            {a.original.some((s) => s.localAchievement) &&
              'Los logros movidos al resumen quedan fuera del envío. '}
            {edited
              ? 'Las ediciones posteriores quedan fuera de esta revisión.'
              : 'Revisa también el sentido de cada frase.'}
          </p>
          {blocks.map((b) => {
            const c = a.semantic?.checks.find((c) => c.ref === b.ref)
            return (
              <div key={b.ref} className="aiCard">
                <b>{b.ref} · Propuesta inicial</b>
                <p>{b.claim}</p>
                <p>
                  Fuente · {sourceLabel(b.context)} · {b.source} {b.tools}
                </p>
                {c && (
                  <>
                    <b className="accent">{c.verdict === 'respaldado' ? 'Respaldado' : 'Revisar'}</b>
                    <p>
                      {c.comment.replace(/\bclaim\b/gi, 'texto').replace(/\bsource\b/gi, 'antecedente')}
                    </p>
                    <p>«{c.quote}»</p>
                  </>
                )}
              </div>
            )
          })}
          {!a.semantic &&
            (token ? (
              <>
                <p>
                  Solo se enviarán los fragmentos anteriores con sus referencias. Se usará una solicitud
                  adicional. Revisa que no contengan datos sensibles.
                </p>
                <button className="btn mt-3" disabled={busy} onClick={() => void check()}>
                  {busy ? 'Revisando…' : 'Autorizar revisión con Groq'}
                </button>
              </>
            ) : (
              <p>Conecta Groq en Configuración y vuelve a abrir este CV en Postulaciones.</p>
            ))}
          {error && <p role="alert">{error}</p>}
        </details>
      )}
    </div>
  )
}
