import { useState, useMemo, useRef, useEffect } from 'react'
import { z } from 'zod'
import { Modal } from './ui'
import { Keywords } from './Keywords'
import { buildMatrix } from './domain/matrix'
import { compact, lostTerms } from './domain/compact'
import { PagePreview, type PreviewRows } from './PagePreview'
import { designs, styled, type Design, pageLayout } from './domain/page'
import {
  shortlist,
  profilePacket,
  checkProfile,
  changeProfile,
  candidates,
  prepare,
  checkDraft,
  checkReview,
  assemble,
  blocks,
  bill,
  type Step,
  type Draft,
  type Review,
  type Bill,
} from './domain/astra'
import { describe } from './domain/resume'
import type { Profile, Offer, Section } from './domain/model'
const usd = (n: number) => 'US$ ' + n.toFixed(6).replace('.', ',')
async function send(path: string, token: string, data: unknown, signal: AbortSignal) {
  const response = await fetch('/api/astra/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(data),
    signal,
    redirect: 'error',
    cache: 'no-store',
  })
  return z
    .object({
      error: z.string().optional(),
      cost: bill.optional(),
      discarded: z.int().nonnegative().optional(),
      result: z.unknown().optional(),
      session: z
        .string()
        .regex(/^astra_[a-f0-9]{64}$/)
        .optional(),
    })
    .parse(await response.json())
}
export function AstraConnection({ token, setToken }: { token: string; setToken: (t: string) => void }) {
  const [code, set] = useState('')
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const controller = useRef(new AbortController())
  useEffect(() => () => controller.current.abort(), [])
  async function connect() {
    wait(true)
    fail('')
    set('')
    controller.current = new AbortController()
    try {
      const res = await send('check', code, {}, controller.current.signal)
      if (res.session) setToken(res.session)
      else fail(res.error || 'Revisa el código de acceso.')
    } catch {
      fail('Abre CVinfi desde Windows y revisa el código.')
    } finally {
      wait(false)
    }
  }
  return (
    <section className="box grid gap-3 mb-5">
      <h2>OpenAI · Astra y Sol</h2>
      {token ? (
        <>
          <strong role="status">Acceso local habilitado</strong>
          <p>
            La clave se comprobará con la primera solicitud autorizada. Al recargar vuelves al modo
            local.
          </p>
          <div className="actions">
            <button className="btn" onClick={() => setToken('')}>
              Volver al modo local
            </button>
            <button className="btn primary" onClick={() => (location.hash = 'generar')}>
              Ir a generar CV
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            Astra redacta tu CV y Sol propone correcciones opcionales. Cada consulta usa saldo de OpenAI.
          </p>
          <p>
            Abre <b>Configurar Astra.cmd</b> en la carpeta CVinfi. Ingresa tu clave solo en la ventana de
            Windows. Aquí escribe el código de 8 dígitos que dura 10 minutos.
          </p>
          <label>
            Código temporal de Astra
            <input
              inputMode="numeric"
              autoComplete="off"
              maxLength={8}
              value={code}
              onChange={(e) => set(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <button
            className="btn primary"
            disabled={busy || code.length !== 8}
            onClick={() => void connect()}
          >
            Conectar Astra
          </button>
          <small>Conectar no consume saldo. La sesión dura hasta 8 horas.</small>
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  )
}
type Props = {
  demo: boolean
  cloud?: boolean
  profile: Profile
  offer: Offer
  token: string
  close: () => void
  visible: boolean
  finish: (doc?: Section[], matrix?: ReturnType<typeof buildMatrix>) => void
}
export function AstraReview({ profile, offer, token, close, finish, demo, visible, cloud }: Props) {
  const matrix = useMemo(() => buildMatrix(profile, offer.text), [profile, offer.text])
  const { rows, selected } = useMemo(() => shortlist(profile, offer, matrix), [profile, offer, matrix])
  const [pick, choose] = useState(() => candidates({ rows, selected }))
  const [all, showAll] = useState(false)
  const [term, search] = useState('')
  const shown = rows.filter(
    (r) =>
      (all || selected.has(r.item.id) || pick.has(r.item.id)) &&
      [r.item.title, r.item.group, r.item.organization, r.item.tools, r.item.detail]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  )
  const [draft, setDraft] = useState<Draft>()
  const [review, setReview] = useState<Review>()
  const [edits, change] = useState(new Map<string, string>())
  const [approved, approve] = useState(false)
  const [costs, record] = useState<(Bill & { task: Step })[]>([])
  const [design, setDesign] = useState<Design>('moderno')
  const [alternative, alternativeSet] = useState<Draft['summary']>()
  const [useNew, useNewSet] = useState(false)
  const [busy, wait] = useState('')
  const [error, fail] = useState('')
  const [discarded, setDiscarded] = useState(0)
  const [onePage, setOnePage] = useState(true)
  const [layout, setLayout] = useState<{ key: string; error: string; rows?: PreviewRows }>({
    key: '',
    error: '',
  })
  const [both, mode] = useState(!cloud)
  const [originals, restore] = useState(new Set<string>())
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])
  const items = rows.filter((r) => pick.has(r.item.id)).map((r) => r.item)
  const p = prepare(profile, offer, items).data
  const total = costs.reduce((n, c) => n + c.usd, 0)
  const full = draft && assemble(profile, offer, items, draft, edits, total, !!review, originals)
  const before = draft && assemble(profile, offer, items, draft, new Map(), total, false)
  const baseDoc = full && onePage ? styled(compact(full, items, offer, matrix), design) : full
  const doc = baseDoc && alternative && useNew ? changeProfile(baseDoc, items, alternative) : baseDoc
  const lost = before && doc ? lostTerms(matrix, offer.text, before, doc) : []
  const key = onePage && doc ? JSON.stringify(doc.map((s) => [s.heading, s.body, s.astra?.design])) : ''
  useEffect(() => {
    if (!key) return
    let current = true
    const rows = JSON.parse(key) as [string, string, Design?][]
    pageLayout(
      rows.map(([heading, body, style]) => ({
        heading,
        body,
        source: '',
        astra: style ? { design: style, usd: 0, reviewed: false, sources: [] } : undefined,
      })),
      demo,
    )
      .then(({ rows }) => {
        if (current) setLayout({ key, rows, error: '' })
      })
      .catch((err) => {
        if (current)
          setLayout({
            key,
            error: err instanceof Error ? err.message : 'No fue posible comprobar el espacio.',
          })
      })
    return () => {
      current = false
    }
  }, [key, demo])
  const fits = !onePage || (layout.key === key && !layout.error)
  async function run(step: Step) {
    if (!p || active.current) return
    const controller = new AbortController()
    active.current = controller
    fail('')
    let cv = draft
    try {
      for (const task of step === 'write' && both ? (['write', 'review'] as const) : [step]) {
        wait(
          task === 'profile'
            ? 'Astra está regenerando solo el perfil…'
            : task === 'write'
              ? 'Astra está redactando…'
              : 'Sol está revisando…',
        )
        const res = await send(
          task,
          token,
          {
            packet: task === 'profile' && cv ? profilePacket(p, cv) : p,
            draft: task === 'review' ? cv : undefined,
          },
          controller.signal,
        )
        if (controller.signal.aborted) return
        if (res.cost) record((prev) => [...prev, { ...res.cost!, task }])
        if (res.error) {
          fail(res.error)
          return
        }
        if (!res.cost) throw Error()
        if (task === 'profile' && cv) {
          alternativeSet(checkProfile(profilePacket(p, cv), res.result).summary)
          useNewSet(false)
          approve(false)
        } else if (task === 'write') {
          cv = checkDraft(p, res.result)
          setDiscarded(res.discarded ?? 0)
          setDraft(cv)
        } else if (cv) setReview(checkReview(p, cv, res.result))
      }
    } catch {
      fail('No se pudo validar la consulta. Puede haber consumo. Revisa tu uso antes de repetir.')
    } finally {
      wait('')
      active.current = null
    }
  }
  return (
    <Modal wide title="Personaliza tu CV · Astra" close={close} visible={visible}>
      <div className="grid gap-4 min-w-0 [overflow-wrap:anywhere]">
        {!draft && (
          <>
            <p>
              Revisa hasta 36 fichas candidatas. Astra elige hasta 12 para el CV en la misma consulta de
              redacción. Desmarca las que no quieras enviar.
            </p>
            <strong>
              {pick.size} de {rows.length} fichas seleccionadas
            </strong>
            <details className="reviewPanel">
              <summary>Revisar o cambiar fichas seleccionadas</summary>
              {rows.length > selected.size && (
                <button
                  className="btn"
                  onClick={() => {
                    search('')
                    showAll(!all)
                  }}
                >
                  {all ? 'Mostrar sugeridas' : 'Explorar todas las fichas confirmadas'}
                </button>
              )}
              {all && (
                <label>
                  Buscar una ficha
                  <input type="search" value={term} onChange={(e) => search(e.target.value)} />
                </label>
              )}
              {shown.map(({ item, matches, related, duplicate }) => (
                <div className="aiCard" key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={pick.has(item.id)}
                      disabled={!!busy || (!pick.has(item.id) && pick.size >= 36)}
                      onChange={() => {
                        const next = new Set(pick)
                        if (!next.delete(item.id)) next.add(item.id)
                        choose(next)
                      }}
                    />{' '}
                    {item.title} · {item.organization || item.group}
                  </label>
                  <small>
                    {matches.length
                      ? matches.slice(0, 6).join(' · ')
                      : related
                        ? 'Área relacionada'
                        : 'Sin coincidencia directa'}
                  </small>
                  {duplicate && (
                    <p>Posible duplicado de otra ficha sugerida. Compara ambas antes de incluirlas.</p>
                  )}
                  <details>
                    <summary>Ver antecedente local</summary>
                    <p className="whitespace-pre-wrap">{describe(item)}</p>
                  </details>
                </div>
              ))}
            </details>
            {p ? (
              <details className="reviewPanel">
                <summary>Revisar lo que recibirá OpenAI</summary>
                <p className="whitespace-pre-wrap">{p.offer}</p>
                {p.facts.map((f) => (
                  <p key={f.ref}>
                    {[f.ref, f.group, f.title, f.practice, f.level, f.detail, f.tools]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                ))}
              </details>
            ) : (
              <p>
                {cloud
                  ? 'Elige al menos una ficha válida para generar el CV.'
                  : 'Elige al menos una ficha válida o crea un borrador local.'}
              </p>
            )}
            <p>
              Comprueba el texto antes de enviarlo. OpenAI recibe el aviso y el texto de las fichas
              elegidas, que puede incluir datos personales y cifras. Los campos separados de contacto,
              empleadores, fechas, logros, entrevistas y evidencias se reservan para CVinfi.
            </p>
            <label>
              <input
                type="checkbox"
                checked={both}
                disabled={!!busy}
                onChange={(e) => mode(e.target.checked)}
              />{' '}
              Revisar también con Sol · recibe el CV armado sin datos privados y las fuentes elegidas
            </label>
            <p>
              {both ? 'Dos consultas · referencia US$ 0,056' : 'Una consulta · referencia US$ 0,045'}{' '}
              según pruebas anteriores. El costo varía según el texto. Sin reintentos automáticos.
            </p>
            <button className="btn primary" disabled={!p || !!busy} onClick={() => void run('write')}>
              {both ? 'Autorizar Astra y Sol' : 'Autorizar solo Astra'}
            </button>
          </>
        )}
        {busy && (
          <p role="status">
            {busy} La consulta sigue si cierras esta ventana. Puedes retomar la revisión en la misma
            oferta.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {costs.length > 0 && (
          <p>
            {costs.map((c, i) => (
              <span key={i} className="block">
                {c.task === 'profile'
                  ? 'Solo perfil · Astra'
                  : c.task === 'write'
                    ? 'Selección y redacción · Astra'
                    : 'Revisión · Sol'}{' '}
                · {usd(c.usd)}
              </span>
            ))}
            <b>Total acumulado · {usd(total)}</b> · {costs.reduce((n, c) => n + c.input + c.output, 0)}{' '}
            tokens
          </p>
        )}
        {draft && doc && !busy && (
          <>
            {review ? (
              <div className="aiCard">
                <h3>Revisión de Sol</h3>
                <p>{review.observations}</p>
                {review.gaps.map((g, i) => (
                  <p key={i}>Por comprobar · {g}</p>
                ))}
              </div>
            ) : (
              <details className="reviewPanel">
                <summary>Revisión opcional con Sol</summary>
                <button className="btn" onClick={() => void run('review')}>
                  Autorizar revisión con Sol · costo adicional variable
                </button>
              </details>
            )}
            <p>
              Astra eligió {draft.selected?.length ?? items.length} de {items.length} fichas. Compara
              cada frase de Astra con su fuente. Las sugerencias de Sol parten desmarcadas.
            </p>
            {blocks(draft).map((b) => {
              const item = items[Number(b.ref.slice(1)) - 1]
              const suggestion = review?.changes.find((x) => x.id === b.id)
              return (
                <div className="aiCard" key={b.id}>
                  <strong>
                    {b.id.startsWith('S') ? 'Perfil' : 'Detalle'} · {item.title}
                  </strong>
                  <p>{b.text}</p>
                  <details>
                    <summary>Fuente · {item.organization || item.group}</summary>
                    <p className="whitespace-pre-wrap">{describe(item)}</p>
                  </details>
                  {suggestion && (
                    <>
                      <b>Sol · {suggestion.reason}</b>
                      <p>{suggestion.replacement}</p>
                      <label>
                        <input
                          type="checkbox"
                          disabled={b.id.startsWith('D') && originals.has(b.ref)}
                          checked={edits.has(b.id)}
                          onChange={() => {
                            const next = new Map(edits)
                            if (!next.delete(b.id)) next.set(b.id, suggestion.replacement)
                            change(next)
                            approve(false)
                          }}
                        />{' '}
                        Usar sugerencia de Sol
                      </label>
                    </>
                  )}
                  {b.id.startsWith('D') && (
                    <label>
                      <input
                        type="checkbox"
                        checked={originals.has(b.ref)}
                        onChange={() => {
                          const next = new Set(originals)
                          if (!next.delete(b.ref)) next.add(b.ref)
                          restore(next)
                          const copy = new Map(edits)
                          copy.delete(b.id)
                          change(copy)
                          approve(false)
                        }}
                      />{' '}
                      Conservar detalle original de mi ficha
                    </label>
                  )}
                </div>
              )
            })}
            <h3>CV que vas a guardar</h3>
            <details className="reviewPanel" open={alternative ? true : undefined}>
              <summary>Alternativa para el perfil profesional</summary>
              <p>
                {baseDoc?.find((x) => x.source === 'Astra')?.body ??
                  'El resumen se integró en las secciones.'}
              </p>
              {alternative && (
                <>
                  <b>Alternativa de Astra · sin revisión de Sol</b>
                  <p>{alternative.map((x) => x.text).join(' ')}</p>
                  <small>
                    Fuentes ·{' '}
                    {alternative.map((b) => items[Number(b.ref.slice(1)) - 1].title).join(' · ')}
                  </small>
                  <label>
                    <input
                      type="checkbox"
                      checked={useNew}
                      onChange={(e) => {
                        useNewSet(e.target.checked)
                        approve(false)
                      }}
                    />{' '}
                    Usar el perfil nuevo
                  </label>
                </>
              )}
              <small>
                Una consulta adicional a Astra con la oferta y las fichas elegidas. Solo cambia el
                perfil. Puedes conservar el anterior. El costo varía según el texto.
              </small>
              <button className="btn" disabled={useNew} onClick={() => void run('profile')}>
                Regenerar solo el perfil · con costo
              </button>
            </details>
            {discarded > 0 && (
              <p>Se excluyeron {discarded} frases del perfil que no pasaron la validación de fuentes.</p>
            )}
            <label className="check">
              <input
                type="checkbox"
                checked={onePage}
                onChange={(e) => {
                  setOnePage(e.target.checked)
                  approve(false)
                }}
              />
              Ajustar a una página A4 y reducir repeticiones
            </label>
            {onePage && (
              <p role={layout.key === key && layout.error ? 'alert' : 'status'}>
                {layout.key !== key
                  ? 'Midiendo el contenido…'
                  : layout.error ||
                    'El contenido cabe en una página A4. Se conservan los logros y el tipo de práctica.'}
              </p>
            )}
            {onePage && !fits && layout.key === key && (
              <p>
                Desmarca el ajuste para conservar el documento completo o vuelve a elegir las fichas
                antes de generar otro CV.
              </p>
            )}
            {onePage && (
              <>
                <label>
                  Diseño del CV
                  <select
                    value={design}
                    onChange={(e) => {
                      setDesign(e.target.value as Design)
                      approve(false)
                    }}
                  >
                    {Object.entries(designs).map(([value, name]) => (
                      <option value={value} key={value}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <small>Cambiar el diseño es gratis. Se aplica al PDF y a Word.</small>
                {fits && layout.rows && <PagePreview rows={layout.rows} />}
              </>
            )}
            <details open={!onePage || !fits}>
              <summary>Leer el texto del CV</summary>
              {doc.map((s, i) => (
                <div key={i}>
                  {s.heading && <b>{s.heading}</b>}
                  <p className="whitespace-pre-wrap">{s.body}</p>
                </div>
              ))}
            </details>
            <Keywords offer={offer.text} matrix={matrix} doc={doc} />
            {lost.length > 0 && <p role="alert">Dejaron de aparecer · {lost.join(', ')}</p>}
            <label>
              <input
                type="checkbox"
                disabled={!fits}
                checked={approved}
                onChange={(e) => approve(e.target.checked)}
              />{' '}
              Confirmo las fuentes, cifras y el alcance real de cada afirmación
            </label>
            <button
              className="btn primary"
              disabled={!approved || !fits}
              onClick={() => finish(doc, matrix)}
            >
              Guardar CV aprobado
            </button>
          </>
        )}
        {!cloud && (
          <button className="btn" disabled={!!busy} onClick={() => finish()}>
            Crear borrador local sin IA
          </button>
        )}
      </div>
    </Modal>
  )
}
