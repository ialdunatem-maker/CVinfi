import { Field, Select } from './ui'
import {
  groups,
  isSkill,
  practices,
  projectPractices,
  scopedProject,
  levels,
  origins,
  type Group,
  type Item,
} from './domain/model'
const labels: Record<Group, string> = {
  'Experiencia laboral': 'Cargo',
  'Formación académica': 'Título o carrera',
  'Competencias técnicas': 'Competencia',
  'Competencias conductuales': 'Competencia',
  Certificaciones: 'Certificación',
  Idiomas: 'Idioma',
  Proyectos: 'Proyecto',
  'Logros cuantificables': 'Logro',
  'Conocimientos en desarrollo': 'Conocimiento',
  'Evidencias profesionales': 'Nombre de la evidencia',
}
export function EntryFields({
  i,
  set,
  batch = false,
}: {
  i: Item
  set: (item: Item) => void
  batch?: boolean
}) {
  const bind = (k: keyof Item) => ({
    value: String(i[k]),
    set: (v: string) => set({ ...i, [k]: v }),
  })
  const skill = isSkill(i.group)

  return (
    <>
      <Field label={labels[i.group]} required full={skill} {...bind('title')} />
      {skill ? (
        <>
          <Field label="Proyecto, curso o experiencia de origen" {...bind('organization')} />
          <Select label="Nivel" options={levels} {...bind('level')} />
          <Select label="Procedencia" options={origins} {...bind('origin')} />
          <Select label="Experiencia práctica" options={practices} {...bind('practice')} />
        </>
      ) : (
        <>
          <Field label="Empresa o institución" {...bind('organization')} />
          {(scopedProject(i) || (batch && i.group === groups[6])) && (
            <Select
              label="Tipo de práctica del proyecto"
              options={projectPractices}
              {...bind('practice')}
            />
          )}
          <Field label="Inicio" placeholder="AAAA o AAAA-MM" limit={7} {...bind('start')} />
          {!i.current && (
            <Field label="Término" placeholder="AAAA o AAAA-MM" limit={7} {...bind('end')} />
          )}
          <label className="check col-span-full">
            <input
              type="checkbox"
              checked={i.current}
              onChange={(e) => set({ ...i, current: e.target.checked, end: '' })}
            />
            En curso
          </label>
        </>
      )}
      <Field
        label={
          i.group === groups[0]
            ? 'Funciones realizadas'
            : i.group === groups[1]
              ? '¿Qué aprendiste en estos estudios?'
              : skill
                ? '¿Cómo lo aprendiste o aplicaste?'
                : 'Descripción'
        }
        placeholder={
          i.group === groups[1]
            ? 'Ramos, herramientas, ejercicios y proyectos que realizaste'
            : undefined
        }
        multi
        limit={2500}
        {...bind('detail')}
      />
      {(i.group === groups[0] || i.group === groups[6]) && (
        <>
          <Field full label="Herramientas utilizadas" limit={600} {...bind('tools')} />
          <Field full label="Logros y resultados" limit={1000} {...bind('achievements')} />
          {i.group === groups[0] && (
            <Field
              full
              multi
              label="Logro que quieres mostrar en el CV"
              placeholder="Opcional. Usa este campo para indicar cómo quieres presentar el logro."
              limit={600}
              value={i.cvAchievement ?? ''}
              set={(cvAchievement) => set({ ...i, cvAchievement })}
            />
          )}
        </>
      )}
      {(skill || scopedProject(i)) && i.practice === 'Por confirmar' && (
        <p className="col-span-full">
          Indica el tipo de práctica antes de confirmar o deja la ficha pendiente.
        </p>
      )}
      <Field full label="Evidencia o referencia privada" limit={600} {...bind('evidence')} />
      {!batch && (
        <label className="check col-span-full">
          <input
            type="checkbox"
            checked={i.confirmed}
            onChange={(e) => set({ ...i, confirmed: e.target.checked })}
          />
          Confirmo la veracidad de este antecedente
        </label>
      )}
      <p className="col-span-full">
        Se excluyen del CV los datos pendientes, las evidencias privadas y las habilidades marcadas «Sin
        experiencia».
      </p>
    </>
  )
}
