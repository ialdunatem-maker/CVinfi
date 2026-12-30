import { useRef, useState, useEffect } from 'react'
import {
  AlignLeft,
  ArrowRight,
  Bookmark,
  Clipboard,
  FilePenLine,
  Image as ImageIcon,
  Link2,
  LoaderCircle,
  ShieldCheck,
  Upload,
  X,
  FlaskConical,
} from 'lucide-react'
import { blankOffer, MAX, type Offer } from './domain/model'
import { examples } from './domain/examples'
import { identify } from './domain/resume'
import { readLink, recognize, safeUrl } from './domain/import'
import { Field, Modal } from './ui'

const modes = [
  ['Pegar texto', AlignLeft],
  ['Captura', ImageIcon],
  ['Enlace', Link2],
  ['Manual', FilePenLine],
] as const
type Props = {
  draft: Offer
  cloud: boolean
  set: (d: Offer) => void
  save: (d: Offer) => void
  next: () => void
}
export function offerError(d: Offer) {
  if (d.url) {
    try {
      safeUrl(d.url)
    } catch {
      return 'Ingresa un enlace HTTPS válido o bórralo en Enlace.'
    }
  }
  return d.text.trim().length < 20 ? 'Agrega una descripción de al menos 20 caracteres.' : ''
}

