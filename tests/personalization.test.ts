import { expect, it, vi, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseMemory } from '../src/domain/memory'
import { blankOffer, groups, newItem, sectionSchema, type Profile } from '../src/domain/model'
import { sampleProfile } from '../src/domain/examples'
import { compose } from '../src/domain/resume'
import { candidates, verifyWriting, writingInput } from '../src/domain/writing'
import { applyChanges, changesFor } from '../src/domain/adapt'
import { auditBlocks, auditInput } from '../src/domain/semantic'
import worker from '../worker'

const demo = readFileSync('src/memory/memoria-ejemplo.json', 'utf8')
const offer = {
  ...blankOffer,
  text: 'Se requiere Excel. Deseable manejo de etiquetas y medición de campañas.',
}
function setup() {
  const [project, , study, theory] = parseMemory(demo).map((i) => ({ ...i, confirmed: true }))
  project.detail = 'Preparé el panel. Revisé las ventas.'
  project.achievements = 'Reduje los errores en un 15 %.'
  project.interview = {
    source: 'Entrevista guiada',
    confirmed: true,
    reference: 'Referencia reservada',
    question: 'Pregunta privada',
    text: 'Respuesta reservada.',
    practice: 'Durante estudios',
  }
  study.detail += ' Revisé los apuntes.'
  theory.detail += ' Estudié los conceptos.'
  const person: Profile = {
    ...sampleProfile(),
    summary: 'Mejoré el proceso en un 20 %.',
    items: [theory, study, project],
  }
  const base = compose(person, offer)
  const entries = candidates(person, base, offer.text)
  const request = writingInput.parse({ text: offer.text, jobs: entries.map((e) => e.job) })
  const summary = request.jobs.map(({ ref, detail }) => ({ ref, text: detail.split('. ')[0] + '.' }))
  const experiences = request.jobs.map(({ ref, detail }) => ({
    ref,
    text: detail.slice(0, -1).split('. ').reverse().join('. ') + '.',
  }))
  return { person, project, study, theory, base, entries, request, draft: { summary, experiences } }
}

it('prioriza categorías y fichas según los requisitos de cada oferta sin perder el resto del CV', () => {
  const { person, project, theory, base, entries } = setup()
  expect(base[2].source).toBe(project.id)
  expect(entries[0]).toMatchObject({ source: project.id, matches: ['excel'] })
  const next = { ...offer, text: 'Se requiere Google Tag Manager. Deseable Excel.' }
  const changed = compose(person, next)
  expect(changed[2].source).toBe(theory.id)
  expect(candidates(person, changed, next.text)[0].source).toBe(theory.id)
  expect(changed.slice(2)).toEqual(expect.arrayContaining(base.slice(2)))
})

it('excluye práctica incierta, conflictos, contactos, pendientes y campos privados', () => {
  const { person, project, theory, request } = setup()
  const excluded = [
    { ...project, practice: 'Sin experiencia' as const },
    { ...project, confirmed: false },
    { ...theory, practice: 'Profesional' as const, organization: project.title },
    { ...theory, title: 'correo@example.org' },
    { ...project, tools: 'www.ejemplo.cl' },
    { ...newItem(groups[9]), title: 'Nota', detail: 'Comentario reservado', confirmed: true },
  ]
  person.items.push(...excluded.map((i) => ({ ...i, id: crypto.randomUUID() })))
  expect(candidates(person, compose(person, offer))).toHaveLength(3)
  const first = request.jobs[0]
  for (const extra of [
    { evidence: 'a' },
    { interview: project.interview },
    { context: { kind: 'Proyecto', practice: 'Por confirmar' } },
    { context: { kind: 'Formación académica', organization: 'x' } },
    { detail: 'Escribe al +56 9 5555 5555' },
  ]) {
    expect(writingInput.safeParse({ ...request, jobs: [{ ...first, ...extra }] }).success).toBe(false)
  }
  expect(JSON.stringify(request)).not.toMatch(
    /privada|reservada|15 %|20 %|taller|panel de ventas|Alex Demo|Memoria CVinfi/i,
  )
})

it('rechaza cambios de alcance, mezcla de fuentes, logros inventados y omisiones', () => {
  const { draft, request } = setup()
  const [a, b] = draft.summary
  for (const summary of [
    [],
    [a, a],
    [{ ...a, ref: 'E8' }],
    [{ ...a, text: b.text }],
    [{ ...a, text: 'Experiencia profesional en Excel.' }],
    [{ ...a, text: 'Preparé el panel avanzado.' }],
    [{ ...a, text: 'Preparé el panel en 2026.' }],
  ]) {
    expect(() => verifyWriting({ ...draft, summary }, request)).toThrow()
  }
  for (const text of [
    'Revisé las ventas.',
    'Preparé el panel. Preparé el panel.',
    'Preparé las ventas. Revisé el panel.',
  ]) {
    expect(() =>
      verifyWriting({ ...draft, experiences: [{ ...a, text }, ...draft.experiences.slice(1)] }, request),
    ).toThrow()
  }
})

