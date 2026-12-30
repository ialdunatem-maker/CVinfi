import { score } from './domain/matrix'
import { useState } from 'react'
import { ArrowRight, ChevronRight, Trash2, ChartNoAxesColumn } from 'lucide-react'
import { Modal, Hero, Select, Field } from './ui'
import { statuses, updateStatus, type Application } from './domain/model'
import { CvReview } from './CvReview'

type Props = { records: Application[]; open: (id: string) => void }
export function History({ records, open }: Props) {
  const [filter, setFilter] = useState('Todas')
  const rows = records.filter((r) => filter === 'Todas' || r.status === filter)
  return (
    <>
      <Hero
        title="Postulaciones"
        subtitle="Organiza tus ofertas y actualiza el estado de cada proceso."
      />
      <div className="box">
        <div className="flex justify-between items-end gap-3 flex-wrap mb-4">
          <Select label="Estado" options={['Todas', ...statuses]} value={filter} set={setFilter} />
          <div className="flex flex-wrap gap-2">
            <a className="btn" href="#estadisticas">
              <ChartNoAxesColumn /> Estadísticas
            </a>
            <a className="btn primary" href="#generar">
              Ir a Generar CV <ArrowRight />
            </a>
          </div>
        </div>
        {!rows.length && <p className="py-6 text-center">Aún no hay ofertas en esta vista.</p>}
        {rows.map((a) => (
          <button className="row w-full text-left" key={a.id} onClick={() => open(a.id)}>
            <div className="grow min-w-0">
              <h3>{a.offer.role}</h3>
              <p>
                {[
                  a.offer.company,
                  a.matrix?.rows.length && a.matrix ? 'Cobertura ' + score(a.matrix).value + '/100' : '',
                  new Date(a.date).toLocaleDateString('es-CL'),
                  (a.demo || a.offer.example) && 'Ejemplo',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <span className="chip">{a.status}</span>
            <ChevronRight />
          </button>
        ))}
      </div>
    </>
  )
}
export function Stats({ records }: { records: Application[] }) {
  const real = records.filter((a) => !a.demo && !a.offer.example)
  const sent = real.filter((r) => r.applied)
  const rate = (n: number) => (sent.length ? Math.round((100 * n) / sent.length) + ' %' : '—')
  const metrics = [
    ['Ofertas registradas', real.length],
    ['CV generados', real.filter((a) => a.document.length).length],
    ['Postulaciones realizadas', sent.length],
    ['Tasa de respuesta', rate(sent.filter((a) => a.responded).length)],
    ['Tasa de entrevistas', rate(sent.filter((a) => a.interviewed).length)],
    ['Contrataciones', rate(sent.filter((a) => a.status === 'Contratado').length)],
  ]
  return (
    <>
      <Hero
        title="Estadísticas"
        subtitle="Solo se consideran tus registros reales. Las pruebas con ejemplos quedan fuera."
      />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map(([label, n]) => (
          <div className="box" key={label}>
            <p>{label}</p>
            <strong className="block text-3xl mt-4">{n}</strong>
          </div>
        ))}
      </div>
      <p className="mt-5">
        Las tasas se calculan sobre las postulaciones realizadas. Marca cada entrevista para conservarla
        al avanzar de etapa. Una oferta guardada o un CV generado por sí solos no cuentan como
        postulación.
      </p>
      <a className="subtle mt-3" href="#postulaciones">
        Volver a Postulaciones
      </a>
    </>
  )
}
type DetailProps = {
  token: string
  disconnect: () => void
  a: Application
  update: (a: Application) => void
  remove: () => void
  reuse: () => void
  close: () => void
}
export function Detail({ a, update, remove, reuse, close, token, disconnect }: DetailProps) {
  const [confirm, ask] = useState(false)
  return (
    <Modal wide title={a.document.length ? 'Revisa tu CV' : 'Oferta guardada'} close={close}>
      <h3>{a.offer.role}</h3>
      <p>
        {a.offer.company}
        {a.offer.example ? ' · Oferta de ejemplo' : ''}
      </p>
      {a.document.length > 0 && <CvReview a={a} update={update} token={token} disconnect={disconnect} />}
      <details open={!a.document.length}>
        <summary>Descripción de la oferta</summary>
        <p className="whitespace-pre-wrap my-3">
          {a.offer.url}
          {'\n'}
          {a.offer.text}
        </p>
      </details>
      <div className="fields mt-4">
        <Field
          label="Cargo"
          value={a.offer.role}
          set={(role) => update({ ...a, offer: { ...a.offer, role } })}
        />
        <Field
          label="Empresa"
          value={a.offer.company}
          set={(company) => update({ ...a, offer: { ...a.offer, company } })}
        />
        <Select
          label="Estado de la postulación"
          value={a.status}
          options={statuses}
          set={(v) => update(updateStatus(a, v as Application['status']))}
        />
        <Field
          label="Resultado o notas"
          limit={1000}
          value={a.result}
          set={(result) => update({ ...a, result })}
        />
      </div>
      <div className="actions">
        <button className="icon mr-auto" aria-label="Eliminar registro" onClick={() => ask(true)}>
          <Trash2 />
        </button>
        <button className="btn" onClick={reuse}>
          Usar oferta
        </button>
        <button className="btn primary" onClick={close}>
          Listo
        </button>
      </div>
      {confirm && (
        <div className="actions">
          <p>Se eliminarán la oferta y su CV.</p>
          <button className="btn" onClick={() => ask(false)}>
            Cancelar
          </button>
          <button className="btn danger" onClick={remove}>
            Eliminar
          </button>
        </div>
      )}
    </Modal>
  )
}
