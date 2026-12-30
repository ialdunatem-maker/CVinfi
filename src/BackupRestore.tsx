import { useEffect, useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { Modal } from './ui'
import { exportBackup, readBackup } from './domain/backup'
import { initial, storageKey, type Data } from './domain/model'

export type BackupSnapshot = { current: Data | null; raw: string | null }
export type RestoreBackup = (
  data: Data,
  previous: BackupSnapshot,
) => string | undefined | Promise<string | undefined>

type Props = {
  current: Data | null
  restore: RestoreBackup
  close: () => void
  cloud?: boolean
}

export function BackupRestore({ current, restore, close, cloud }: Props) {
  const [preview, review] = useState<{ filename: string; data: Data; previous: BackupSnapshot }>()
  const [confirmed, confirm] = useState(false)
  const [busy, loading] = useState(false)
  const [saving, applying] = useState(false)
  const [error, fail] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const reading = useRef(0)
  useEffect(
    () => () => {
      reading.current++
    },
    [],
  )

  async function select(file: File) {
    const id = ++reading.current
    review(undefined)
    confirm(false)
    fail('')
    loading(true)
    try {
      const raw = cloud ? null : localStorage.getItem(storageKey)
      const text = await file.text()
      if (id !== reading.current) return
      try {
        review({ filename: file.name, data: readBackup(text), previous: { current, raw } })
      } catch (e) {
        if (e instanceof Error) fail(e.message)
      }
    } catch {
      if (id === reading.current)
        fail(
          'No pudimos leer el archivo o el almacenamiento. Revisa los permisos y vuelve a intentarlo.',
        )
    } finally {
      if (id === reading.current) loading(false)
    }
  }

  const stale = !!preview && preview.previous.current !== current
  const previous = preview?.previous.current
  const replacing = previous
    ? JSON.stringify(previous) !== JSON.stringify(initial)
    : preview?.previous.raw != null

  async function apply() {
    if (!preview || !confirmed || stale || saving) return
    applying(true)
    const error = await restore(preview.data, preview.previous)
    applying(false)
    if (error) return fail(error)
    close()
  }

  return (
    <Modal
      title="Restaurar respaldo"
      close={() => {
        if (!saving) close()
      }}
    >
      <div className="grid gap-3">
        <p>Elige el archivo que descargaste en Exportar datos. Se revisará en este dispositivo.</p>
        <input
          hidden
          ref={picker}
          type="file"
          aria-label="Archivo de respaldo"
          accept=".json,application/json"
          disabled={busy || saving}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void select(file)
          }}
        />
        <button
          type="button"
          className="btn justify-self-start"
          disabled={busy || saving}
          onClick={() => picker.current?.click()}
        >
          <Upload /> {preview ? 'Elegir otro archivo' : 'Seleccionar archivo'}
        </button>
        <p role="status" className={busy ? '' : 'sr-only'}>
          {busy ? 'Revisando archivo…' : preview ? 'El respaldo está listo para revisar.' : ''}
        </p>
        {preview && (
          <>
            <div className="reviewPanel !my-0 !p-3">
              <h3>En el respaldo</h3>
              <p>{preview.filename}</p>
              <BackupSummary data={preview.data} />
            </div>
            {stale ? (
              <p role="alert">Los datos cambiaron mientras revisabas. Selecciona el archivo otra vez.</p>
            ) : (
              <>
                {replacing && (
                  <div className="reviewPanel !my-0 !p-3">
                    <h3>{cloud ? 'En tu espacio privado' : 'En este navegador'}</h3>
                    {previous ? (
                      <BackupSummary data={previous} />
                    ) : (
                      <p>
                        CVinfi no pudo leer estos datos. Puedes descargar una copia antes de
                        reemplazarlos.
                      </p>
                    )}
                    <p className="mt-2">
                      Restaurar reemplazará el perfil, el borrador, el historial y el tema.
                    </p>
                    <button
                      type="button"
                      className="btn mt-3"
                      onClick={() =>
                        exportBackup(
                          previous ?? preview.previous.raw ?? '',
                          'cvinfi-datos-antes-de-restaurar.json',
                        )
                      }
                    >
                      <Download /> Descargar respaldo actual
                    </button>
                  </div>
                )}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(event) => {
                      fail('')
                      confirm(event.target.checked)
                    }}
                  />
                  {replacing
                    ? cloud
                      ? 'Confirmo que quiero reemplazar los datos de mi espacio privado.'
                      : 'Confirmo que quiero reemplazar los datos de este navegador.'
                    : 'Confirmo que quiero restaurar este respaldo.'}
                </label>
              </>
            )}
          </>
        )}
        {error && !stale && <p role="alert">{error}</p>}
        <div className="actions !mt-0">
          <button type="button" className="btn" disabled={saving} onClick={close}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={!preview || !confirmed || stale || busy || saving}
            onClick={() => void apply()}
          >
            {saving ? 'Restaurando…' : 'Restaurar datos'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function BackupSummary({ data }: { data: Data }) {
  const confirmed = data.profile.items.filter((item) => item.confirmed).length
  const generated = data.records.filter((entry) => entry.document.length > 0).length
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 mt-2 [overflow-wrap:anywhere]">
      <dt>Perfil</dt>
      <dd className="muted">{data.profile.name || 'Sin nombre'}</dd>
      <dt>Fichas</dt>
      <dd className="muted">
        {confirmed} con confirmación · {data.profile.items.length - confirmed} por revisar
      </dd>
      <dt>Borrador</dt>
      <dd className="muted">
        {data.draft.role ||
          data.draft.company ||
          (data.draft.text || data.draft.url ? 'Con oferta' : 'Vacío')}
      </dd>
      <dt>Historial</dt>
      <dd className="muted">
        {data.records.length} {data.records.length === 1 ? 'registro' : 'registros'} · {generated} con CV
      </dd>
    </dl>
  )
}
