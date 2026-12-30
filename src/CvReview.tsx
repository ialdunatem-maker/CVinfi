import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Download, FileText, Pencil } from 'lucide-react'
import { Auditor } from './Auditor'
import { Compatibility } from './Compatibility'
import { Keywords } from './Keywords'
import { PagePreview, type PreviewRows } from './PagePreview'
import { audit } from './domain/audit'
import { pdf, word } from './domain/download'
import { sourceLabel, type Application } from './domain/model'
import { designs, pageLayout } from './domain/page'
import { Field } from './ui'

type Props = {
  a: Application
  update: (a: Application) => void
  token: string
  disconnect: () => void
  inFlow?: boolean
}

export function CvReview({ a, update, token, disconnect, inFlow }: Props) {
  const [edit, toggle] = useState(false)
  const [error, fail] = useState('')
  const [busy, setBusy] = useState('')
  const [showAudit, setShowAudit] = useState(false)
  const issues = audit(a)
  const blocked = !a.reviewed && issues.some((i) => i.confirm)
  const astra = a.original[1]?.astra
  const groq = a.original.some((s) => s.basis)
  const changed = a.document.some((section, i) => section.body !== a.original[i]?.body)
  async function exportFile(format: 'PDF' | 'Word') {
    if (blocked || busy) return
    setBusy(format)
    fail('')
    try {
      await (format === 'PDF' ? pdf : word)(a.document, a.demo)
    } catch (e) {
      fail(
        e instanceof Error && /^(Hay caracteres|El contenido excede)/.test(e.message)
          ? e.message
          : 'No se pudo descargar el archivo. Vuelve a intentarlo.',
      )
    } finally {
      setBusy('')
    }
  }
  return (
    <section className={inFlow ? 'box cvReview' : 'cvReview'}>
      {inFlow && (
        <a className="subtle" href="#generar/preparar">
          <ArrowLeft /> Volver a generación
        </a>
      )}
      <div className="reviewHeader">
        <div>
          <h2>Descarga tu CV</h2>
          <p>El CV queda guardado en Postulaciones.</p>
        </div>
        <div className="downloadActions" aria-label="Formatos de descarga" role="group">
          <button
            className="btn primary"
            disabled={!!busy || blocked}
            onClick={() => void exportFile('PDF')}
          >
            <Download /> PDF
          </button>
          <button className="btn" disabled={!!busy || blocked} onClick={() => void exportFile('Word')}>
            <FileText /> Word
          </button>
        </div>
      </div>
      {busy && <p role="status">Preparando {busy}…</p>}
      {error && <p role="alert">{error}</p>}
      {blocked && <p role="status">Revisa las alertas para habilitar PDF y Word.</p>}
      <div className="reviewTools">
        <p>
          {a.demo && 'Perfil ficticio · '}
          {astra
            ? [
                astra.reviewed ? 'Astra y Sol' : 'Astra',
                astra.regenerated && 'Perfil alternativo con Astra',
                astra.onePage && designs[astra.design ?? 'moderno'],
                'US$ ' + astra.usd.toFixed(6),
              ]
                .filter(Boolean)
                .join(' · ')
            : groq
              ? 'Redacción con Groq revisada'
              : 'Borrador local'}
        </p>
        <button className="btn" aria-controls="cv-content" onClick={() => toggle(!edit)}>
          {edit ? (
            <>
              <Check /> Vista previa
            </>
          ) : (
            <>
              <Pencil /> Editar CV
            </>
          )}
        </button>
      </div>
      <details
        className="reviewOption"
        open={blocked || showAudit}
        onToggle={(event) => setShowAudit(event.currentTarget.open)}
      >
        <summary>{blocked ? 'Alertas por revisar' : 'Auditoría del CV'}</summary>
        <Auditor a={a} update={update} issues={issues} token={token} disconnect={disconnect} />
      </details>
      <div id="cv-content">
        {edit ? (
          <div className="grid gap-3 my-5">
            <p>Las ediciones se guardan en este CV. Comprueba que cada afirmación tenga respaldo.</p>
            {a.document.map((s, i) => (
              <Field
                key={i}
                multi
                label={s.heading || (i ? 'Antecedente' : 'Datos personales')}
                value={s.body}
                limit={6500}
                set={(body) =>
                  update({
                    ...a,
                    reviewed: false,
                    document: a.document.map((r, j) => (j === i ? { ...r, body } : r)),
                  })
                }
              />
            ))}
          </div>
        ) : (
          <>
            {a.document[1]?.astra?.onePage && <LayoutPreview doc={a.document} demo={a.demo} />}
            <article className="paper" aria-label="Contenido del currículum">
              {a.demo && <strong>EJEMPLO · DATOS FICTICIOS</strong>}
              {a.document.map(
                (s, i) =>
                  s.body.trim() && (
                    <section key={i}>
                      {s.heading && <h4>{s.heading}</h4>}
                      <div className={i === 0 ? 'nameLine' : ''}>{s.body}</div>
                    </section>
                  ),
              )}
            </article>
          </>
        )}
      </div>
      <details className="reviewOption">
        <summary>Fuentes y revisión ATS</summary>
        {a.matrix && <Compatibility matrix={a.matrix} update={(matrix) => update({ ...a, matrix })} />}
        {a.matrix && (
          <Keywords offer={astra ? a.offer.text : undefined} matrix={a.matrix} doc={a.document} />
        )}
        {astra && (
          <details className="reviewPanel">
            <summary>Fuentes del CV aprobado</summary>
            {a.original.map(
              (s, i) =>
                s.astra && (
                  <div className="aiCard" key={i}>
                    <b>{s.heading || s.astra.sources[0]?.title}</b>
                    <p>{s.body}</p>
                    {s.astra.sources.map((f, k) => (
                      <p className="whitespace-pre-wrap" key={k}>
                        Ficha original · {f.body}
                      </p>
                    ))}
                  </div>
                ),
            )}
          </details>
        )}
        {groq && (
          <details>
            <summary>Fuentes de la redacción con IA</summary>
            <p>Respaldan las propuestas iniciales. Revisa también tus ediciones posteriores.</p>
            {a.original.map(
              (s, i) =>
                s.basis && (
                  <div key={i} className="my-3">
                    <b>
                      {s.summaryPart || s.heading === 'Perfil profesional' ? 'Resumen' : 'Ficha'} ·{' '}
                      {s.basis.title}
                    </b>
                    <p>{sourceLabel(s.basis.context)}</p>
                    {s.proposal && <p className="accent">{s.proposal}</p>}
                    {s.secondStage && (
                      <p>
                        Otra etapa agregada en este equipo · {s.secondStage.title} ·{' '}
                        {s.secondStage.achievement}
                      </p>
                    )}
                    {s.localAchievement && (
                      <p>Logro de la ficha agregado en este equipo · {s.localAchievement}</p>
                    )}
                    <p>
                      {s.basis.detail} {s.basis.tools}
                    </p>
                  </div>
                ),
            )}
          </details>
        )}
        {changed && (
          <details>
            <summary>Comparar con el borrador inicial</summary>
            {a.original.map((s, i) => (
              <p key={i} className="my-3 whitespace-pre-wrap">
                {s.heading} {s.body}
              </p>
            ))}
          </details>
        )}
      </details>
      {inFlow && (
        <div className="flowActions">
          <a className="subtle" href="#postulaciones">
            Ir a Postulaciones <ArrowRight />
          </a>
        </div>
      )}
    </section>
  )
}

function LayoutPreview({ doc, demo }: { doc: Application['document']; demo: boolean }) {
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<PreviewRows>()
  const [error, fail] = useState('')
  useEffect(() => {
    if (!open) return
    let current = true
    setRows(undefined)
    fail('')
    void pageLayout(doc, demo)
      .then(({ rows }) => {
        if (current) setRows(rows)
      })
      .catch(() => {
        if (current)
          fail(
            'No se pudo mostrar el diseño A4. Revisa el texto y corrige símbolos o contenido extenso.',
          )
      })
    return () => {
      current = false
    }
  }, [doc, demo, open])
  return (
    <details className="reviewOption" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Vista previa del diseño A4</summary>
      {error ? (
        <p role="alert">{error}</p>
      ) : rows ? (
        <PagePreview rows={rows} />
      ) : (
        <p role="status">Preparando vista previa…</p>
      )}
    </details>
  )
}
