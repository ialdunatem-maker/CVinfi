import { useMemo, useState, useRef } from 'react'
import { EntryFields } from './EntryFields'
import { Modal } from './ui'
import { groups, type Item, type Profile } from './domain/model'
import { describe, normalize } from './domain/resume'
import { confirmBatch, inspectBatch, needsPractice } from './domain/batch'

const size = 10
type Props = { profile: Profile; repairIds: Set<string>; save: (p: Profile) => void; close: () => void }
export function BatchReview({ profile, repairIds, save, close }: Props) {
  const [original] = useState(profile)
  const [drafts, setDrafts] = useState(profile.items)
  const [selection, select] = useState(new Set<string>())
  const [group, filter] = useState('')
  const [query, search] = useState('')
  const [kind, show] = useState('')
  const [page, go] = useState(0)
  const [preview, review] = useState(false)
  const [approved, approve] = useState(false)
  const [error, fail] = useState('')
  const top = useRef<HTMLHeadingElement>(null)
  const initial = useMemo(
    () => inspectBatch(original.items, repairIds).filter((r) => !r.item.confirmed),
    [original, repairIds],
  )
  const rows = useMemo(
    () => inspectBatch(drafts, repairIds).filter((r) => !r.item.confirmed),
    [drafts, repairIds],
  )
  const filtered = rows.filter(({ item }, idx) => {
    if (preview) return selection.has(item.id)
    const r = initial[idx]
    if (group && item.group !== group) return false
    if (
      (kind === 'duplicates' && !r.duplicates.length) ||
      (kind === 'ready' && !r.ready) ||
      (kind === 'alerts' && !r.alerts.length) ||
      (kind === 'blocked' && !r.blocked) ||
      (kind === 'selected' && !selection.has(item.id))
    )
      return false
    return normalize(describe(r.item)).includes(normalize(query.trim()))
  })
  const index = Math.min(page, Math.max(0, Math.ceil(filtered.length / size) - 1))
  const visible = preview ? filtered : filtered.slice(index * size, (index + 1) * size)
  const ready = visible.filter((r) => r.ready)
  const dirty = drafts.filter((i, k) => i !== original.items[k] && !selection.has(i.id)).length
  function toggle(ids: string[], add: boolean) {
    const next = new Set(selection)
    for (const id of ids)
      if (add) next.add(id)
      else next.delete(id)
    select(next)
    approve(false)
    fail('')
  }
  function edit(next: Item) {
    setDrafts(drafts.map((i) => (i.id === next.id ? next : i)))
    toggle([next.id], false)
  }
  function focus() {
    requestAnimationFrame(() => top.current?.focus())
  }
  function confirm() {
    if (!approved || profile !== original) return
    const next = confirmBatch(original, drafts, selection)
    if (!next) return fail('Revisa las fechas y el tipo de práctica antes de guardar.')
    save(next)
  }
  function exit() {
    if (
      (selection.size || drafts !== original.items) &&
      !window.confirm('¿Cerrar sin guardar las selecciones y ediciones de este lote?')
    )
      return
    close()
  }
  const actions = (
    <div className="actions">
      {preview ? (
        <>
          <button
            className="btn"
            onClick={() => {
              review(false)
              approve(false)
              focus()
            }}
          >
            Volver a la selección
          </button>
          <button className="btn primary" disabled={!approved || profile !== original} onClick={confirm}>
            Confirmar y guardar ({selection.size})
          </button>
        </>
      ) : (
        <>
          <button
            className="btn"
            disabled={!selection.size}
            onClick={() => {
              select(new Set())
              go(0)
            }}
          >
            Limpiar selección
          </button>
          <button
            className="btn primary"
            disabled={!selection.size}
            onClick={() => {
              review(true)
              focus()
            }}
          >
            Revisar selección ({selection.size})
          </button>
        </>
      )}
    </div>
  )
  return (
    <Modal wide title="Revisar pendientes" close={exit}>
      <h3 ref={top} tabIndex={-1}>
        {preview ? 'Comprueba las fichas antes de confirmar' : 'Revisión por lotes'}
      </h3>
      {profile !== original && (
        <p role="alert">Tu perfil cambió en otra pestaña. Cierra y vuelve a abrir la revisión.</p>
      )}
      {!preview ? (
        <>
          <p>
            La revisión es local. Las alertas y los filtros corresponden al inicio del lote. Guarda cada
            grupo para retomar después.
          </p>
          <div className="fields mt-4">
            <label>
              Buscar en pendientes
              <input
                type="search"
                value={query}
                placeholder="Cargo, proyecto o herramienta"
                onChange={(e) => {
                  search(e.target.value)
                  go(0)
                }}
              />
            </label>
            <label>
              Grupo
              <select
                value={group}
                onChange={(e) => {
                  filter(e.target.value)
                  go(0)
                }}
              >
                <option value="">Todos los grupos</option>
                {groups.map((g) => {
                  const count = initial.filter((r) => r.item.group === g).length
                  return count ? (
                    <option key={g} value={g}>
                      {g} ({count})
                    </option>
                  ) : null
                })}
              </select>
            </label>
            <label>
              Estado de revisión
              <select
                value={kind}
                onChange={(e) => {
                  show(e.target.value)
                  go(0)
                }}
              >
                <option value="">Todos los pendientes ({initial.length})</option>
                <option value="ready">Sin alertas ({initial.filter((r) => r.ready).length})</option>
                <option value="duplicates">
                  Posibles duplicados ({initial.filter((r) => r.duplicates.length).length})
                </option>
                <option value="alerts">
                  Datos por revisar ({initial.filter((r) => r.alerts.length).length})
                </option>
                <option value="blocked">
                  Falta completar ({initial.filter((r) => r.blocked).length})
                </option>
                <option value="selected">Selección actual ({selection.size})</option>
              </select>
            </label>
          </div>
          <p className="mt-3" role="status">
            {filtered.length
              ? index * size +
                1 +
                '–' +
                (index * size + visible.length) +
                ' de ' +
                filtered.length +
                ' fichas'
              : 'No hay coincidencias'}{' '}
            · {selection.size} seleccionadas en total
          </p>
          <div className="actions">
            <button
              className="btn"
              disabled={!ready.length}
              onClick={() =>
                toggle(
                  ready.map((r) => r.item.id),
                  true,
                )
              }
            >
              Marcar sin alertas de esta página ({ready.length})
            </button>
          </div>
          <p className="mt-2">
            Los posibles duplicados se comparan individualmente. Si ya existe la misma ficha, déjala
            pendiente. No se fusiona ni se borra nada.
          </p>
          {actions}
        </>
      ) : (
        <>
          <p>
            Solo se confirmarán estas {selection.size} fichas. Las demás seguirán pendientes. Las fechas,
            la práctica y las cifras deben coincidir con tus fuentes.
          </p>
          {!!dirty && <p role="alert">Hay {dirty} ediciones sin seleccionar que no se guardarán.</p>}
        </>
      )}
      {visible.map(({ item: i, alerts, duplicates, blocked }) => (
        <section className="aiCard" key={i.id}>
          <small>{i.group}</small>
          <b>{i.title || 'Sin título'}</b>
          <p className="whitespace-pre-wrap">{describe(i).split('\n').slice(1).join('\n')}</p>
          {(i.organization || i.start || i.end || i.current) && (
            <p>
              {[i.organization, i.start, i.current ? 'Actualidad' : i.end].filter(Boolean).join(' · ')}
            </p>
          )}
          {i.evidence && (
            <details>
              <summary>Ver fuente privada</summary>
              <p className="whitespace-pre-wrap">{i.evidence}</p>
            </details>
          )}
          {alerts.map((a) => (
            <p key={a}>
              <b>Revisar</b> · {a}
            </p>
          ))}
          {duplicates.map((other) => (
            <div className="reviewPanel" key={other.id}>
              <b>Posible duplicado · {other.confirmed ? 'Confirmado' : 'Pendiente'}</b>
              <p className="whitespace-pre-wrap">{describe(other)}</p>
            </div>
          ))}
          {!preview && (
            <>
              {blocked && (
                <p>
                  {needsPractice(i)
                    ? 'Indica el tipo de práctica para marcar esta ficha.'
                    : 'Comprueba título y fechas antes de marcar.'}
                </p>
              )}
              <details>
                <summary>Editar esta ficha</summary>
                <div className="fields mt-3">
                  <EntryFields
                    batch
                    i={
                      i.group === groups[6] && needsPractice(i) ? { ...i, practice: 'Por confirmar' } : i
                    }
                    set={edit}
                  />
                </div>
              </details>
              <label>
                <input
                  type="checkbox"
                  disabled={blocked}
                  checked={selection.has(i.id)}
                  onChange={(e) => toggle([i.id], e.target.checked)}
                />
                {duplicates.length
                  ? 'Es una ficha distinta · '
                  : alerts.length
                    ? 'Revisé la alerta · '
                    : 'Incluir · '}
                {i.title}
              </label>
            </>
          )}
        </section>
      ))}
      {preview ? (
        <label className="flex gap-3">
          <input type="checkbox" checked={approved} onChange={(e) => approve(e.target.checked)} />
          Confirmo la veracidad y el alcance de las fichas seleccionadas
        </label>
      ) : (
        filtered.length > size && (
          <div className="actions">
            <button
              className="btn"
              disabled={index === 0}
              onClick={() => {
                go(index - 1)
                focus()
              }}
            >
              Anterior
            </button>
            <span>
              Página {index + 1} de {Math.ceil(filtered.length / size)}
            </span>
            <button
              className="btn"
              disabled={(index + 1) * size >= filtered.length}
              onClick={() => {
                go(index + 1)
                focus()
              }}
            >
              Siguiente
            </button>
          </div>
        )
      )}
      {error && <p role="alert">{error}</p>}
      {preview ? (
        actions
      ) : (
        <div className="actions">
          <button
            className="btn primary"
            disabled={!selection.size}
            onClick={() => {
              review(true)
              focus()
            }}
          >
            Ver y confirmar ({selection.size})
          </button>
        </div>
      )}
    </Modal>
  )
}