export function OfferForm({ draft: d, cloud, set, save, next }: Props) {
  const [mode, tab] = useState(0)
  const [sources, showSources] = useState(false)
  const [error, fail] = useState('')
  const [busy, loading] = useState('')
  const [replace, confirm] = useState<Offer | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const current = useRef(d)
  current.current = d
  const job = useRef(0)
  useEffect(
    () => () => {
      job.current++
    },
    [],
  )
  const update = (patch: Partial<Offer>) => {
    fail('')
    set({ ...d, ...patch })
  }
  const textMode = mode === 0 || mode === 3
  function load(o: Offer) {
    set(o)
    tab(0)
    fail('')
    confirm(null)
    requestAnimationFrame(() => {
      const field = input.current
      if (!field) return
      field.focus()
      field.setSelectionRange(0, 0)
      field.scrollTop = 0
    })
  }
  function tryLoad(o: Offer) {
    if (d.text.trim() || d.url || d.role || d.company) confirm(o)
    else load(o)
  }
  async function paste() {
    const id = ++job.current
    try {
      const text = await navigator.clipboard.readText()
      if (id !== job.current || current.current !== d) return
      if (!text.trim() || text.length > MAX) return fail('Copia entre 1 y 12.000 caracteres.')
      if (d.text) tryLoad({ ...blankOffer, text })
      else update({ text })
    } catch {
      if (id === job.current) {
        fail('Pega el texto directamente con Ctrl + V o mantén presionado el campo.')
        input.current?.focus()
      }
    }
  }
  async function extract(file?: File) {
    const id = ++job.current
    loading(file ? 'Preparando lectura…' : 'Consultando enlace…')
    fail('')
    try {
      const data = file
        ? await recognize(file, (s) => {
            if (job.current === id) loading(s)
          })
        : await readLink(d.url)
      if (id !== job.current) return
      if (data.text.length > MAX)
        return fail('El texto supera los 12.000 caracteres. Pega las partes más relevantes.')
      const next = { ...blankOffer, url: d.url, ...data }
      if (d.text || d.company || d.role) confirm(next)
      else load(next)
    } catch (e) {
      if (job.current === id)
        fail(
          e instanceof Error && /^(Usa|Este sitio|Recorta|No pudimos|El texto)/.test(e.message)
            ? e.message
            : 'No se pudo leer la oferta. Prueba con texto o captura.',
        )
    } finally {
      if (job.current === id) loading('')
    }
  }
  function ready() {
    const message = offerError(d)
    fail(message)
    if (!message) return true
    if (message.startsWith('Ingresa')) {
      showSources(true)
      tab(2)
    } else {
      if (!textMode) tab(0)
      requestAnimationFrame(() => input.current?.focus())
    }
    return false
  }
  const count = (n: number) => n.toLocaleString('es-CL')
  return (
    <>
      <section className="box generator">
        <details
          className="offerSources"
          open={sources}
          onToggle={(e) => showSources(e.currentTarget.open)}
        >
          <summary>Captura, enlace o datos del cargo</summary>
          <div className="tabs">
            {modes.map(([label, Icon], i) => (
              <button
                aria-pressed={mode === i}
                key={label}
                disabled={!!busy}
                onClick={() => {
                  tab(i)
                  fail('')
                }}
              >
                <Icon />
                {label}
              </button>
            ))}
          </div>
        </details>
        {mode === 3 && (
          <div className="fields mb-4">
            <Field label="Cargo" value={d.role} set={(role) => update({ role })} />
            <Field label="Empresa" value={d.company} set={(company) => update({ company })} />
          </div>
        )}
        {textMode ? (
          <>
            <label htmlFor="offer-text" className="mb-2">
              Descripción de la oferta
            </label>
            <div className="writing">
              <textarea
                id="offer-text"
                ref={input}
                value={d.text}
                disabled={!!busy}
                aria-describedby={error ? 'offer-error' : undefined}
                maxLength={MAX}
                placeholder={
                  mode === 3
                    ? 'Describe las funciones, requisitos y herramientas del cargo…'
                    : 'Pega aquí la descripción completa de la oferta laboral…'
                }
                onChange={(e) =>
                  update({
                    text: e.target.value,
                    ...(d.example && mode === 0 ? { role: '', company: '', example: false } : {}),
                  })
                }
              />
              <div className="flex justify-between items-center gap-1">
                {d.text ? (
                  <button className="subtle" disabled={!!busy} onClick={() => tryLoad(blankOffer)}>
                    <X /> Limpiar
                  </button>
                ) : (
                  <button className="paste" onClick={paste}>
                    <Clipboard /> Pegar del portapapeles
                  </button>
                )}
                <span className="counter">
                  {count(d.text.length)} / {count(MAX)}
                </span>
              </div>
            </div>
          </>
        ) : mode === 1 ? (
          <label
            className="drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              if (!busy && e.dataTransfer.files[0]) void extract(e.dataTransfer.files[0])
            }}
          >
            <Upload />
            <b>Selecciona o arrastra una captura</b>
            <span>PNG, JPG o WebP · Hasta 8 MB</span>
            <span>El texto se reconoce en este dispositivo.</span>
            <input
              disabled={!!busy}
              className="sr-only"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void extract(file)
                e.target.value = ''
              }}
            />
          </label>
        ) : (
          <div className="linkInput grid gap-4">
            <Field
              label="Enlace público de la oferta"
              type="url"
              limit={2048}
              value={d.url}
              set={(url) => update({ url })}
              placeholder="https://…"
            />
            <p>
              Importación directa para jobs.lever.co cuando el sitio lo permita. Para otros portales,
              conserva el enlace y pega la descripción o sube una captura.
            </p>
            <div className="flex gap-2 flex-wrap">
              <button className="btn" disabled={!!busy} onClick={() => void extract()}>
                <Link2 /> Leer enlace
              </button>
              <button
                className="subtle"
                disabled={!!busy}
                onClick={() => {
                  tab(0)
                  fail('')
                }}
              >
                Pegar descripción <ArrowRight />
              </button>
            </div>
          </div>
        )}
        {d.example && (
          <p className="note">
            <FlaskConical />
            Oferta de ejemplo · {d.company}
          </p>
        )}
        {error && (
          <p role="alert" id="offer-error" className="mt-3">
            {error}
          </p>
        )}
        <div className="bottomRow">
          <span className="privacy">
            <ShieldCheck />
            {cloud
              ? 'El borrador se guarda en tu espacio privado.'
              : 'El borrador se guarda en este navegador.'}
          </span>
          <button className="btn primary generate" disabled={!!busy} onClick={() => ready() && next()}>
            {busy ? (
              <>
                <LoaderCircle className="spin" />
                {busy}
              </>
            ) : (
              <>
                Continuar
                <ArrowRight />
              </>
            )}
          </button>
        </div>
      </section>
      <div className="offerExtras">
        <button className="subtle" disabled={!!busy} onClick={() => ready() && save(identify(d))}>
          <Bookmark /> Guardar oferta
        </button>
        <details>
          <summary>Ofertas de ejemplo</summary>
          <div className="grid gap-2 sm:grid-cols-2">
            {examples.map((o) => (
              <button className="sample" key={o.company} disabled={!!busy} onClick={() => tryLoad(o)}>
                <span className="grow">
                  <b>{o.role}</b>
                  <small>{o.company}</small>
                </span>
                <ArrowRight />
              </button>
            ))}
          </div>
        </details>
      </div>
      {replace && (
        <Modal title={replace.text ? 'Reemplazar oferta' : 'Limpiar oferta'} close={() => confirm(null)}>
          <p>El borrador actual se eliminará. Las ofertas guardadas seguirán en Postulaciones.</p>
          <div className="actions">
            <button className="btn" onClick={() => confirm(null)}>
              Cancelar
            </button>
            <button className="btn primary" onClick={() => load(replace)}>
              Continuar
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
