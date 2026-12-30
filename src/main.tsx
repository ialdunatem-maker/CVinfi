import { buildMatrix } from './domain/matrix'
import type { Matrix } from './domain/review-schema'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BriefcaseBusiness,
  CircleHelp,
  FilePlus2,
  Moon,
  Settings2,
  Sun,
  UserRound,
  Check,
} from 'lucide-react'
import { FlowHeading, Generator } from './Generator'
import { OfferForm, offerError } from './OfferForm'
import { ProfilePage } from './Profile'
import { Settings } from './Settings'
import { BackupRestore, type RestoreBackup } from './BackupRestore'
import { History, Detail, Stats } from './History'
import { CvReview } from './CvReview'
import { Modal } from './ui'
import {
  initial,
  storageKey,
  dataSchema,
  type Data,
  type Application,
  type Section,
  type Offer,
} from './domain/model'
import { sampleProfile } from './domain/examples'
import { compose } from './domain/resume'
import { loadWorkspace, useCloudSave, type CloudWorkspace } from './cloud-workspace'
import '@fontsource-variable/inter'
import './styles.css'

const nav = [
  ['generar', 'Generar CV', FilePlus2],
  ['perfil', 'Mi perfil', UserRound],
  ['postulaciones', 'Postulaciones', BriefcaseBusiness],
] as const
function start() {
  try {
    const raw = localStorage.getItem(storageKey)
    return raw ? dataSchema.parse(JSON.parse(raw)) : initial
  } catch {
    return null
  }
}
function App({ cloud }: { cloud?: CloudWorkspace }) {
  const [data, setData] = useState(() => cloud?.data ?? start())
  const persisted = useRef(data)
  const cloudSave = useCloudSave(cloud, data, persisted)
  const [hash, setHash] = useState(() => location.hash)
  const [help, show] = useState(false)
  const [selected, open] = useState('')
  const [token, setToken] = useState(cloud?.astra ? 'astra_cloud' : '')
  const [notice, notify] = useState('')
  const [failed, warn] = useState(false)
  const [recovering, recover] = useState(false)
  const main = useRef<HTMLElement>(null)
  const activeHash = useRef(hash)
  const [page, stage, recordId] = hash.slice(1).split('/')
  const settings = page === 'configuracion'
  const stats = page === 'estadisticas'
  const history = page === 'postulaciones'
  const profilePage = page === 'perfil'
  const flow = !settings && !stats && !history && !profilePage
  const title = settings
    ? 'Configuración'
    : stats
      ? 'Estadísticas'
      : (nav.find(([key]) => key === page)?.[1] ?? 'Generar CV')
  useEffect(() => {
    function route() {
      setHash(location.hash)
      open('')
    }
    function sync(e: StorageEvent) {
      if (e.key === storageKey || e.key === null) {
        if (e.newValue === null) {
          location.reload()
          return
        }
        const next = start()
        persisted.current = next
        setData(next)
        warn(false)
        open('')
      }
    }
    window.addEventListener('hashchange', route)
    if (!cloud) window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('hashchange', route)
      window.removeEventListener('storage', sync)
    }
  }, [cloud])
  useEffect(() => {
    document.title = 'CVinfi · ' + title
    if (activeHash.current === hash) return
    activeHash.current = hash
    window.scrollTo(0, 0)
    const heading = main.current?.querySelector('h1')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus({ preventScroll: true })
  }, [hash, title])
  useEffect(() => {
    if (notice) {
      const id = setTimeout(() => notify(''), 3000)
      return () => clearTimeout(id)
    }
  }, [notice])
  async function reset() {
    if (cloud) {
      if (await cloudSave.save(initial)) return
      setData(initial)
      open('')
      notify('Datos eliminados')
      return
    }
    try {
      localStorage.removeItem(storageKey)
      persisted.current = initial
      setData(initial)
      setToken('')
      warn(false)
      open('')
      notify('Datos eliminados')
    } catch {
      warn(true)
    }
  }
  const restore: RestoreBackup = async (next, previous) => {
    if (cloud) {
      if (previous.current !== data) return 'Los datos cambiaron mientras revisabas el respaldo.'
      const error = await cloudSave.save(next)
      if (error) return error
      setData(next)
      open('')
      notify('Respaldo restaurado')
      return
    }
    try {
      if (previous.current !== data || previous.raw !== localStorage.getItem(storageKey))
        return 'Los datos cambiaron mientras revisabas. Selecciona el archivo otra vez.'
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      return 'No se pudo guardar el respaldo. Revisa el espacio y los permisos del navegador e inténtalo otra vez.'
    }
    persisted.current = next
    setData(next)
    warn(false)
    open('')
    notify('Respaldo restaurado')
  }
  if (!data)
    return (
      <div className="shell p-8">
        <h2>No pudimos abrir los datos locales</h2>
        <p>Comprueba el permiso de almacenamiento. Los datos no se sobrescribirán.</p>
        <button className="btn" onClick={() => location.reload()}>
          Reintentar
        </button>
        <button className="btn" onClick={() => recover(true)}>
          Restaurar respaldo
        </button>
        <button
          className="btn danger"
          onClick={() => {
            if (window.confirm('¿Eliminar los datos locales irrecuperables?')) void reset()
          }}
        >
          Restablecer
        </button>
        {recovering && <BackupRestore current={null} restore={restore} close={() => recover(false)} />}
      </div>
    )
  const { profile, records, draft, light } = data
  function patch(fields: Partial<Data>) {
    setData((prev) => {
      if (!prev) return prev
      return { ...prev, ...fields }
    })
  }
  const detail = records.find((a) => a.id === selected)
  const review =
    flow && stage === 'revisar' ? records.find((a) => a.id === recordId && a.document.length) : undefined
  const validOffer = flow && !offerError(draft)
  const prepared = validOffer && stage === 'preparar'
  const resume = prepared
    ? records.find(
        (a) =>
          a.document.length &&
          a.offer.text === draft.text.trim() &&
          a.offer.url === draft.url &&
          a.offer.example === draft.example &&
          (!draft.role.trim() || a.offer.role === draft.role.trim()) &&
          (!draft.company.trim() || a.offer.company === draft.company.trim()),
      )
    : undefined
  function updateRecord(a: Application) {
    setData(
      (prev) =>
        prev && {
          ...prev,
          records: prev.records.map((record) => (record.id === a.id ? a : record)),
        },
    )
  }
  function save(offer: Offer, generate: boolean, demo: boolean, prepared?: Section[], matrix?: Matrix) {
    if (cloud && generate && !prepared?.length) return
    const person = demo ? sampleProfile() : profile
    const doc = generate ? (prepared ?? compose(person, offer)) : []
    const found = records.find(
      (a) =>
        !a.document.length &&
        a.status === 'Guardada' &&
        a.offer.text === offer.text &&
        a.offer.company === offer.company,
    )
    const a: Application = {
      id: found?.id ?? crypto.randomUUID(),
      date: found?.date ?? new Date().toISOString(),
      offer,
      document: doc,
      original: doc,
      matrix: generate ? (matrix ?? buildMatrix(person, offer.text)) : undefined,
      demo,
      status: generate ? 'CV generado' : 'Guardada',
      result: found?.result ?? '',
      applied: false,
      interviewed: false,
      responded: false,
    }
    patch({ records: [a, ...records.filter((r) => r.id !== a.id)] })
    if (generate) location.hash = 'generar/revisar/' + a.id
    else notify('Oferta guardada en Postulaciones')
  }
  return (
    <div className={light ? 'shell light' : 'shell'}>
      {!cloud && <Persist value={data} persisted={persisted} warn={warn} />}
      <header className="appHeader">
        <div className="topBar">
          <span className="brand">
            <img width="41" height="32" src="/infi.svg" alt="" />
            CVinfi
          </span>
          <nav className="mainNav" aria-label="Navegación principal">
            {nav.map(([key, label, Icon]) => (
              <a
                href={'#' + key}
                aria-current={
                  key === page || (key === 'generar' && flow) || (key === 'postulaciones' && stats)
                    ? 'page'
                    : undefined
                }
                key={key}
              >
                <Icon />
                {label}
              </a>
            ))}
          </nav>
          <div className="topTools">
            <a
              className="local"
              href="#configuracion"
              aria-current={settings ? 'page' : undefined}
              aria-label="Configuración"
            >
              <Settings2 />
              <span>
                {token.startsWith('astra_')
                  ? 'Astra'
                  : token
                    ? 'Groq'
                    : cloud
                      ? 'Espacio privado'
                      : 'Modo local'}
              </span>
            </a>
            <button
              className="icon"
              aria-label={light ? 'Tema oscuro' : 'Tema claro'}
              onClick={() => patch({ light: !light })}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            <button className="icon" onClick={() => show(true)} aria-label="Ayuda">
              <CircleHelp />
            </button>
          </div>
        </div>
      </header>
      <main ref={main} className="content">
        {cloud && (
          <>
            {(cloudSave.status === 'saving' || (cloudSave.pending && cloudSave.status === 'saved')) && (
              <p role="status" className="mt-2">
                Guardando en tu espacio privado…
              </p>
            )}
            {cloudSave.status === 'failed' && (
              <div className="flex flex-wrap gap-2 items-center mt-2">
                <p role="alert">No se pudo confirmar el guardado en la nube.</p>
                <button className="btn" onClick={() => void cloudSave.save(data)}>
                  Reintentar guardado
                </button>
              </div>
            )}
            {cloudSave.status === 'conflict' && (
              <p role="alert" className="mt-2">
                Los datos cambiaron en otro dispositivo. Si quieres conservar tus cambios pendientes,
                expórtalos desde Configuración antes de recargar.
              </p>
            )}
          </>
        )}
        {failed && (
          <p role="alert">No se pudo guardar en el navegador. Exporta los datos antes de salir.</p>
        )}
        {flow && !prepared && !review && (
          <>
            <FlowHeading
              step={0}
              title="Genera tu currículum"
              description="Pega la oferta para preparar un CV con tus antecedentes confirmados."
            />
            {stage === 'revisar' && (
              <p className="mb-3" role="status">
                {cloud
                  ? 'El CV ya no está disponible en tu espacio privado.'
                  : 'El CV ya no está disponible en este navegador.'}
              </p>
            )}
            <OfferForm
              draft={draft}
              cloud={!!cloud}
              set={(draft) => patch({ draft })}
              save={(offer) => save(offer, false, false)}
              next={() => {
                location.hash = 'generar/preparar'
              }}
            />
          </>
        )}
        {validOffer && (
          <Generator
            key={JSON.stringify(draft)}
            active={prepared}
            draft={draft}
            profile={profile}
            resume={resume}
            save={(offer, demo, doc, matrix) => save(offer, true, demo, doc, matrix)}
            token={token}
            cloud={!!cloud}
            disconnect={() => setToken('')}
          />
        )}
        {review && (
          <>
            <FlowHeading
              step={2}
              title="Revisa tu CV"
              description={[review.offer.role, review.offer.company].filter(Boolean).join(' · ')}
            />
            <CvReview
              key={review.id}
              a={review}
              update={updateRecord}
              token={token.startsWith('astra_') ? '' : token}
              disconnect={() => setToken('')}
              inFlow
            />
          </>
        )}
        {profilePage && (
          <ProfilePage
            profile={profile}
            save={(profile) => {
              patch({ profile })
              notify('Perfil actualizado')
            }}
            go={() => {
              location.hash = 'generar'
            }}
          />
        )}
        {history && <History records={records} open={open} />}
        {stats && <Stats records={records} />}
        {settings && (
          <Settings
            data={data}
            reset={reset}
            restore={restore}
            token={token}
            setToken={setToken}
            cloud={cloud}
          />
        )}
      </main>
      {notice && !failed && (
        <div className="toast" role="status">
          <Check />
          {notice}
        </div>
      )}
      {detail && (
        <Detail
          key={detail.id}
          token={token.startsWith('astra_') ? '' : token}
          disconnect={() => setToken('')}
          a={detail}
          update={updateRecord}
          close={() => open('')}
          remove={() => {
            open('')
            patch({ records: records.filter((r) => r.id !== selected) })
            notify('Registro eliminado')
          }}
          reuse={() => {
            if (
              !draft.text ||
              draft.text === detail.offer.text ||
              window.confirm('¿Reemplazar el borrador actual?')
            ) {
              patch({ draft: detail.offer })
              open('')
              location.hash = 'generar'
            }
          }}
        />
      )}
      {help && (
        <Modal title="Cómo usar CVinfi" close={() => show(false)}>
          <ol className="grid gap-4 list-decimal pl-5">
            <li>
              Completa tu nombre y resumen en Mi perfil. Confirma tus antecedentes para incluirlos en el
              documento.
            </li>
            <li>
              Pega una oferta o elige un ejemplo. También puedes leer una captura, registrar un enlace o
              ingresar el cargo manualmente.
            </li>
            <li>
              Crea el borrador local, revisa el contenido y descarga en PDF o Word. Puedes volver a la
              oferta o retomar la revisión desde Postulaciones.
            </li>
            <li>
              Marca la oferta como Postulado cuando la envíes. El progreso del perfil indica campos
              completados, no compatibilidad ni posibilidades de contratación.
            </li>
          </ol>
          <div className="actions">
            <button className="btn primary" onClick={() => show(false)}>
              Entendido
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
function Persist({
  value,
  persisted,
  warn,
}: {
  value: Data
  persisted: RefObject<Data | null>
  warn: (failed: boolean) => void
}) {
  useEffect(() => {
    if (value === persisted.current) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
      persisted.current = value
      warn(false)
    } catch {
      warn(true)
    }
  }, [value, persisted, warn])
  return null
}
function PrivateApp() {
  const [workspace, setWorkspace] = useState<CloudWorkspace>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void loadWorkspace(controller.signal)
      .then(setWorkspace)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [])
  if (workspace) return <App cloud={workspace} />
  return (
    <main className="shell p-8">
      <h1>CVinfi privado</h1>
      {failed ? (
        <>
          <p role="alert">No se pudo abrir tu espacio. Comprueba tu sesión de Cloudflare.</p>
          <button className="btn mt-4" onClick={() => location.reload()}>
            Reintentar
          </button>
        </>
      ) : (
        <p role="status">Abriendo tu espacio de trabajo…</p>
      )}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  import.meta.env.VITE_CVINFI_CLOUD === '1' ? <PrivateApp /> : <App />,
)
