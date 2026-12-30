import { expect, it } from 'vitest'
import { examples, sampleProfile } from '../src/domain/examples'
import { confirmAnswer, preview, questions } from '../src/domain/interview'
import { emptyProfile, groups, newItem, profileSchema } from '../src/domain/model'
import { buildMatrix } from '../src/domain/matrix'
import { compose } from '../src/domain/resume'
import { candidates } from '../src/domain/writing'
import { changesFor } from '../src/domain/adapt'
import { auditBlocks } from '../src/domain/semantic'

it('elige una pregunta por ficha confirmada, prioriza logros y excluye evidencias privadas', () => {
  const person = sampleProfile()
  const [job, pending, study] = person.items
  pending.confirmed = false
  const project = { ...newItem(groups[6]), title: 'Feria demo', confirmed: true }
  const achievement = { ...newItem(groups[7]), title: 'Organicé 3 talleres', confirmed: true }
  person.items = [
    project,
    study,
    job,
    pending,
    achievement,
    { ...newItem(groups[9]), confirmed: true, title: 'Referencia privada' },
  ]
  const queue = questions(person)
  expect(queue.map((q) => q.item)).toEqual([job, achievement, study, project])
  expect(queue[0].question).toContain('18 %')
  expect(queue[1].question).toContain(achievement.title)
  expect(queue[2].options).toEqual(['Durante estudios', 'Solo teoría'])
  expect(queue[3].question).toContain('tarea')
  project.detail = 'Coordiné la feria.'
  expect(questions(person).at(-1)?.question).toContain('herramienta')
  project.tools = 'Planilla'
  expect(questions(person).at(-1)?.question).toContain('resultado')
  expect(questions(emptyProfile)).toEqual([])
})

it('rechaza respuestas vacías, duplicadas, sin práctica o para una ficha que cambió', () => {
  const profile = sampleProfile()
  const [q] = questions(profile)
  for (const text of [
    '  ',
    '...',
    'x'.repeat(601),
    '  aumente el TRAFICO organico en un 18 % ',
    'GA4',
    'Automaticé 4 informes mensuales. Usé una plantilla.',
    'Usé una plantilla. Usé una plantilla.',
    'Coordiné campañas digitales y contenidos para el sitio web.',
  ])
    expect(preview(profile, q, text, 'Profesional').error).toBeTruthy()
  const text = 'Revisé segmentos de clientes.'
  expect(preview(profile, q, text, '').error).toBeTruthy()
  const { answer } = preview(profile, q, text, 'Profesional')
  expect(confirmAnswer(profileSchema.parse(profile), q, answer!)).toBeUndefined()
  const next = confirmAnswer(profile, q, answer!)!
  expect(confirmAnswer(next, q, answer!)).toBeUndefined()
  expect(preview(next, questions(next)[0], text, 'Profesional').error).toBeTruthy()
  expect(questions(next)).toHaveLength(2)
  expect(profile.items[0].interview).toBeUndefined()
})

it.each(['Durante estudios', 'Solo teoría'])(
  'conserva el alcance %s en el CV y la matriz',
  (practice) => {
    const profile = sampleProfile()
    const q = questions(profile)[2]
    const text = 'Estudié Salesforce.'
    expect(preview(profile, q, text, 'Profesional').error).toBeTruthy()
    const { answer } = preview(profile, q, text, practice)
    const next = profileSchema.parse(confirmAnswer(profile, q, answer!))
    const body = compose(next, examples[0]).find((s) => s.source === q.item.id)!.body
    expect(body).toContain(practice + ' · ' + text)
    expect(body).not.toContain(q.question)
    const row = buildMatrix(next, examples[0].text).rows.find((r) => r.name === 'Salesforce')
    expect(row).toMatchObject({ state: 'Cumple parcialmente', source: q.item.id, excerpt: text })
    expect(row?.reason).toContain(practice)
    next.items[2].confirmed = false
    expect(compose(next, examples[0]).some((s) => s.body.includes(text))).toBe(false)
    expect(buildMatrix(next, examples[0].text).rows.find((r) => r.name === 'Salesforce')?.source).toBe(
      '',
    )
  },
)

it('reutiliza la respuesta sin incluirla en los datos para redacción o auditoría con Groq', () => {
  const profile = sampleProfile()
  const [q] = questions(profile)
  const text = 'Segmenté clientes en Salesforce.'
  const { answer } = preview(profile, q, text, 'Profesional')
  const next = confirmAnswer(profile, q, answer!)!
  const base = compose(next, examples[0])
  const entries = candidates(next, base)
  const entry = entries.find((e) => e.source === q.item.id)!
  expect(entry.job.detail).toBe(q.item.detail)
  expect(entry.job.tools).toBe(q.item.tools)
  expect(JSON.stringify(entries)).not.toContain(text)
  const proposal = { ref: entry.job.ref, text: 'Coordiné campañas.' }
  const changes = changesFor(next, base, entries, { summary: proposal, experiences: [proposal] })
  expect(changes[1].section.body).toContain(text)
  expect(JSON.stringify(auditBlocks(changes.map((c) => c.section)))).not.toContain(text)
  expect(buildMatrix(next, examples[0].text).rows.find((r) => r.name === 'Salesforce')).toMatchObject({
    state: 'Cumple',
    source: q.item.id,
    excerpt: text,
  })
})
