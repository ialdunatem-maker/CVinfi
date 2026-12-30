import { useEffect, useRef, useState } from 'react'
import { FileUp, ShieldCheck, Plus, Check } from 'lucide-react'
import { EntryFields } from './EntryFields'
import { Field, Modal, Select } from './ui'
import { maxCV, readCV } from './domain/read-cv'
import { parseCV, sameEntry } from './domain/parse-cv'
import {
  emptyPersonal,
  groups,
  isSkill,
  itemSchema,
  newItem,
  personalSchema,
  profileSchema,
  type Item,
  type Profile,
} from './domain/model'

type Props = { profile: Profile; close: () => void; save: (profile: Profile) => void }
type Draft = ReturnType<typeof parseCV>
type Key = keyof typeof emptyPersonal
const labels: Record<Key, string> = {
  name: 'Nombre completo',
  headline: 'Título profesional',
  email: 'Correo electrónico',
  phone: 'Teléfono',
  city: 'Ciudad y país',
  link: 'LinkedIn o portafolio',
  summary: 'Resumen profesional',
}
const keys = Object.keys(labels) as Key[]
export function ProfileImport(props: Props) {
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [loading, status] = useState('')
  const [error, fail] = useState('')
  const [draft, review] = useState<Draft | null>(null)
  const abort = useRef<AbortController | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => () => abort.current?.abort(), [])
  async function read(file?: File) {
    if (!file || loading) return
    const controller = new AbortController()
    abort.current = controller
    status('Leyendo el archivo…')
    fail('')
    try {
      const data = await readCV(file, status, controller.signal)
      if (!controller.signal.aborted) {
        setText(data)
        setName(file.name)
      }
    } catch (e) {
      if (!controller.signal.aborted)
        fail(e instanceof Error ? e.message : 'No se pudo leer el CV. Pega el texto para continuar.')
    } finally {
      status('')
    }
  }
  if (draft) return <Review {...props} draft={draft} text={text} back={() => review(null)} />
  return (
    <Modal wide title="Importar currículum" close={props.close}>
      <p>
        Sube una versión de tu CV o pega el texto. Podrás revisar todos los datos antes de guardarlos.
      </p>
      <input
        hidden
        ref={fileInput}
        type="file"
        aria-label="Archivo de currículum"
        accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,.webp"
        onChange={(e) => {
          void read(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <button
        className="drop w-full my-4"
        disabled={!!loading}
        onClick={() => fileInput.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void read(e.dataTransfer.files[0])
        }}
      >
        <FileUp />
        <b>{name || 'Seleccionar archivo o arrastrarlo aquí'}</b>
        <span>PDF, DOCX, TXT o imagen · Hasta 8 MB</span>
        <span>PDF de hasta 15 páginas, incluidos escaneos</span>
      </button>
      {loading && <p role="status">{loading}</p>}
      <label>
        {name ? 'Revisa el texto extraído' : 'O pega aquí el texto de tu CV'}
        <textarea
          rows={9}
          disabled={!!loading}
          maxLength={maxCV}
          placeholder={'Nombre y profesión\nExperiencia laboral\nFormación académica\nHabilidades'}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            fail('')
          }}
        />
      </label>
      <p className="mt-2">
        Si hay columnas o páginas escaneadas, revisa el orden y las fechas. Usa una línea por título de
        sección y por cargo.
      </p>
      <p className="note">
        <ShieldCheck />
        Lectura local. No se guarda el archivo ni se envía a Groq.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="btn" onClick={props.close}>
          Cancelar
        </button>
        <button
          className="btn primary"
          disabled={!!loading || !text.trim()}
          onClick={() => {
            const parsed = parseCV(text)
            if (parsed.items.length > 120)
              return fail('Hay más de 120 antecedentes. Importa el CV por secciones.')
            review(parsed)
          }}
        >
          Identificar antecedentes
        </button>
      </div>
    </Modal>
  )
}

