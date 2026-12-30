import { ProfileReview } from './ProfileReview'
import { ProfileInterview } from './ProfileInterview'
import { EntryFields } from './EntryFields'
import { ProfileImport } from './ProfileImport'
import { MemoryImport } from './MemoryImport'
import { useState } from 'react'
import {
  GraduationCap,
  ChevronRight,
  Check,
  Plus,
  Pencil,
  Trash2,
  UserRound,
  ArrowRight,
} from 'lucide-react'
import {
  groups,
  itemSchema,
  personalSchema,
  progress,
  isSkill,
  scopedProject,
  newItem,
  type Profile,
  type Item,
} from './domain/model'
import { Field, Modal, Hero } from './ui'

type Props = { profile: Profile; save: (next: Profile) => void; go: () => void }
export function ProfilePage({ profile, save, go }: Props) {
  const [importing, startImport] = useState<'cv' | 'memory' | null>(null)
  const ImportDialog = importing === 'memory' ? MemoryImport : ProfileImport
  const [edit, setEdit] = useState<Item | 'personal' | null>(null)
  const [remove, setRemove] = useState<Item | null>(null)
  return (
    <>
      <Hero
        title="Mi perfil"
        subtitle="Registra tus antecedentes una vez y confirma los que quieras incluir en tus CV."
      />
      <ProfileReview profile={profile} save={save} />
      <ProfileInterview profile={profile} save={save} startImport={startImport} />
      {importing && (
        <ImportDialog
          profile={profile}
          close={() => startImport(null)}
          save={(p) => {
            save(p)
            startImport(null)
          }}
        />
      )}
      <section className="box flex gap-4 items-center flex-wrap">
        <span className="avatar">
          <UserRound />
        </span>
        <div className="grow min-w-0">
          <h2>{profile.name || 'Datos personales'}</h2>
          <p>
            {[profile.headline, profile.email].filter(Boolean).join(' · ') ||
              'Nombre, contacto y resumen profesional'}
          </p>
          <small>Datos básicos · {Math.round((progress(profile) * 100) / 7)}%</small>
        </div>
        <button className="btn" onClick={() => setEdit('personal')}>
          <Pencil /> {profile.name ? 'Editar datos' : 'Completar datos'}
        </button>
      </section>
      <div className="box mt-5 !py-1">
        {groups.map((g) => {
          const list = profile.items.filter((i) => i.group === g)
          return (
            <section key={g} className="groupRow">
              <div className="flex items-center gap-3">
                <h3 className="grow">
                  {g} <span className="muted text-sm ml-1">{list.length}</span>
                </h3>
                <button className="icon" aria-label={'Agregar ' + g} onClick={() => setEdit(newItem(g))}>
                  <Plus />
                </button>
              </div>
              {g === groups[1] && list.length > 0 && (
                <p className="mb-2 text-sm">
                  Usa el birrete junto a tu carrera para registrar lo que aprendiste y cómo lo
                  practicaste.
                </p>
              )}
              {list.map((i) => (
                <div className="row" key={i.id}>
                  <button className="text-left grow min-w-0" onClick={() => setEdit(i)}>
                    <b>{i.title}</b>
                    <p>
                      {[
                        i.organization,
                        i.start,
                        i.current ? 'Actualidad' : i.end,
                        isSkill(g) || scopedProject(i) ? i.practice : '',
                        isSkill(g) && i.origin === 'Estudios' ? 'Estudios' : '',
                        i.confirmed ? 'Confirmado' : 'Pendiente',
                        i.interview?.source,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </button>
                  {g === groups[1] && (
                    <button
                      className="icon"
                      aria-label={'Agregar aprendizaje de ' + i.title}
                      title="Agregar aprendizaje"
                      onClick={() =>
                        setEdit({
                          ...newItem(groups[2]),
                          origin: 'Estudios',
                          practice: 'Por confirmar',
                          organization: i.title,
                        })
                      }
                    >
                      <GraduationCap />
                    </button>
                  )}
                  <button
                    className="icon"
                    aria-label={'Eliminar ' + i.title}
                    onClick={() => setRemove(i)}
                  >
                    <Trash2 />
                  </button>
                  <button className="icon" aria-label={'Editar ' + i.title} onClick={() => setEdit(i)}>
                    <ChevronRight />
                  </button>
                </div>
              ))}
            </section>
          )
        })}
      </div>
      <div className="actions mt-5">
        <button className="btn primary" onClick={go}>
          Ir a generar CV <ArrowRight />
        </button>
      </div>
      {edit === 'personal' && (
        <Personal
          profile={profile}
          close={() => setEdit(null)}
          save={(p) => {
            save(p)
            setEdit(null)
          }}
        />
      )}
      {edit && edit !== 'personal' && (
        <Entry
          item={edit}
          close={() => setEdit(null)}
          save={(i) => {
            const items = profile.items.some((x) => x.id === i.id)
              ? profile.items.map((x) => (x.id === i.id ? i : x))
              : [...profile.items, i]
            save({ ...profile, items })
            setEdit(null)
          }}
        />
      )}
      {remove && (
        <Modal title="Eliminar antecedente" close={() => setRemove(null)}>
          <p>Se eliminará «{remove.title}» del perfil. Los CV guardados conservarán su contenido.</p>
          <div className="actions">
            <button className="btn" onClick={() => setRemove(null)}>
              Cancelar
            </button>
            <button
              className="btn danger"
              onClick={() => {
                save({ ...profile, items: profile.items.filter((x) => x.id !== remove.id) })
                setRemove(null)
              }}
            >
              Eliminar
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
function Personal({ profile, save, close }: Omit<Props, 'go'> & { close: () => void }) {
  const [p, set] = useState(profile)
  const [error, fail] = useState('')
  const bind = (k: keyof Omit<Profile, 'items'>) => ({
    value: p[k],
    set: (v: string) => set({ ...p, [k]: v }),
  })
  return (
    <Modal title="Datos personales" close={close}>
      <form
        className="fields"
        onSubmit={(e) => {
          e.preventDefault()
          const r = personalSchema.safeParse(p)
          if (!r.success) return fail('Comprueba tu correo y los datos personales.')
          save({ ...r.data, items: profile.items })
        }}
      >
        <Field label="Nombre completo" {...bind('name')} />
        <Field label="Título profesional" {...bind('headline')} />
        <Field label="Correo electrónico" type="email" {...bind('email')} />
        <Field label="Teléfono" type="tel" limit={40} {...bind('phone')} />
        <Field label="Ciudad y país" {...bind('city')} />
        <Field label="LinkedIn o portafolio" limit={350} {...bind('link')} />
        <Field label="Resumen profesional" multi limit={1500} {...bind('summary')} />
        <p className="col-span-full">
          Estos datos se incluirán tal como los escribas. Puedes vaciar los campos para eliminarlos.
        </p>
        <Save error={error} />
      </form>
    </Modal>
  )
}
function Entry({ item, save, close }: { item: Item; save: (i: Item) => void; close: () => void }) {
  const [i, set] = useState(item)
  const [removeAnswer, setRemoveAnswer] = useState(false)
  const [error, fail] = useState('')
  return (
    <Modal title={i.group} close={close}>
      <form
        className="fields"
        onSubmit={(e) => {
          e.preventDefault()
          const r = itemSchema.safeParse(i)
          if (!r.success)
            return fail(
              (isSkill(i.group) || scopedProject(i)) && i.practice === 'Por confirmar' && i.confirmed
                ? 'Indica tu experiencia práctica antes de confirmar.'
                : i.title.trim()
                  ? 'Revisa las fechas de inicio y término.'
                  : 'Ingresa un nombre.',
            )
          save(removeAnswer ? { ...r.data, interview: undefined } : r.data)
        }}
      >
        <EntryFields i={i} set={set} />
        {i.interview && (
          <section className="col-span-full aiCard">
            <b>
              {i.interview.source} · {i.interview.practice}
            </b>
            <p>{i.interview.reference}</p>
            <p>{i.interview.question}</p>
            <span className="whitespace-pre-wrap">{i.interview.text}</span>
            <label>
              <input
                type="checkbox"
                checked={removeAnswer}
                onChange={(e) => setRemoveAnswer(e.target.checked)}
              />
              Quitar la respuesta al guardar cambios
            </label>
            <p>Podrás responder de nuevo. Los CV anteriores conservarán su contenido.</p>
          </section>
        )}
        <Save error={error} />
      </form>
    </Modal>
  )
}
function Save({ error }: { error: string }) {
  return (
    <div className="actions col-span-full">
      {error && <p role="alert">{error}</p>}
      <button className="btn primary">
        <Check /> Guardar cambios
      </button>
    </div>
  )
}
