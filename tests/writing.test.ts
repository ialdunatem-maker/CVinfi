import { it, expect, vi, afterEach } from 'vitest'
import { verifyAnalysis } from '../src/domain/ai'
import { examples, sampleProfile } from '../src/domain/examples'
import { compose } from '../src/domain/resume'
import { candidates, verifyWriting, writingInput } from '../src/domain/writing'
import { applyChanges, changesFor } from '../src/domain/adapt'
import worker from '../worker'

const empty = {
  company: '',
  role: '',
  industry: '',
  objective: '',
  responsibilities: [],
  requirements: [],
  tools: [],
  experience: '',
  technical: [],
  behavioral: [],
  keywords: [],
}
const stg = examples[0]
it('recupera requisitos omitidos de STG y corrige la prioridad con citas literales', () => {
  const rows = verifyAnalysis(empty, stg.text).requirements
  expect(rows.map((r) => r.name)).toEqual(['SEO', 'GA4', 'gestión web', 'Salesforce'])
  expect(rows.map((r) => r.priority)).toEqual(['obligatorio', 'obligatorio', 'obligatorio', 'deseable'])
  expect(rows.every((r) => stg.text.includes(r.evidence))).toBe(true)
  expect(
    verifyAnalysis(
      {
        ...empty,
        requirements: [
          { name: 'GA4', priority: 'deseable', evidence: 'se requiere experiencia en GA4' },
          { name: 'Salesforce', priority: 'obligatorio', evidence: 'Salesforce' },
          { name: 'publicidad', priority: 'obligatorio', evidence: 'SEO' },
        ],
      },
      stg.text,
    ).requirements,
  ).toEqual(rows)
  expect(() =>
    verifyAnalysis(
      { ...empty, requirements: [{ name: 'SQL', priority: 'deseable', evidence: 'Manejo de SQL' }] },
      stg.text,
    ),
  ).toThrow()
  expect(
    verifyAnalysis(empty, 'Se requiere manejo de Excel o Sheets.').requirements.map((r) => r.name),
  ).toEqual(['Excel o Sheets'])
})
it('recupera el marcador deseable de Kibernum para las dos herramientas', () => {
  const requirements = ['Google Tag Manager', 'pruebas A/B'].map((name) => ({
    name,
    priority: 'obligatorio',
    evidence: name,
  }))
  const rows = verifyAnalysis({ ...empty, requirements }, examples[1].text).requirements
  expect(rows.map((r) => r.priority)).toEqual(['deseable', 'deseable'])
  expect(rows.every((r) => r.evidence.startsWith('Deseable manejo'))).toBe(true)
})
const person = sampleProfile()
const base = compose(person, stg)
const entries = candidates(person, base)
const payload = { text: stg.text, jobs: [entries[0].job] }
const draft = {
  summary: {
    ref: 'E1',
    text: 'Mi experiencia combina SEO y gestión web con coordinación de campañas digitales y contenidos para el sitio web.',
  },
  experiences: [
    {
      ref: 'E1',
      text: 'Realicé tareas de SEO y gestión web. También coordiné campañas digitales y contenidos para el sitio web.',
    },
  ],
}
it('la solicitud solo admite funciones y herramientas confirmadas sin datos de contacto ni evidencias', () => {
  const p = sampleProfile()
  p.items[0].evidence = 'Privado'
  p.items[1].confirmed = false
  const jobs = candidates(p, compose(p, stg)).map((e) => e.job)
  expect(jobs).toEqual(payload.jobs)
  expect(writingInput.safeParse({ ...payload, profile: p }).success).toBe(false)
  for (const detail of [
    'Solo teoría sobre campañas',
    'Sin experiencia en SEO',
    'Ventas de 500 unidades',
    'Contactar a demo@example.org',
  ]) {
    expect(writingInput.safeParse({ ...payload, jobs: [{ ...jobs[0], detail }] }).success).toBe(false)
  }
})
it('rechaza herramientas ajenas, niveles, cifras, verbos inventados, omisiones y cambios de fuente', () => {
  for (const text of [
    'Experiencia en Salesforce.',
    'Experiencia avanzada en SEO.',
    'Aumenté SEO en 15 %.',
    'Identifiqué patrones de SEO.',
    'Experiencia en Looker Studio.',
  ]) {
    expect(() => verifyWriting({ ...draft, summary: { ref: 'E1', text } }, payload)).toThrow()
  }
  expect(() => verifyWriting({ ...draft, summary: { ...draft.summary, ref: 'E2' } }, payload)).toThrow()
  expect(() => verifyWriting({ ...draft, experiences: [] }, payload)).toThrow()
  expect(() =>
    verifyWriting({ ...draft, experiences: [{ ref: 'E1', text: 'Realicé tareas de SEO.' }] }, payload),
  ).toThrow()
})
it('aplica solo propuestas confirmadas y conserva originales, cifras, herramientas, fechas y fuentes', () => {
  const changes = changesFor(person, base, entries, verifyWriting(draft, payload))
  const doc = applyChanges(base, changes)
  expect(doc[1].source).toBe(person.items[0].id)
  expect(doc[1].basis?.detail).toBe(person.items[0].detail)
  expect(doc[2].body).toBe(base[1].body.replace(person.items[0].detail, draft.experiences[0].text))
  expect(doc.slice(3)).toEqual(base.slice(2))
  expect(applyChanges(base, [changes[0]])[2]).toBe(base[1])
  expect(applyChanges(base, [changes[1]])[1].body).toContain('18 %')
  expect(person.summary).toBe('')
  const p = { ...person, summary: 'Resumen anterior' }
  const original = compose(p, stg)
  const edits = changesFor(p, original, entries, draft)
  expect(applyChanges(original, edits)).toHaveLength(original.length)
  expect(applyChanges(original, [edits[1]])[1].body).toBe('Resumen anterior')
})
afterEach(() => vi.unstubAllGlobals())
it('protege la ruta de redacción y filtra respuestas de Groq simulado antes de devolverlas', async () => {
  const token = 'x'.repeat(48)
  const env = {
    GROQ_API_KEY: 'prueba',
    CVINFI_TOKEN: token,
    AI_LIMIT: { limit: async () => ({ success: true }) },
  }
  const send = (data: object, auth = token) => {
    const body = JSON.stringify(data)
    return worker.fetch(
      new Request('http://localhost/api/write', {
        method: 'POST',
        body,
        headers: {
          origin: 'http://localhost',
          authorization: 'Bearer ' + auth,
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(body)),
        },
      }),
      env,
    )
  }
  const reply = (v: unknown) =>
    Response.json({
      model: 'openai/gpt-oss-120b',
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(v) } }],
    })
  const fake = vi.fn(async (_url: string, _init: RequestInit) =>
    reply({ summary: draft.summary.text, details: { E1: draft.experiences[0].text } }),
  )
  vi.stubGlobal('fetch', fake)
  expect((await send(payload, 'otro')).status).toBe(401)
  expect((await send({ ...payload, name: 'Persona' })).status).toBe(400)
  expect(fake).not.toHaveBeenCalled()
  expect(await (await send(payload)).json()).toEqual(draft)
  const body = JSON.parse(String(fake.mock.calls[0][1].body))
  const sent = JSON.parse(body.messages[1].content)
  expect(sent.jobs).toEqual(payload.jobs)
  expect(sent.focus).toContain('seo')
  expect(JSON.stringify(sent)).not.toMatch(/Salesforce|Alex Demo|Estudio Ejemplo|18 %|2022/i)
  expect(body.response_format.json_schema.strict).toBe(true)
  fake.mockResolvedValueOnce(
    reply({ summary: 'Experiencia en Salesforce.', details: { E1: draft.experiences[0].text } }),
  )
  const r = await send(payload)
  expect(r.status).toBe(422)
  expect(await r.text()).not.toContain('Salesforce')
})
