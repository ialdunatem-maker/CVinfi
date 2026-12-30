import { Compatibility } from './Compatibility'
import { buildMatrix } from './domain/matrix'
import type { Matrix } from './domain/review-schema'
import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Modal } from './ui'
import { sourceLabel, type Offer, type Profile, type Section } from './domain/model'
import type { Analysis } from './domain/ai'
import { sampleProfile } from './domain/examples'
import { compose } from './domain/resume'
import { candidates, verifyWriting, writingInput } from './domain/writing'
import { applyChanges, changesFor, keepSummary, targetName } from './domain/adapt'
import { Keywords } from './Keywords'

type Props = {
  offer: Offer
  result: Analysis
  profile: Profile
  demo: boolean
  token: string
  disconnect: () => void
  finish: (offer: Offer, doc: Section[], matrix: Matrix) => void
  close: () => void
  visible: boolean
}
export function AIReview({
  offer,
  result,
  profile,
  demo,
  token,
  disconnect,
  finish,
  close,
  visible,
}: Props) {
  const [person] = useState(() => (demo ? sampleProfile() : profile))
  const [matrix, setMatrix] = useState(() => buildMatrix(person, offer.text, result))
  const [base] = useState(() => compose(person, offer, result.keywords))
  const [entries] = useState(() => candidates(person, base, offer.text))
  const [selected, select] = useState(() => entries.slice(0, 1).filter((e) => !e.job.context))
  const [changes, show] = useState<ReturnType<typeof changesFor> | null>(null)
  const [accepted, accept] = useState<number[]>([])
  const [career, setCareer] = useState(false)
  const [promote, setPromote] = useState(false)
  const [target, setTarget] = useState(false)
  const [compact, setCompact] = useState(false)
  const [sending, send] = useState(false)
  const [error, fail] = useState('')
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  if (!demo && profile !== person)
    return (
      <Modal title="Cambió tu perfil" close={close} visible={visible}>
        <p>Vuelve a generar el CV para revisar los antecedentes vigentes.</p>
        <button className="btn primary mt-4" onClick={close}>
          Volver a la oferta
        </button>
      </Modal>
    )
  async function write() {
    if (sending || !token) return
    const request = writingInput.safeParse({ text: offer.text, jobs: selected.map((e) => e.job) })
    if (!request.success) return fail('Elige entre una y tres fichas.')
    fail('')
    send(true)
    const controller = new AbortController()
    abort.current = controller
    try {
      const response = await fetch('/api/write', {
        method: 'POST',
        redirect: 'error',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(request.data),
      })
      const body = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok) {
        if (response.status === 401 || response.status === 503) disconnect()
        return fail(
          typeof body?.error === 'string'
            ? body.error
            : 'No se pudo redactar. Puedes continuar en modo local.',
        )
      }
      const draft = verifyWriting(body, request.data)
      const next = changesFor(person, base, selected, draft)
      if (!next.length)
        return fail('La redacción coincide con tu perfil. Puedes crear el borrador local.')
      show(next)
    } catch {
      if (!controller.signal.aborted)
        fail('No se pudo verificar la propuesta. Revisa las fuentes o crea el borrador local.')
    } finally {
      send(false)
    }
  }
  const local = (
    <button className="btn" disabled={sending} onClick={() => finish(offer, base, matrix)}>
      Crear borrador local
    </button>
  )
  const company = targetName(offer.company)
  const preview = applyChanges(base, changes?.filter((_, i) => accepted.includes(i)) ?? [], {
    career,
    promote,
    compact,
    company: target ? company : '',
  })
  if (changes)
    return (
      <Modal key="review" wide title="Revisa la redacción" close={close} visible={visible}>
        <p>
          Compara cada propuesta con su fuente. Marca solo las que sean fieles a tu experiencia. El resto
          quedará como estaba en tu perfil.
        </p>
        {changes.some((c) => c.summary) && (
          <div className="mt-3">
            <p>
              {keepSummary(person.summary)
                ? 'Tu resumen contiene cifras. Agregaremos las frases que aceptes antes del texto actual para conservarlas.'
                : 'Las frases que aceptes formarán el resumen de este CV. Si no aceptas ninguna, conservarás tu resumen actual.'}
            </p>
            {person.summary && (
              <p>
                <b>Resumen actual</b> · {person.summary}
              </p>
            )}
          </div>
        )}
        {changes.map(({ section, proposal, summary, other, highlight, compact: shorter }, i) => (
          <section key={i} className="aiCard">
            <h3>{summary ? 'Perfil profesional' : section.basis?.title}</h3>
            <p>
              <b>Fuente · {section.basis?.title}</b>
            </p>
            <p>{sourceLabel(section.basis?.context)}</p>
            <p>
              {section.basis?.detail} {section.basis?.tools}
            </p>
            <p className="accent">
              <b>Propuesta de Groq</b>
            </p>
            <p>{proposal}</p>
            <label>
              <input
                type="checkbox"
                checked={accepted.includes(i)}
                onChange={(e) => {
                  if (highlight && !e.target.checked) setPromote(false)
                  if (summary && !e.target.checked) {
                    setTarget(false)
                    setCareer(false)
                  }
                  if (!e.target.checked && (summary || shorter)) setCompact(false)
                  accept(e.target.checked ? [...accepted, i] : accepted.filter((n) => n !== i))
                }}
              />
              {summary
                ? changes.filter((c) => c.summary).length === 1
                  ? 'Confirmo el resumen'
                  : 'Incluir en el resumen · ' + section.basis?.title
                : 'Confirmo el cambio · ' + section.basis?.title}
            </label>
            {shorter &&
              accepted.includes(i) &&
              changes.some(
                (c, n) => c.summary && c.section.source === section.source && accepted.includes(n),
              ) && (
                <div className="grid gap-2 border-t pt-3 mt-1">
                  <label>
                    <input
                      type="checkbox"
                      checked={compact}
                      onChange={(e) => setCompact(e.target.checked)}
                    />
                    Evitar repetir la función del resumen
                  </label>
                  <p>La frase «{shorter.removed}» ya está representada en el resumen.</p>
                  <p>
                    <b>{compact ? 'Así quedará' : 'Versión breve'}</b> · {shorter.section.proposal}
                  </p>
                </div>
              )}
            {highlight && (
              <div className="grid gap-2 border-t pt-3 mt-1">
                <b>Logro confirmado · Solo en tu equipo</b>
                <p>{highlight.text}</p>
                <label>
                  <input
                    type="checkbox"
                    disabled={!accepted.includes(i)}
                    checked={promote && accepted.includes(i)}
                    onChange={(e) => {
                      setPromote(e.target.checked)
                      setCareer(false)
                    }}
                  />
                  Mover este logro al resumen
                </label>
                <p>
                  {accepted.includes(i)
                    ? 'La cifra quedará una sola vez en este CV. El perfil se mantiene intacto.'
                    : 'Confirma el resumen para activar esta opción.'}
                </p>
              </div>
            )}
            {summary &&
              !section.basis?.context &&
              company &&
              changes.filter((c) => c.summary).length === 1 && (
                <label>
                  <input
                    type="checkbox"
                    checked={target}
                    disabled={!accepted.includes(i)}
                    onChange={(e) => {
                      setTarget(e.target.checked)
                      setCareer(false)
                    }}
                  />
                  Incluir mi cargo y personalizar el perfil para {company}
                </label>
              )}
            {other && target && promote && accepted.includes(i) && (
              <div>
                <label>
                  <input
                    type="checkbox"
                    checked={career}
                    onChange={(e) => setCareer(e.target.checked)}
                  />
                  Conectar otra etapa y mover su logro al resumen
                </label>
                <p>
                  Solo en tu equipo · {other.stage.title} · {other.stage.achievement}
                </p>
                {career && !preview.some((s) => s.secondStage) && (
                  <p role="alert">
                    El logro se mantiene en el empleo. Revisa el largo del resumen y la fuente.
                  </p>
                )}
              </div>
            )}
            {summary && accepted.includes(i) && (
              <p role="status">
                <b>Así quedará</b> ·{' '}
                {preview
                  .filter((s) => s.summaryPart && s.source === section.source)
                  .map((s) => (
                    <span key={s.source}>
                      {s.targetCompany && s.heading.includes(' · ') && (
                        <strong>
                          {s.heading}
                          <br />
                        </strong>
                      )}
                      {s.body}
                    </span>
                  ))}
              </p>
            )}
          </section>
        ))}
        <Keywords matrix={matrix} doc={preview} />
        <div className="actions">
          {local}
          <button
            className="btn primary"
            disabled={!accepted.length}
            onClick={() => finish(offer, preview, matrix)}
          >
            Aplicar al CV ({accepted.length})
          </button>
        </div>
      </Modal>
    )
  const card = (e: (typeof entries)[number]) => (
    <div className="aiCard" key={e.source}>
      <label>
        <input
          type="checkbox"
          checked={selected.includes(e)}
          disabled={sending || (selected.length >= 3 && !selected.includes(e))}
          onChange={(ev) => {
            fail('')
            select(ev.target.checked ? [...selected, e] : selected.filter((x) => x !== e))
          }}
        />
        {e.title}
      </label>
      <p>
        {e.job.context?.kind === 'Competencia'
          ? 'Competencia · ' + e.job.context.practice
          : sourceLabel(e.job.context)}
      </p>
      {!!e.matches.length && (
        <p className="accent">Coincide con la oferta · {e.matches.slice(0, 6).join(', ')}</p>
      )}
      <p className="whitespace-pre-wrap">{e.job.detail}</p>
      {e.job.tools && <p>Herramientas · {e.job.tools}</p>}
    </div>
  )
  return (
    <Modal key="selection" wide title="Análisis de la oferta · Groq" close={close} visible={visible}>
      <h3>{[offer.role, offer.company].filter(Boolean).join(' · ')}</h3>
      <p>{result.objective || result.responsibilities.join(' ')}</p>
      {result.keywords.length > 0 && (
        <p className="mt-3">
          <b>Palabras clave</b> · {result.keywords.join(' · ')}
        </p>
      )}
      <h3 className="mt-4">Requisitos y citas de la oferta</h3>
      <p>
        CVinfi contrasta la respuesta de Groq con el aviso. Revisa las prioridades y posibles omisiones.
      </p>
      {!result.requirements.length && (
        <p>No se identificaron requisitos con respaldo literal. Revisa el aviso original.</p>
      )}
      {(['obligatorio', 'deseable', 'sin especificar'] as const).map((priority) => {
        const rows = result.requirements.filter((r) => r.priority === priority)
        if (!rows.length) return null
        return (
          <div key={priority} className="aiCard">
            <b className="accent">
              {
                {
                  obligatorio: 'Obligatorios',
                  deseable: 'Deseables',
                  'sin especificar': 'Prioridad sin especificar',
                }[priority]
              }
            </b>
            {[...new Set(rows.map((r) => r.evidence))].map((cite) => (
              <div key={cite}>
                <b>
                  {rows
                    .filter((r) => r.evidence === cite)
                    .map((r) => r.name)
                    .join(' · ')}
                </b>
                <p>«{cite}»</p>
              </div>
            ))}
          </div>
        )
      })}
      <details>
        <summary>Revisar la oferta original</summary>
        <p className="whitespace-pre-wrap">{offer.text}</p>
      </details>
      <Compatibility matrix={matrix} update={setMatrix} />
      <h3 className="mt-4">Personaliza tu CV con Groq</h3>
      {entries.length > 0 ? (
        <>
          <p>
            Elige hasta tres fichas. Para conectar dos etapas, marca dos empleos con fechas separadas y
            logros con cifras. Priorizamos los empleos relacionados con el aviso y sus requisitos
            obligatorios. Los estudios y proyectos conservan su sección. Revisa que no incluyan
            información sensible.
          </p>
          {entries.slice(0, 3).map(card)}
          {entries.length > 3 && (
            <details>
              <summary>Ver más fichas ({entries.length - 3})</summary>
              {entries.slice(3).map(card)}
            </details>
          )}
          <p role="status" className="mt-3">
            <b>Selección · {selected.length} de 3</b> {selected.map((e) => e.title).join(' · ')}
          </p>
          <p>
            Al autorizar, Groq recibirá en una solicitud el detalle, las herramientas, el tipo y la
            práctica de las fichas marcadas, el nombre de cada competencia seleccionada y las palabras
            compartidas con la oferta. Las respuestas de entrevista, evidencias y campos de logros se
            quedan en tu equipo.
          </p>
        </>
      ) : (
        <p>
          Para redactar con IA, confirma una ficha con detalle en Mi perfil. Puedes crear tu CV local
          ahora.
        </p>
      )}
      <details>
        <summary>¿Qué fichas se pueden usar?</summary>
        <p>
          Empleos, proyectos con práctica definida, competencias y formación con detalle de 10 a 1.200
          caracteres y herramientas de hasta 300. Filtramos indicios de contacto, cifras y negaciones. En
          proyectos, estudios y competencias solo se pueden destacar o reordenar frases completas. El
          borrador local conserva todos los antecedentes aptos para el CV.
        </p>
      </details>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        {local}
        {entries.length > 0 && (
          <button
            className="btn primary"
            disabled={sending || !selected.length || !token}
            onClick={() => void write()}
          >
            <Sparkles />
            {sending ? 'Redactando…' : 'Autorizar y redactar'}
          </button>
        )}
      </div>
    </Modal>
  )
}
