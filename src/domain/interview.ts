import { groups, interviewSchema, type Interview, type Item, type Profile } from './model'
import { normalize } from './resume'

export type Question = {
  item: Item
  reference: string
  question: string
  options: Interview['practice'][]
}

function ask(item: Item): Question | undefined {
  if (!item.confirmed || item.interview) return
  const { title, organization, start, current, end, group } = item
  const reference = [title, organization, start, current ? 'Actualidad' : end]
    .filter(Boolean)
    .join(' · ')
  if (group === groups[1]) {
    return {
      item,
      reference,
      question:
        '¿Qué aprendiste en «' +
        title +
        '»? Describe un ejercicio que hiciste o un tema que viste solo en teoría.',
      options: ['Durante estudios', 'Solo teoría'],
    }
  }
  const job = group === groups[0]
  if (!job && group !== groups[6] && group !== groups[7]) return
  const result = group === groups[7] ? title : item.achievements.split('\n').find((line) => line.trim())
  const question = result
    ? 'Registraste «' +
      result.trim().replace(/\.$/, '') +
      '». ¿Qué hiciste para conseguir ese resultado? Menciona las herramientas que usaste, si corresponde.'
    : !item.detail.trim()
      ? '¿Qué tarea realizaste personalmente y cómo la llevaste a cabo?'
      : !item.tools.trim()
        ? 'Si usaste alguna herramienta en esta función, ¿cómo te ayudó en una tarea concreta?'
        : '¿Qué resultado observaste al realizar estas tareas? Incluye cifras solo si puedes respaldarlas.'
  return {
    item,
    reference,
    question,
    options: job
      ? ['Profesional']
      : group === groups[6] &&
          (item.practice === 'Durante estudios' ||
            item.practice === 'Profesional' ||
            item.practice === 'Personal')
        ? [item.practice]
        : ['Profesional', 'Personal', 'Durante estudios'],
  }
}

export function questions(profile: Profile) {
  return profile.items
    .map(ask)
    .filter((q): q is Question => !!q)
    .sort((a, b) => priority(a.item) - priority(b.item))
}

function priority(i: Item) {
  if (i.achievements.trim() || i.group === groups[7]) return 0
  return i.group === groups[1] ? 1 : 2
}

const key = (text: string) =>
  normalize(text)
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/, '')
    .trim()

function repeated(profile: Profile, text: string) {
  const sentences = (s: string) =>
    s
      .split(/\n|(?<=[.!?])\s+/)
      .map(key)
      .filter(Boolean)
  const known = new Set(sentences(profile.summary))
  for (const item of profile.items) {
    if (item.group === groups[9]) continue
    for (const field of [
      item.title,
      item.detail,
      item.achievements,
      item.tools,
      item.interview?.text ?? '',
    ]) {
      known.add(key(field))
      for (const line of sentences(field)) known.add(line)
    }
  }
  if (known.has(key(text))) return true
  for (const line of sentences(text)) {
    if (known.has(line)) return true
    known.add(line)
  }
  return false
}

// La vista previa y la confirmación se validan contra la misma ficha.
export function preview(profile: Profile, q: Question, text: string, practice: string) {
  if (!profile.items.includes(q.item))
    return {
      error: 'El perfil cambió. Cierra la entrevista y vuelve a abrirla para revisar la ficha.',
    } as const
  if (!q.options.some((option) => option === practice))
    return { error: 'Indica el tipo de práctica antes de revisar tu respuesta.' } as const
  const result = interviewSchema.safeParse({
    source: 'Entrevista guiada',
    reference: q.reference,
    question: q.question,
    text,
    practice,
    confirmed: true,
  })
  if (!result.success || !/\p{L}/u.test(text))
    return {
      error: 'Escribe una respuesta de hasta 600 caracteres que describa tu aporte o aprendizaje.',
    } as const
  if (repeated(profile, text))
    return {
      error:
        'Hay una frase repetida o que ya está en tu perfil. Deja solo el detalle nuevo u omite la pregunta.',
    } as const
  return { answer: result.data } as const
}

export function confirmAnswer(profile: Profile, q: Question, answer: Interview): Profile | undefined {
  const check = preview(profile, q, answer.text, answer.practice)
  if (!check.answer || q.item.interview || !q.item.confirmed) return
  return {
    ...profile,
    items: profile.items.map((i) => (i === q.item ? { ...i, interview: check.answer } : i)),
  }
}
