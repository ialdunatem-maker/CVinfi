import { useState, useEffect, useRef } from 'react'
import { CircleCheck, ExternalLink, LoaderCircle, ShieldCheck } from 'lucide-react'
import { checked } from './domain/ai'

type Props = { token: string; setToken: (value: string) => void }
export function GroqConnection({ token, setToken }: Props) {
  const [value, set] = useState('')
  const [error, fail] = useState('')
  const [busy, loading] = useState(false)
  const [advanced, change] = useState(false)
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const valid = advanced
    ? /^(?!gsk_|win_|sk-|astra_)[A-Za-z0-9_-]{32,180}$/.test(value)
    : /^\d{8}$/.test(value)
  async function connect() {
    if (busy || !valid) return
    const abort = new AbortController()
    active.current = abort
    const credential = value
    set('')
    loading(true)
    fail('')
    try {
      const res = await fetch('/api/groq/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + credential },
        body: '{}',
        signal: abort.signal,
        redirect: 'error',
        cache: 'no-store',
      })
      const body = await res.json()
      if (!res.ok) {
        fail(typeof body?.error === 'string' ? body.error : 'La prueba de conexión falló.')
        return
      }
      const result = checked.parse(body)
      if (!advanced && !result.session) throw Error()
      if (!abort.signal.aborted) setToken(result.session ?? credential)
    } catch {
      if (!abort.signal.aborted)
        fail(
          'No pudimos verificar la conexión. Comprueba que CVinfi siga abierto e inténtalo nuevamente.',
        )
    } finally {
      loading(false)
    }
  }
  return (
    <section className="box grid gap-4 mb-5">
      <h2 className="flex items-center gap-2">
        <ShieldCheck className="accent" /> Groq · GPT-OSS 120B
      </h2>
      {token ? (
        <>
          <strong role="status" className="accent flex items-center gap-2">
            <CircleCheck /> Conexión verificada
          </strong>
          <p>
            El análisis envía la oferta a Groq. Podrás elegir qué fichas compartir y revisar los datos
            antes de autorizar la redacción en una segunda solicitud. Quita cualquier dato sensible.
          </p>
          <p>
            Al recargar volverás al modo local. El acceso de Windows dura hasta 8 horas. Usa el asistente
            para obtener otro código.
          </p>
          <div className="actions !mt-0">
            <button className="btn" onClick={() => setToken('')}>
              Volver al modo local
            </button>
            <button
              className="btn primary"
              onClick={() => {
                location.hash = 'generar'
              }}
            >
              Ir a generar CV
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            Analiza requisitos y palabras clave de cada oferta. La redacción con IA es opcional y
            requiere tu autorización.
          </p>
          {!advanced && (
            <ol className="grid gap-2 list-decimal pl-5">
              <li>
                Crea una clave en{' '}
                <a
                  className="accent inline-flex items-center gap-1 underline"
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Groq Console <ExternalLink />
                </a>{' '}
                con el plan gratuito.
              </li>
              <li>
                En Descargas → CVinfi, abre <b>Configurar Groq.cmd</b>. Pega la clave solo en esa ventana
                de Windows y presiona Enter.
              </li>
              <li>
                Escribe aquí el código de 8 dígitos que aparece. Dura 10 minutos y sirve para una prueba.
              </li>
            </ol>
          )}
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              void connect()
            }}
          >
            <label>
              {advanced ? 'Token de acceso a CVinfi' : 'Código temporal de CVinfi'}
              <input
                type="password"
                autoComplete="off"
                inputMode={advanced ? 'text' : 'numeric'}
                value={value}
                disabled={busy}
                onChange={(e) => {
                  const s = e.target.value.trim()
                  if (/^gsk_/i.test(s)) {
                    fail('La clave se ingresa únicamente en el asistente de Windows.')
                    set('')
                    return
                  }
                  if (advanced ? s.length <= 180 : /^\d{0,8}$/.test(s)) {
                    set(s)
                    fail('')
                  }
                }}
                placeholder={advanced ? 'Token privado del servidor' : '8 dígitos'}
              />
            </label>
            <p>
              Esta prueba usa una solicitud de tu cuota con una oferta ficticia. Tu perfil y tu oferta
              actual quedan en el dispositivo.
            </p>
            {error && (
              <div role="alert">
                {error}
                {!advanced && <p>Si el código ya se usó, solicita uno nuevo en el asistente.</p>}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                className="subtle"
                disabled={busy}
                onClick={() => {
                  change(!advanced)
                  set('')
                  fail('')
                }}
              >
                {advanced ? 'Usar código de Windows' : 'Acceso avanzado con token'}
              </button>
              <button type="submit" className="btn primary" disabled={!valid || busy}>
                {busy ? (
                  <>
                    <LoaderCircle className="spin" /> Probando conexión…
                  </>
                ) : (
                  'Probar y conectar'
                )}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  )
}
