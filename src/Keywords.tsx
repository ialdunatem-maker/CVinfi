import { atsOverview, keywords, literalTerms, visibleTerms } from './domain/keywords'
import type { Matrix } from './domain/review-schema'
import type { Section } from './domain/model'

export function Keywords({
  matrix,
  doc,
  offer = '',
}: {
  matrix: Matrix
  doc: Section[]
  offer?: string
}) {
  const overview = atsOverview(offer, doc)
  const rows = keywords(matrix, doc)
  const visible = visibleTerms(offer, doc)
  const absent = literalTerms(offer).filter((t) => !visible.includes(t))
  if (
    !overview.related.length &&
    !overview.pending.length &&
    !rows.length &&
    !visible.length &&
    !absent.length
  )
    return null
  return (
    <>
      {offer && doc[1]?.astra && (
        <section aria-label="Cobertura ATS" className="aiCard">
          <h3>Palabras clave ATS</h3>
          <p>
            <b>Presentes con fuente</b> · {overview.matches.join(' · ') || 'Sin coincidencias literales'}
          </p>
          {overview.related.length > 0 && (
            <p>
              <b>Expresiones relacionadas</b> · {overview.related.join(' · ')}
            </p>
          )}
          {overview.unverified.length > 0 && (
            <p>
              <b>Verifica el respaldo</b> · {overview.unverified.join(' · ')}
            </p>
          )}
          <p>
            <b>Ausentes del CV</b> · {overview.pending.join(' · ') || 'Ninguna de las detectadas'}
          </p>
          <small>
            El título de la postulación no cuenta. Una mención académica o teórica no acredita práctica
            laboral. Revisa las fuentes antes de agregar términos.
          </small>
        </section>
      )}
      <details className="reviewPanel">
        <summary>Palabras clave del CV · ATS</summary>
        <p>
          Comparamos los requisitos del aviso con el texto actual. Se ignoran tildes y mayúsculas. La
          presencia de un término no garantiza pasar un filtro ATS.
        </p>
        {(visible.length > 0 || absent.length > 0) && (
          <div className="aiCard">
            <b>Expresiones detectadas en el aviso</b>
            <p>Presentes · {visible.join(' · ') || 'Ninguna'}</p>
            <p>Ausentes · {absent.join(' · ') || 'Ninguna'}</p>
            <small>
              Coincidencias literales de un vocabulario limitado. Una mención puede corresponder a teoría
              o a una propuesta.
            </small>
          </div>
        )}
        {rows.map((row) => (
          <div className="aiCard" key={row.name}>
            <b>
              {row.name} · {row.priority}
            </b>
            <span>{row.status}</span>
            {row.source && <small>Fuente en la matriz · {row.source}</small>}
          </div>
        ))}
        <p>Conserva el alcance de cada competencia. Agrega un término solo si puedes respaldarlo.</p>
      </details>
    </>
  )
}
