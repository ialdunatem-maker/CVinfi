import { useState } from 'react'
import { Check } from 'lucide-react'
import { EntryFields } from './EntryFields'
import { conflictingPractice, linkedSkills, overlaps } from './domain/memory'
import { groups, isSkill, itemSchema, profileSchema, scopedProject, type Item } from './domain/model'
import type { MemoryProps } from './MemoryImport'
import { Modal } from './ui'

function problem(item: Item, sources: Item[]) {
  if (!item.evidence.replace(/^Memoria CVinfi · /, '').trim())
    return 'Agrega una fuente antes de guardar.'
  if (!item.detail.trim()) return 'Describe tu aporte o lo que aprendiste.'
  if (conflictingPractice(item, sources))
    return 'El proyecto de origen figura como personal o académico. Revisa el contexto y el tipo de práctica profesional.'
  if (item.confirmed && item.practice === 'Por confirmar')
    return 'Indica el tipo de práctica o deja esta ficha pendiente.'
  if (!itemSchema.safeParse(item).success)
    return 'Revisa el título, las fechas y la extensión de los campos.'
}

type Props = MemoryProps & { items: Item[]; back: () => void }
export function MemoryReview({ profile, save, close, items, back }: Props) {
  const [base] = useState(profile)
  const [rows, update] = useState(() =>
    items.map((item, k) => ({
      item,
      selected: ![...profile.items, ...items.slice(0, k)].some((other) => overlaps(item, other)),
    })),
  )
  const [ok, confirm] = useState(false)
  const [error, fail] = useState('')
  const included = rows.filter((row) => row.selected).map((row) => row.item)
  const sources = [...base.items, ...included]
  const issues = rows.map(({ item }) => problem(item, sources))
  const confirmed = included.filter((i) => i.confirmed).length
  const skills = included.filter((i) => isSkill(i.group))
  const matches = rows.map(
    ({ item }, k) =>
      base.items.find((other) => overlaps(item, other)) ??
      rows.slice(0, k).find((row) => row.selected && overlaps(row.item, item))?.item,
  )
  function submit() {
    if (!ok || !included.length) return
    if (base !== profile)
      return fail('El perfil cambió en otra pestaña. Cierra esta vista y vuelve a cargar el archivo.')
    const index = rows.findIndex(({ selected }, k) => selected && (matches[k] || issues[k]))
    if (index >= 0) {
      const { item } = rows[index]
      const node = document.getElementById(item.id)
      node?.querySelector('details')?.setAttribute('open', '')
      node?.scrollIntoView({ block: 'start' })
      return fail('Revisa la ficha «' + item.title + '» o desmárcala.')
    }
    const result = profileSchema.safeParse({ ...base, items: [...base.items, ...included] })
    if (!result.success) return fail('Revisa las fichas seleccionadas antes de guardar.')
    save(result.data)
  }
  return (
    <Modal wide title="Revisar memoria" close={close}>
      <p>
        Revisa qué hiciste tú y contrasta cada fuente. Las fichas sin confirmar se guardan pendientes y
        quedan fuera de tus CV.
      </p>
      <section className="aiCard">
        <h3>
          {included.length} de {items.length} fichas seleccionadas
        </h3>
        <p>
          {groups
            .map((group) => {
              const count = included.filter((i) => i.group === group).length
              return count ? group + ' (' + count + ')' : ''
            })
            .filter(Boolean)
            .join(' · ')}
        </p>
        {skills.length > 0 && (
          <p>
            {[...new Set(skills.map((i) => i.practice))]
              .map(
                (practice) =>
                  practice + ' (' + skills.filter((i) => i.practice === practice).length + ')',
              )
              .join(' · ')}
          </p>
        )}
        {matches.some(Boolean) && (
          <p className="accent">
            Hay posibles duplicados. Revisa las coincidencias. Conservaremos las fichas anteriores.
          </p>
        )}
      </section>
      {rows.map(({ item, selected }, k) => {
        const match = matches[k]
        const issue = issues[k]
        const linked = linkedSkills(item, included)
        function change(next: Item, checked = selected) {
          confirm(false)
          fail('')
          update(rows.map((r, n) => (k === n ? { item: next, selected: checked } : r)))
        }
        return (
          <section key={item.id} id={item.id} className="aiCard">
            <label>
              <input
                type="checkbox"
                checked={selected}
                onChange={(e) => change(item, e.target.checked)}
              />
              <span>
                {item.title || 'Sin título'}
                <small>
                  {[
                    item.group,
                    item.organization,
                    isSkill(item.group) || scopedProject(item) ? item.practice : '',
                    item.start,
                    item.current ? 'Actualidad' : item.end,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
            </label>
            {match && (
              <p className="accent">
                Posible duplicado de «{match.title}». Desmarca esta ficha o precisa el contexto para
                distinguirla.
              </p>
            )}
            <p className="whitespace-pre-line">{item.detail}</p>
            {item.tools && <p>Herramientas · {item.tools}</p>}
            {item.achievements && <p>Resultados · {item.achievements}</p>}
            {linked.length > 0 && (
              <p className="accent">
                Competencias vinculadas por nombre · {linked.map((i) => i.title).join(', ')}
              </p>
            )}
            {selected && issue && <p role="alert">{issue}</p>}
            <details>
              <summary>{item.confirmed ? 'Confirmado' : 'Revisar fuente y confirmar'}</summary>
              <div className="fields cvEdit">
                <EntryFields
                  i={item}
                  set={(next) => change({ ...next, confirmed: item.confirmed ? false : next.confirmed })}
                />
              </div>
            </details>
          </section>
        )
      })}
      <label className="check mt-5">
        <input type="checkbox" checked={ok} onChange={(e) => confirm(e.target.checked)} />
        Revisé la selección y quiero agregar estas fichas a mi perfil.
      </label>
      <p>
        {confirmed} confirmadas · {included.length - confirmed} pendientes
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button
          className="btn"
          onClick={() => {
            if (window.confirm('¿Volver al archivo y descartar los cambios de esta revisión?')) back()
          }}
        >
          Volver al archivo
        </button>
        <button className="btn primary" disabled={!ok || !included.length} onClick={submit}>
          <Check /> Guardar en mi perfil
        </button>
      </div>
    </Modal>
  )
}
