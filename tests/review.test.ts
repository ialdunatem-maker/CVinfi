import { describe, it, expect, vi, afterEach } from 'vitest'
import { examples, sampleProfile } from '../src/domain/examples'
import { compose } from '../src/domain/resume'
import { groups, newItem, recordSchema, type Application } from '../src/domain/model'
import { buildMatrix, score } from '../src/domain/matrix'
import { audit } from '../src/domain/audit'
import { auditInput, verifySemantic } from '../src/domain/semantic'
import worker from '../worker'

describe('Matriz local reproducible', () => {
  it('puntúa las dos ofertas con fuentes, estados y pesos configurables', () => {
    const person = sampleProfile()
    const [a, b] = examples.map((o) => buildMatrix(person, o.text))
    expect(score(a)).toEqual({ value: 83, earned: 10, possible: 12 })
    expect(score(b)).toEqual({ value: 50, earned: 3, possible: 6 })
    expect(a.rows.filter((r) => r.state === 'Cumple').map((r) => r.name)).toEqual([
      'SEO',
      'GA4',
      'gestión web',
    ])
    expect(b.rows.filter((r) => r.state === 'Pendiente de confirmar').map((r) => r.name)).toEqual([
      'Google Tag Manager',
      'pruebas A/B',
    ])
    for (const r of [...a.rows, ...b.rows].filter((r) => r.source))
      expect(JSON.stringify(person.items.find((i) => i.id === r.source))).toContain(r.excerpt)
    a.weights.deseable = 3
    expect(score(a).value).toBe(71)
    expect(score(buildMatrix(person, 'Oferta sin criterios explícitos')).value).toBeNull()
  })
  it('separa una falta de información de una brecha confirmada y respeta el alcance de las competencias', () => {
    const profile = sampleProfile()
    const job = profile.items[0]
    job.evidence = 'Salesforce'
    job.tools = 'GA40'
    profile.items.push({ ...newItem(groups[9]), title: 'Salesforce', confirmed: true })
    const match = (tool: string) =>
      buildMatrix(profile, 'Se requiere experiencia en ' + tool + '.').rows[0]
    expect(match('GA4').state).toBe('Pendiente de confirmar')
    expect(match('Salesforce').source).toBe('')
    const skill = { ...newItem(groups[2]), title: 'Salesforce' }
    profile.items.push(skill)
    expect(match('Salesforce').state).toBe('Pendiente de confirmar')
    skill.confirmed = true
    expect(match('Salesforce').state).toBe('No cumple')
    skill.practice = 'Solo teoría'
    expect(match('Salesforce').state).toBe('Cumple parcialmente')
    skill.practice = 'Profesional'
    expect(match('Salesforce').state).toBe('Cumple')
    job.detail = 'No he trabajado con Excel.'
    expect(match('Excel').state).toBe('Pendiente de confirmar')
  })
})
it('detecta cambios y omisiones sin invalidar registros antiguos', () => {
  const person = sampleProfile()
  const offer = examples[0]
  const original = compose(person, offer)
  const a: Application = {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    offer,
    original,
    document: original,
    status: 'CV generado',
    result: '',
    applied: false,
    responded: false,
    interviewed: false,
    demo: true,
  }
  expect(recordSchema.safeParse(a).success).toBe(true)
  expect(audit(a)).toHaveLength(0)
  const document = original.map((s, i) =>
    i !== 1
      ? s
      : {
          ...s,
          body: s.body
            .replace('18 %', '81 %')
            .replace('GA4', 'Salesforce')
            .replace('ene. 2022', 'feb. 2022'),
        },
  )
  const issues = audit({ ...a, document, matrix: buildMatrix(person, offer.text) })
  expect(issues.some((i) => i.message.includes('fechas') && i.confirm)).toBe(true)
  expect(issues.some((i) => i.message.includes('herramientas'))).toBe(true)
  expect(issues.some((i) => i.message.includes('salesforce'))).toBe(true)
  expect(issues.some((i) => i.message.includes('GA4'))).toBe(true)
  expect(original[1].body).toContain('18 %')
})
const payload = {
  blocks: [
    {
      ref: 'B1',
      source: 'Coordiné campañas digitales.',
      tools: 'GA4',
      claim: 'Experiencia en campañas digitales.',
    },
  ],
}
const answer = {
  checks: [
    {
      ref: 'B1',
      quote: 'campañas digitales',
      verdict: 'respaldado',
      comment: 'El resumen conserva el alcance.',
    },
  ],
}
it('exige una cita literal por fuente, sin datos adicionales', () => {
  expect(verifySemantic(answer, payload)).toEqual(answer)
  expect(() => verifySemantic({ checks: [] }, payload)).toThrow()
  expect(() => verifySemantic({ checks: [{ ...answer.checks[0], quote: 'Ventas' }] }, payload)).toThrow()
  expect(() => verifySemantic({ checks: [{ ...answer.checks[0], ref: 'B2' }] }, payload)).toThrow()
  expect(auditInput.safeParse({ ...payload, profile: sampleProfile() }).success).toBe(false)
  expect(
    auditInput.safeParse({ blocks: [{ ...payload.blocks[0], source: 'privado@example.org' }] }).success,
  ).toBe(false)
})
afterEach(() => vi.unstubAllGlobals())
it('la revisión semántica simulada protege sesión, cuota y esquema', async () => {
  const token = 's'.repeat(40)
  const send = (auth: string, limit: boolean) => {
    const body = JSON.stringify(payload)
    return worker.fetch(
      new Request('http://localhost/api/audit', {
        method: 'POST',
        body,
        headers: {
          origin: 'http://localhost',
          authorization: 'Bearer ' + auth,
          'content-type': 'application/json',
          'content-length': String(Buffer.byteLength(body)),
        },
      }),
      {
        GROQ_API_KEY: 'simulada',
        CVINFI_TOKEN: token,
        AI_LIMIT: { limit: async () => ({ success: limit }) },
      },
    )
  }
  const mock = vi.fn(async (_url: string, _init: RequestInit) =>
    Response.json({
      model: 'openai/gpt-oss-120b',
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }],
    }),
  )
  vi.stubGlobal('fetch', mock)
  expect((await send('otro', true)).status).toBe(401)
  expect((await send(token, false)).status).toBe(429)
  expect(mock).not.toHaveBeenCalled()
  expect(await (await send(token, true)).json()).toEqual(answer)
  const request = JSON.parse(String(mock.mock.calls[0][1].body))
  expect(JSON.parse(request.messages[1].content)).toEqual(payload)
  expect(request.response_format.json_schema.strict).toBe(true)
})