function Review({
  profile,
  close,
  save,
  draft,
  text,
  back,
}: Props & { draft: Draft; text: string; back: () => void }) {
  const [base] = useState(profile)
  const [personal, edit] = useState(() => {
    const p = { ...emptyPersonal }
    for (const k of keys) p[k] = profile[k] || draft.personal[k]
    return p
  })
  const [items, set] = useState(draft.items)
  const [excluded, exclude] = useState(() =>
    draft.items
      .filter((item, i) =>
        [...profile.items, ...draft.items.slice(0, i)].some((old) => sameEntry(old, item)),
      )
      .map((t) => t.id),
  )
  const [error, fail] = useState('')
  const [ok, confirm] = useState(false)
  const [group, choose] = useState<string>(groups[0])
  const included = items.filter((i) => !excluded.includes(i.id))
  const changed = keys.some((k) => personal[k] !== base[k])
  function reset() {
    confirm(false)
    fail('')
  }
  function add(item: Item) {
    reset()
    set([...items, item])
    requestAnimationFrame(() => document.getElementById(item.id)?.scrollIntoView({ block: 'center' }))
  }
  function submit() {
    if (base !== profile)
      return fail(
        'El perfil cambió en otra pestaña. Cierra esta vista y vuelve a importar para revisar los datos actuales.',
      )
    if (!personalSchema.safeParse(personal).success)
      return fail('Revisa el formato del correo y la extensión de los datos personales.')
    for (const [index, item] of included.entries()) {
      const duplicate = [...profile.items, ...included.slice(0, index)].some((old) =>
        sameEntry(old, item),
      )
      if (duplicate || !itemSchema.safeParse(item).success) {
        const row = document.getElementById(item.id)
        if (row) {
          row.querySelector('details')?.setAttribute('open', '')
          row.scrollIntoView({ block: 'center' })
        }
        if (isSkill(item.group) && item.confirmed && item.practice === 'Por confirmar')
          return fail('Indica la experiencia práctica para «' + item.title + '».')
        return fail(
          duplicate
            ? 'Este registro ya existe. Desmárcalo o distingue el cargo, institución o fechas.'
            : 'Revisa título, extensión de campos y fechas. Usa AAAA o AAAA-MM.',
        )
      }
    }
    const result = profileSchema.safeParse({ ...personal, items: [...base.items, ...included] })
    if (!result.success) return fail('Revisa los datos seleccionados antes de guardar.')
    save(result.data)
  }
  return (
    <Modal title="Revisa tu perfil" wide close={close}>
      <p>
        Conservamos los datos que ya tenías. Puedes elegir qué agregar y corregir lo que falte. Los
        antecedentes quedarán pendientes hasta que confirmes su veracidad.
      </p>
      <details>
        <summary>Consultar el CV original</summary>
        <p className="whitespace-pre-wrap">{text}</p>
      </details>
      <h3 className="mt-3 mb-3">Datos personales</h3>
      <div className="fields">
        {keys.map((k) => (
          <div key={k} className={k === 'summary' ? 'col-span-full' : ''}>
            <Field
              label={labels[k]}
              value={personal[k]}
              multi={k === 'summary'}
              limit={k === 'summary' ? 1500 : k === 'phone' ? 40 : k === 'link' ? 350 : 180}
              set={(v) => {
                reset()
                edit({ ...personal, [k]: v })
              }}
            />
            {base[k] && draft.personal[k] && draft.personal[k] !== base[k] && (
              <>
                <p className="text-sm mt-2">En el CV · {draft.personal[k]}</p>
                <button
                  className="subtle"
                  onClick={() => {
                    reset()
                    edit({ ...personal, [k]: personal[k] === base[k] ? draft.personal[k] : base[k] })
                  }}
                >
                  {personal[k] === base[k] ? 'Usar dato del CV' : 'Recuperar dato anterior'}
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <h3 className="mt-6">Antecedentes · {included.length} seleccionados</h3>
      <p>
        Abre cada ficha para editarla y confirmarla. Revisa especialmente el tipo de práctica de las
        competencias.
      </p>
      {!items.length && (
        <p role="alert">
          No reconocimos secciones de antecedentes. Puedes agregarlas aquí o volver al texto y separar
          los títulos, como «Experiencia laboral» y «Formación académica».
        </p>
      )}
      {items.map((item, index) => {
        const checked = !excluded.includes(item.id)
        const duplicate = [
          ...base.items,
          ...items.slice(0, index).filter((i) => !excluded.includes(i.id)),
        ].some((old) => sameEntry(old, item))
        const valid = itemSchema.safeParse(item).success
        const change = (value: Item) => {
          reset()
          set(items.map((i) => (i.id === item.id ? value : i)))
        }
        return (
          <section key={item.id} id={item.id} className="aiCard">
            <label>
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  reset()
                  exclude(checked ? [...excluded, item.id] : excluded.filter((id) => id !== item.id))
                }}
              />
              <span>
                {item.title || 'Nuevo antecedente'}
                <small className="block">
                  {[item.group, item.organization, item.start, item.current ? 'Actualidad' : item.end]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
            </label>
            {duplicate && <p>Posible duplicado. Se conserva el registro anterior.</p>}
            {!valid && checked && (
              <p role="alert">
                {isSkill(item.group) && item.confirmed && item.practice === 'Por confirmar'
                  ? 'Indica la experiencia práctica antes de confirmar.'
                  : 'Completa el título y revisa la extensión de los campos y las fechas.'}
              </p>
            )}
            <details open={!draft.items.some((i) => i.id === item.id) || undefined}>
              <summary>
                {checked
                  ? item.confirmed
                    ? 'Confirmado'
                    : 'Revisar y confirmar'
                  : 'Revisar sin agregar'}
              </summary>
              <div className="fields cvEdit">
                <Select
                  label="Tipo de antecedente"
                  options={groups.slice(0, 9)}
                  value={item.group}
                  set={(v) => {
                    const next = v as Item['group']
                    change({
                      ...item,
                      group: next,
                      confirmed: false,
                      practice: isSkill(next)
                        ? isSkill(item.group)
                          ? item.practice
                          : 'Por confirmar'
                        : 'Sin experiencia',
                    })
                  }}
                />
                <EntryFields i={item} set={change} />
              </div>
              {item.group === groups[1] && item.title && (
                <button
                  className="btn mt-3"
                  onClick={() =>
                    add({
                      ...newItem(groups[2]),
                      origin: 'Estudios',
                      practice: 'Por confirmar',
                      organization: item.title,
                    })
                  }
                >
                  <Plus />
                  Agregar aprendizaje
                </button>
              )}
            </details>
          </section>
        )
      })}
      <div className="flex flex-wrap gap-3 items-end">
        <Select
          label="Agregar información que falta"
          options={groups.slice(0, 9)}
          value={group}
          set={choose}
        />
        <button
          className="btn"
          onClick={() =>
            add({
              ...newItem(group as Item['group']),
              practice: isSkill(group as Item['group']) ? 'Por confirmar' : 'Sin experiencia',
            })
          }
        >
          <Plus />
          Agregar ficha
        </button>
      </div>
      <label className="check mt-5">
        <input type="checkbox" checked={ok} onChange={(e) => confirm(e.target.checked)} />
        Revisé los datos personales y la selección. Quiero guardarlos en mi perfil.
      </label>
      <p>
        {included.filter((i) => i.confirmed).length} confirmados ·{' '}
        {included.filter((i) => !i.confirmed).length} pendientes de revisión
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button
          className="btn"
          onClick={() => {
            if (window.confirm('¿Volver al texto y descartar las correcciones de esta vista?')) back()
          }}
        >
          Volver al texto
        </button>
        <button
          className="btn primary"
          disabled={!ok || (!changed && !included.length)}
          onClick={submit}
        >
          <Check />
          Guardar en mi perfil
        </button>
      </div>
    </Modal>
  )
}
