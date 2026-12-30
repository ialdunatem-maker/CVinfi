import { BatchReview } from './BatchReview'
import { importWarnings, possibleDuplicate } from './domain/batch'
import { useMemo, useState } from 'react'
import { ClipboardCheck, Files } from 'lucide-react'
import { examples } from './domain/examples'
import { buildMatrix } from './domain/matrix'
import { Compatibility } from './Compatibility'
import { suggestions, applyCorrections } from './domain/profile-review'
import { type Profile, type Item } from './domain/model'
import { Modal } from './ui'

type Props = { profile: Profile; save: (profile: Profile) => void }
const label = (i: Item) =>
  [i.title, i.organization, i.start, i.current ? 'Actualidad' : i.end, i.tools]
    .filter(Boolean)
    .join(' · ')
export function ProfileReview({ profile, save }: Props) {
  const changes = useMemo(() => suggestions(profile), [profile])
  const repairIds = useMemo(() => new Set(changes.flatMap((c) => c.before.map((i) => i.id))), [changes])
  const checked = useMemo(
    () =>
      profile.items
        .filter((i) => i.confirmed)
        .map((item, k, items) => ({
          item,
          warnings: importWarnings(item),
          duplicates: items.slice(k + 1).filter((other) => possibleDuplicate(item, other)),
        }))
        .filter((r) => r.warnings.length || r.duplicates.length),
    [profile],
  )
  const [expanded, expand] = useState(false)
  const [dialog, open] = useState<'compare' | 'repair' | 'batch' | null>(null)
  const [selected, choose] = useState<number[]>([])
  const [previous, undo] = useState<{ old: Profile; next: Profile; batch?: boolean } | null>(null)
  const [error, fail] = useState('')
  const confirmed = profile.items.filter((i) => i.confirmed).length
  const pending = profile.items.length - confirmed
  const start = (view: 'compare' | 'repair') => {
    choose([])
    fail('')
    open(view)
  }
  if (!profile.items.length) return null
  return (
    <>
      <section className="box mb-5">
        <h2>Revisión del perfil</h2>
        <p className="mt-2">
          {confirmed === 1 ? '1 antecedente confirmado' : confirmed + ' antecedentes confirmados'} ·{' '}
          {pending === 1 ? '1 pendiente' : pending + ' pendientes'}
        </p>
        <progress
          aria-label="Fichas confirmadas"
          className="w-full mt-3"
          max={profile.items.length}
          value={confirmed}
        />
        {!!checked.length && (
          <details className="reviewPanel" onToggle={(event) => expand(event.currentTarget.open)}>
            <summary>Revisar fichas ya confirmadas ({checked.length})</summary>
            <p>Verifica estos datos en la ficha o revisa las correcciones sugeridas.</p>
            {expanded &&
              checked.map(({ item, warnings, duplicates }) => (
                <section key={item.id} className="aiCard">
                  <b>{label(item)}</b>
                  {warnings.map((w) => (
                    <p key={w}>{w}</p>
                  ))}
                  {duplicates.map((d) => (
                    <p key={d.id}>Posible duplicado · {label(d)}</p>
                  ))}
                </section>
              ))}
          </details>
        )}
        {!!changes.length && (
          <p className="mt-2">
            Encontramos posibles errores de importación. Puedes compararlos con lo que guardaste.
          </p>
        )}
        <div className="flex gap-3 mt-4 flex-wrap">
          {!!pending && (
            <button className="btn primary" onClick={() => open('batch')}>
              Revisar pendientes ({pending})
            </button>
          )}
          {!!changes.length && (
            <button className="btn" onClick={() => start('repair')}>
              <ClipboardCheck />
              Revisar sugerencias ({changes.length})
            </button>
          )}
          <button className="btn" onClick={() => start('compare')}>
            <Files />
            Comparar con ejemplos
          </button>
          {previous?.next === profile && (
            <button
              className="subtle"
              onClick={() => {
                save(previous.old)
                undo(null)
              }}
            >
              {previous.batch ? 'Deshacer último lote' : 'Deshacer correcciones'}
            </button>
          )}
        </div>
      </section>
      {dialog === 'batch' && (
        <BatchReview
          profile={profile}
          repairIds={repairIds}
          close={() => open(null)}
          save={(next) => {
            undo({ old: profile, next, batch: true })
            save(next)
            open(null)
          }}
        />
      )}
      {dialog === 'compare' && <Compare profile={profile} close={() => open(null)} />}
      {dialog === 'repair' && (
        <Modal wide title="Revisar sugerencias" close={() => open(null)}>
          <p>
            Selecciona solo los cambios correctos. Se reemplazarán las fichas que marques. Las
            competencias y certificaciones nuevas quedarán pendientes. Los CV anteriores se conservarán.
          </p>
          {changes.map(({ before, after, reason }, k) => (
            <section key={before[0].id} className="aiCard">
              <b>{reason}</b>
              <p>Actual · {before.map(label).join(' / ')}</p>
              <p className="accent">{after[0].group}</p>
              {after.map((i) => (
                <p key={i.id}>{label(i)}</p>
              ))}
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(k)}
                  onChange={(e) =>
                    choose(e.target.checked ? [...selected, k] : selected.filter((x) => x !== k))
                  }
                />
                Confirmo esta corrección
              </label>
            </section>
          ))}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button className="btn" onClick={() => open(null)}>
              Cancelar
            </button>
            <button
              className="btn primary"
              disabled={!selected.length}
              onClick={() => {
                const result = applyCorrections(
                  profile,
                  changes.filter((_, k) => selected.includes(k)),
                )
                if (!result.success)
                  return fail('Revisa estas fichas manualmente. Los datos no se modificaron.')
                undo({ old: profile, next: result.data })
                save(result.data)
                open(null)
              }}
            >
              Aplicar al perfil ({selected.length})
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
function Compare({ profile, close }: { profile: Profile; close: () => void }) {
  const [matrices, set] = useState(() => examples.map((o) => buildMatrix(profile, o.text)))
  return (
    <Modal title="Comparar con ejemplos" wide close={close}>
      <p>
        Estas ofertas son ejemplos. La comparación se hace en tu equipo con los antecedentes confirmados.
        No se guardan nuevos CV ni se envía información.
      </p>
      {examples.map((o, index) => (
        <section key={o.company} className="mt-5">
          <h3>{o.role}</h3>
          <p>{o.company}</p>
          <Compatibility
            matrix={matrices[index]}
            update={(m) => set(matrices.map((before, k) => (index === k ? m : before)))}
          />
        </section>
      ))}
      <div className="actions">
        <button className="btn primary" onClick={close}>
          Listo
        </button>
      </div>
    </Modal>
  )
}
