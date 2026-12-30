import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, FileJson, MessagesSquare, Upload } from 'lucide-react'
import { confirmAnswer, preview, questions, type Question } from './domain/interview'
import { answerLine } from './domain/resume'
import type { Interview, Profile } from './domain/model'
import { Field, Modal, Select } from './ui'

type Props = { profile: Profile; save: (profile: Profile) => void }

export function ProfileInterview({
  profile,
  save,
  startImport,
}: Props & { startImport: (type: 'cv' | 'memory') => void }) {
  const available = useMemo(() => questions(profile), [profile])
  const [queue, setQueue] = useState<Question[] | null>(null)
  const [index, setIndex] = useState(0)
  const [saved, setSaved] = useState(0)
  const close = () => setQueue(null)
  const active = queue?.[index]
  const ready = available.length > 0
  const answered = profile.items.some((i) => i.interview)
  return (
    <>
      <section className="box cvIntro mb-5">
        <div className="grow basis-80">
          <h2>
            {ready ? 'Entrevista guiada' : answered ? 'Entrevista al día' : 'Comienza con tu currículum'}
          </h2>
          <p>
            {ready
              ? 'Una pregunta a la vez sobre tus antecedentes. Solo se guardan las respuestas que confirmes en este navegador. Sin IA ni envíos a Groq.'
              : answered
                ? 'Puedes revisar tus respuestas en cada ficha. Al confirmar nuevos antecedentes podrás responder más preguntas.'
                : 'Importa un CV o agrega una ficha. Confirma una experiencia, estudio, proyecto o logro para iniciar la entrevista guiada.'}
          </p>
        </div>
        <button className={ready ? 'btn' : 'btn primary'} onClick={() => startImport('cv')}>
          <Upload /> Importar CV
        </button>
        {ready && (
          <button
            className="btn primary"
            onClick={() => {
              setQueue(available)
              setSaved(0)
              setIndex(0)
            }}
          >
            <MessagesSquare /> Iniciar entrevista
          </button>
        )}
        <div className="flex items-center gap-3 flex-wrap w-full border-t border-[var(--frame)] pt-4">
          <div className="grow basis-64">
            <h3>Proyectos y aprendizajes de tus chats</h3>
            <p className="mt-1">
              Copia las instrucciones para tu chat y carga el archivo que te entregue.
            </p>
          </div>
          <button className="btn" onClick={() => startImport('memory')}>
            <FileJson /> Importar memoria
          </button>
        </div>
      </section>
      {queue && (
        <Modal title="Entrevista guiada" close={close}>
          {active ? (
            <Step
              key={active.item.id}
              q={active}
              profile={profile}
              index={index}
              total={queue.length}
              advance={(next) => {
                if (next) {
                  save(next)
                  setSaved(saved + 1)
                }
                setIndex(index + 1)
              }}
            />
          ) : (
            <>
              <h3 role="status">Terminaste esta ronda</h3>
              <p className="mt-2">Respuestas incorporadas al perfil · {saved}</p>
              {saved > 0 && (
                <p>
                  Puedes revisarlas en cada ficha y usarlas en los próximos CV. Los anteriores se
                  mantienen.
                </p>
              )}
              {saved < queue.length && (
                <p>Al iniciar otra entrevista podrás retomar las preguntas omitidas.</p>
              )}
              <div className="actions">
                <button className="btn primary" autoFocus onClick={close}>
                  Listo
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  )
}

function Step({
  q,
  profile,
  index,
  total,
  advance,
}: {
  q: Question
  profile: Profile
  index: number
  total: number
  advance: (next?: Profile) => void
}) {
  const [text, setText] = useState('')
  const [practice, select] = useState(q.options.length === 1 ? q.options[0] : '')
  const [review, setReview] = useState<Interview | null>(null)
  const [error, fail] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
    heading.current?.scrollIntoView({ block: 'start' })
  }, [review])
  const { item } = q
  const stale = !profile.items.includes(item)
  return (
    <>
      <h3 className="accent text-sm" ref={heading} tabIndex={-1}>
        {review ? 'Revisa tu respuesta' : 'Pregunta ' + (index + 1) + ' de ' + total} · {item.group}
      </h3>
      <section className="aiCard">
        <b>{q.reference}</b>
        {!review && (item.detail || item.tools) && (
          <details>
            <summary>Ver lo que ya registraste</summary>
            <p className="whitespace-pre-line">{item.detail}</p>
            {item.tools && <p>Herramientas · {item.tools}</p>}
          </details>
        )}
        <h3>{q.question}</h3>
      </section>
      {stale ? (
        <p role="alert">El perfil cambió. Cierra la entrevista y vuelve a abrirla antes de continuar.</p>
      ) : review ? (
        <>
          <b>Así se agregará a tus próximos CV</b>
          <p className="my-3 whitespace-pre-wrap">{answerLine(review)}</p>
          <p>
            Fuente privada · {review.source} · {review.practice}
          </p>
          <p>
            Al confirmar, declaras que la respuesta es fiel a tus antecedentes. Se agregará a esta ficha
            sin reemplazar lo que ya registraste.
          </p>
          <div className="actions">
            <button className="btn" onClick={() => setReview(null)}>
              Editar respuesta
            </button>
            <button
              className="btn primary"
              onClick={() => {
                const next = confirmAnswer(profile, q, review)
                if (next) advance(next)
                else fail('No se pudo agregar. Revisa la ficha e intenta de nuevo.')
              }}
            >
              <Check /> Confirmar y agregar
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const result = preview(profile, q, text, practice)
            if (result.answer) setReview(result.answer)
            fail(result.error ?? '')
          }}
        >
          <div className="grid gap-3">
            {q.options.length > 1 && (
              <Select
                label="Tipo de práctica"
                value={practice}
                set={(v) => {
                  select(v)
                  fail('')
                }}
                options={['Selecciona una opción', ...q.options]}
              />
            )}
            <Field
              label="Tu respuesta"
              multi
              limit={600}
              value={text}
              set={(v) => {
                setText(v)
                fail('')
              }}
              placeholder="Escribe una frase tal como quieres que aparezca en tu CV."
            />
          </div>
          <p className="mt-2 text-sm">
            Al omitir o cerrar, se descarta este borrador. Puedes retomar la pregunta más adelante.
          </p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => advance()}>
              Omitir
            </button>
            <button className="btn primary">Revisar respuesta</button>
          </div>
        </form>
      )}
      {error && (
        <p className="mt-3" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
