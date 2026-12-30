import { score } from './domain/matrix'
import { priorities, states, type Matrix } from './domain/review-schema'
import { Select } from './ui'

export function Compatibility({ matrix, update }: { matrix: Matrix; update: (value: Matrix) => void }) {
  const { value, possible, earned } = score(matrix)
  const count = (state: string) => matrix.rows.filter((r) => r.state === state).length
  if (value === null)
    return (
      <p className="my-3">
        Sin puntaje. No se identificaron requisitos ni funciones con una cita del aviso. Revisa la
        descripción de la oferta.
      </p>
    )
  return (
    <details className="reviewPanel">
      <summary>
        <span className="flex items-center justify-between gap-2 flex-wrap">
          <strong>Matriz de compatibilidad</strong>
          <span className="reviewScore">{value} / 100</span>
        </span>
        <span className="meter">
          <span style={{ width: value + '%' }} />
        </span>
        <span className="text-xs">
          {count(states[0])} cumple · {count(states[1])} parcial · {count(states[2])} no cumple ·{' '}
          {count(states[3])} por confirmar
        </span>
        <span className="block mt-2 text-xs">
          Cobertura documentada del perfil. No predice contratación ni garantiza resultados ATS.
        </span>
      </summary>
      <p>
        Se compara el perfil al generar el CV con el aviso. Editar el documento no cambia el respaldo del
        perfil.
      </p>
      {matrix.rows.map((row, i) => (
        <section className="aiCard" key={i}>
          <div className="flex justify-between items-center gap-2 flex-wrap">
            <small>
              {row.priority.toUpperCase()} · peso {matrix.weights[row.priority]}
            </small>
            <b className={row.state === states[0] ? 'accent' : ''}>{row.state}</b>
          </div>
          <h3>{row.name}</h3>
          {row.name !== row.evidence.replace(/[.!?]$/, '') && <p>Oferta · «{row.evidence}»</p>}
          {row.excerpt && (
            <p>
              <b>{row.title}</b> · «{row.excerpt}»
            </p>
          )}
          <p>{row.reason}</p>
        </section>
      ))}
      <details>
        <summary>Cómo se calcula y cómo ajustar los pesos</summary>
        <p>
          Se suman los pesos completos por cada «Cumple» y la mitad por «Cumple parcialmente». Los demás
          aportan cero mientras falte respaldo. Se divide por el peso total y se redondea a una escala de
          100.
        </p>
        <p className="my-2">
          <b>
            {earned.toLocaleString('es-CL')} de {possible} puntos ponderados
          </b>{' '}
          · Ajusta los pesos de este CV de 1 a 5.
        </p>
        <div className="fields">
          {priorities.map((p) => (
            <Select
              key={p}
              label={'Peso · ' + p}
              options={['1', '2', '3', '4', '5']}
              value={String(matrix.weights[p])}
              set={(v) => update({ ...matrix, weights: { ...matrix.weights, [p]: Number(v) } })}
            />
          ))}
        </div>
        <p className="mt-3">
          Se buscan términos completos en antecedentes confirmados. Una función puede tener coincidencia
          parcial. Verifica el alcance antes de postular.
        </p>
      </details>
    </details>
  )
}
