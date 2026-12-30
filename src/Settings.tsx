import { AstraConnection } from './Astra'
import { useState } from 'react'
import { Download, Trash2, Upload } from 'lucide-react'
import { Hero, Modal } from './ui'
import { GroqConnection } from './GroqConnection'
import { BackupRestore, type RestoreBackup } from './BackupRestore'
import { exportBackup } from './domain/backup'
import type { Data } from './domain/model'
export function Settings({
  data,
  reset,
  restore,
  token,
  setToken,
  cloud,
}: {
  data: Data
  reset: () => void | Promise<void>
  restore: RestoreBackup
  token: string
  setToken: (s: string) => void
  cloud?: { astra: boolean }
}) {
  const [ask, confirm] = useState(false)
  const [restoring, showRestore] = useState(false)
  return (
    <>
      <Hero title="Configuración" subtitle="Controla tus datos y el análisis de ofertas." />
      {cloud ? (
        <section className="box grid gap-3 mb-5">
          <h2>OpenAI · Astra y Sol</h2>
          <p>
            {cloud.astra
              ? 'Astra y Sol están disponibles. Cada consulta muestra su costo de referencia antes de autorizar.'
              : 'Astra y Sol necesitan una clave de OpenAI y la habilitación de las consultas con costo.'}
          </p>
          <a className="subtle justify-self-start" href="/cdn-cgi/access/logout">
            Cerrar sesión
          </a>
        </section>
      ) : (
        <>
          {(!token || token.startsWith('astra_')) && (
            <AstraConnection token={token} setToken={setToken} />
          )}
          {!token.startsWith('astra_') && <GroqConnection token={token} setToken={setToken} />}
        </>
      )}
      <div className="box">
        <h2>{cloud ? 'Datos de tu cuenta' : 'Datos locales'}</h2>
        <p className="mt-2">
          {cloud
            ? 'El perfil, el borrador y el historial se guardan en tu espacio privado. Puedes abrirlos desde otro equipo con el mismo correo.'
            : 'Este navegador guarda tu perfil, borrador e historial sin cifrado adicional. Usa un equipo de confianza. Si borras los datos del navegador, perderás estos registros.'}
        </p>
        <div className="actions">
          <button className="btn" onClick={() => exportBackup(data)}>
            <Download /> Exportar datos
          </button>
          <button className="btn" onClick={() => showRestore(true)}>
            <Upload /> Restaurar respaldo
          </button>
          <button className="btn danger" onClick={() => confirm(true)}>
            <Trash2 /> Eliminar datos
          </button>
        </div>
      </div>
      {restoring && (
        <BackupRestore
          current={data}
          restore={restore}
          close={() => showRestore(false)}
          cloud={!!cloud}
        />
      )}
      {ask && (
        <Modal title="¿Eliminar todos los datos?" close={() => confirm(false)}>
          <p>
            {cloud
              ? 'Se borrarán el perfil, las ofertas y los CV de tu espacio privado.'
              : 'Se borrarán el perfil, las ofertas y los CV de este navegador.'}{' '}
            Podrás volver a cargar un respaldo que hayas exportado.
          </p>
          <div className="actions">
            <button className="btn" onClick={() => confirm(false)}>
              Cancelar
            </button>
            <button
              className="btn danger"
              onClick={() => {
                void reset()
                confirm(false)
              }}
            >
              Eliminar todo
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
