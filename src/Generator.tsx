import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { AIReview } from './AIReview'
import { AstraReview } from './Astra'
import { redact, verifyAnalysis, type Analysis } from './domain/ai'
import { sampleProfile } from './domain/examples'
import { hasFacts, type Application, type Offer, type Profile, type Section } from './domain/model'
import type { Matrix } from './domain/review-schema'
import { identify } from './domain/resume'

export function FlowHeading({
  step,
  title,
  description,
}: {
  step: 0 | 1 | 2
  title: string
  description: string
}) {
  return (
    <div className="flowHeading">
      <ol className="flowSteps" aria-label="Etapas del currículum" role="list">
        {['Oferta', 'Generación', 'Revisión'].map((label, index) => (
          <li key={label} aria-current={step === index ? 'step' : undefined}>
            <span>{index + 1}</span> {label}
          </li>
        ))}
      </ol>
      <h1 tabIndex={-1}>{title}</h1>
      <p>{description}</p>
    </div>
  )
}

type Props = {
  active: boolean
  draft: Offer
  profile: Profile
  resume?: Application
  save: (offer: Offer, demo: boolean, doc?: Section[], matrix?: Matrix) => void
  token: string
  disconnect: () => void
  cloud?: boolean
}

export function Generator({ active, draft, profile, resume, save, token, disconnect, cloud }: Props) {
  const [astra, startAstra] = useState(false)
  const [panel, showPanel] = useState<'astra' | 'groq' | null>(null)
  const [advanced, showAdvanced] = useState(false)
  const [example] = useState(sampleProfile)
  const [result, analyzed] = useState<Analysis | null>(null)
  const [busy, loading] = useState(false)
  const [error, fail] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  const demo = !profile.name.trim() || !hasFacts(profile)
  const offer = identify(draft)
  const isAstra = token.startsWith('astra_')
  const canUseAstra = isAstra && !demo
  const astraLabel = astra ? 'Retomar Astra' : 'Preparar con Astra'
  const localLabel = demo ? 'Usar perfil de ejemplo' : 'Crear borrador local'

  async function analyze() {
    if (request.current) return
    if (isAstra) {
      startAstra(true)
      showPanel('astra')
      return
    }
    if (result) {
      showPanel('groq')
      return
    }
    if (!token) return
    const controller = new AbortController()
    request.current = controller
    loading(true)
    fail('')
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        redirect: 'error',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ text: draft.text }),
      })
      const body = await res.json()
      if (controller.signal.aborted) return
      if (!res.ok) {
        if (res.status === 401 || res.status === 503) disconnect()
        fail(typeof body?.error === 'string' ? body.error : 'No se pudo analizar la oferta.')
        return
      }
      analyzed(verifyAnalysis(body, redact(draft.text.trim()), false))
      showPanel('groq')
    } catch {
      if (!controller.signal.aborted)
        fail('No se pudo validar el análisis. Puedes crear un borrador local.')
    } finally {
      request.current = null
      if (!controller.signal.aborted) loading(false)
    }
  }

  return (
    <>
      {active && (
        <>
          <FlowHeading
            step={1}
            title="Prepara tu CV"
            description={[offer.role, offer.company].filter(Boolean).join(' · ')}
          />
          <section className="box flowCard">
            <h2>
              {resume
                ? 'CV guardado para esta oferta'
                : demo && cloud
                  ? 'Completa tu perfil'
                  : demo
                    ? 'Elige cómo empezar'
                    : 'Tu perfil está listo'}
            </h2>
            <p>
              {resume
                ? 'Puedes retomar la revisión con las ediciones que ya guardaste.'
                : cloud
                  ? demo
                    ? 'Agrega tu nombre y confirma al menos un antecedente para generar el CV.'
                    : 'Elige los antecedentes y revisa el costo antes de autorizar la redacción.'
                  : demo
                    ? 'Prueba con un perfil ficticio o completa tu nombre y un resumen o antecedente confirmado.'
                    : 'El borrador ordena tus antecedentes confirmados según la oferta.'}
            </p>
            <div className="flowActions">
              <a className="subtle" href="#generar">
                <ArrowLeft /> Volver a la oferta
              </a>
              {resume ? (
                <a className="btn primary" href={'#generar/revisar/' + resume.id}>
                  Retomar la revisión <ArrowRight />
                </a>
              ) : cloud ? (
                <button className="btn primary" disabled={!canUseAstra} onClick={() => void analyze()}>
                  {astraLabel} <ArrowRight />
                </button>
              ) : (
                <button className="btn primary" disabled={busy} onClick={() => save(offer, demo)}>
                  {localLabel} <ArrowRight />
                </button>
              )}
            </div>
            {demo && (
              <a className="subtle accent" href="#perfil">
                Completar mi perfil
              </a>
            )}
            {cloud ? (
              !isAstra && <p role="status">Astra no está disponible. Revisa Configuración.</p>
            ) : (
              <p className="privacy">
                <ShieldCheck /> El borrador local se crea en este equipo y cuesta $0.
              </p>
            )}
          </section>
          {(cloud ? resume && canUseAstra : resume || token || result) && (
            <details
              className="flowOptions"
              open={advanced}
              onToggle={(event) => showAdvanced(event.currentTarget.open)}
            >
              <summary>{resume ? 'Crear otro CV para esta oferta' : 'Opciones con IA'}</summary>
              <div className="grid gap-2">
                {resume && !cloud && (
                  <button
                    className="btn justify-self-start"
                    disabled={busy}
                    onClick={() => save(offer, demo)}
                  >
                    {localLabel}
                  </button>
                )}
                {(token || result) && (
                  <>
                    <p>
                      {isAstra
                        ? 'Revisa los datos y el costo de Astra y Sol antes de autorizar.'
                        : 'Analizar con Groq enviará la descripción de la oferta y usará una solicitud. Quita datos sensibles antes de continuar.'}
                    </p>
                    {demo && <p>Se usará el perfil ficticio de ejemplo para preparar este CV.</p>}
                    <button
                      className="btn justify-self-start"
                      disabled={busy}
                      onClick={() => void analyze()}
                    >
                      {isAstra ? astraLabel : result ? 'Retomar Groq' : 'Analizar con Groq'}
                    </button>
                  </>
                )}
              </div>
            </details>
          )}
          {busy && <p role="status">Analizando con Groq…</p>}
          {error && <p role="alert">{error}</p>}
        </>
      )}
      {astra && (
        <AstraReview
          demo={demo}
          cloud={cloud}
          token={token}
          profile={demo ? example : profile}
          offer={offer}
          visible={active && panel === 'astra'}
          close={() => showPanel(null)}
          finish={(doc, matrix) => {
            showPanel(null)
            startAstra(false)
            save(offer, demo, doc, matrix)
          }}
        />
      )}
      {result && (
        <AIReview
          result={result}
          profile={profile}
          demo={demo}
          offer={identify({
            ...draft,
            role: draft.role || result.role,
            company: draft.company || result.company,
          })}
          token={token}
          disconnect={disconnect}
          visible={active && panel === 'groq'}
          close={() => showPanel(null)}
          finish={(offer, doc, matrix) => {
            showPanel(null)
            analyzed(null)
            save(offer, demo, doc, matrix)
          }}
        />
      )}
    </>
  )
}