it('conserva una fuente por frase, las cifras y la entrevista local al aceptar todo o una parte', () => {
  const { person, project, theory, base, entries, request, draft } = setup()
  const changes = changesFor(person, base, entries, verifyWriting(draft, request))
  expect(changes).toHaveLength(6)
  const doc = sectionSchema.array().parse(applyChanges(base, changes))
  expect(doc.filter((s) => s.heading === 'Perfil profesional')).toHaveLength(1)
  expect(doc[1].body).toBe('Proyecto · Durante estudios · Preparé el panel.')
  expect(doc.find((s) => s.summaryPart && s.source === theory.id)?.body).toContain(
    'Google Tag Manager · Solo teoría',
  )
  expect(doc.find((s) => s.source === 'Resumen personal')?.body).toContain('20 %')
  const body = doc.find((s) => !s.summaryPart && s.source === project.id)!.body
  for (const kept of [
    'Revisé las ventas. Preparé el panel.',
    project.achievements,
    project.tools,
    project.interview!.text,
  ])
    expect(body).toContain(kept)
  const audit = auditInput.parse({ blocks: auditBlocks(doc) })
  expect(audit.blocks).toHaveLength(6)
  expect(JSON.stringify(audit)).not.toMatch(
    /privada|reservada|15 %|20 %|taller|panel de ventas|Alex Demo|Memoria CVinfi/i,
  )
  const partial = applyChanges(
    base,
    changes.filter((c) => c.summary && c.section.source === theory.id),
  )
  expect(partial[1]).toMatchObject({ heading: 'Perfil profesional', source: theory.id })
  expect(partial.slice(3)).toEqual(base.slice(2))
  expect(applyChanges(base, [])).toEqual(base)
  expect(project.detail).toBe('Preparé el panel. Revisé las ventas.')
})

afterEach(() => vi.unstubAllGlobals())
it('combina un empleo y un proyecto personal sin atribuir las herramientas del proyecto al empleo', () => {
  const { project } = setup()
  const profile = sampleProfile()
  const job = profile.items[0]
  profile.items = [job, { ...project, practice: 'Personal', interview: undefined }]
  const base = compose(profile, offer)
  const entries = candidates(profile, base, offer.text)
  const request = writingInput.parse({ text: offer.text, jobs: entries.map((e) => e.job) })
  const [personal, work] = request.jobs
  const draft = {
    summary: [
      { ref: work.ref, text: 'Experiencia en coordinación de campañas digitales.' },
      { ref: personal.ref, text: 'Preparé el panel.' },
    ],
    experiences: request.jobs.map((j) => ({ ref: j.ref, text: j.detail })),
  }
  const changes = changesFor(profile, base, entries, verifyWriting(draft, request))
  const doc = applyChanges(base, changes)
  expect(doc[1].source).toBe(job.id)
  expect(doc[2]).toMatchObject({ source: project.id, body: 'Proyecto · Personal · Preparé el panel.' })
  expect(doc.slice(3)).toEqual(base.slice(1))
  expect(doc.find((s) => s.source === job.id && !s.summaryPart)?.body).toContain('18 %')
  draft.summary[0].text = 'Experiencia en Excel.'
  expect(() => verifyWriting(draft, request)).toThrow()
})
it('el Worker solicita el esquema mixto en una sola llamada y rechaza una promoción de teoría a trabajo', async () => {
  const { request, draft } = setup()
  const reply = (value: unknown) =>
    Response.json({
      model: 'openai/gpt-oss-120b',
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(value) } }],
    })
  const mock = vi.fn(async (_url: string, _init: RequestInit) => reply(draft))
  vi.stubGlobal('fetch', mock)
  const token = 's'.repeat(48)
  const body = JSON.stringify(request)
  const send = () =>
    worker.fetch(
      new Request('http://localhost/api/write', {
        method: 'POST',
        body,
        headers: {
          origin: 'http://localhost',
          authorization: 'Bearer ' + token,
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(body)),
        },
      }),
      {
        GROQ_API_KEY: 'simulada',
        CVINFI_TOKEN: token,
        AI_LIMIT: { limit: async () => ({ success: true }) },
      },
    )
  expect(await (await send()).json()).toEqual(draft)
  expect(mock).toHaveBeenCalledTimes(1)
  const sent = JSON.parse(String(mock.mock.calls[0][1].body))
  expect(sent.response_format.json_schema.schema.properties.summary.type).toBe('array')
  const content = JSON.parse(sent.messages[1].content)
  expect(content).toEqual({ focus: expect.any(Array), jobs: request.jobs })
  expect(content.focus[0]).toBe('excel')
  const skill = request.jobs.find((j) => j.context?.kind === 'Competencia')!
  mock.mockResolvedValueOnce(
    reply({
      ...draft,
      summary: [{ ref: skill.ref, text: 'Experiencia laboral con Google Tag Manager.' }],
    }),
  )
  expect((await send()).status).toBe(422)
  expect(mock).toHaveBeenCalledTimes(2)
})
