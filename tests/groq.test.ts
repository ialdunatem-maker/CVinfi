import { it, expect, afterEach, vi } from 'vitest'
import { localConnection } from '../scripts/local-groq'
import { MODEL } from '../src/domain/ai'
import worker from '../worker'

const origin = 'http://127.0.0.1:5173'
const testKey = 'gsk_' + 'a'.repeat(40)
const token = 'a'.repeat(64)
const env = {
  GROQ_API_KEY: testKey,
  CVINFI_TOKEN: token,
  AI_LIMIT: { limit: async () => ({ success: true }) },
}
const make = (auth: string, content: object = {}, url = '/api/groq/check') => {
  const body = JSON.stringify(content)
  return new Request(origin + url, {
    method: 'POST',
    headers: {
      origin,
      authorization: 'Bearer ' + auth,
      'content-type': 'application/json',
      'content-length': String(Buffer.byteLength(body)),
    },
    body,
  })
}
const simulated = (model = MODEL as string, cite = 'Excel') =>
  Response.json({
    model,
    choices: [
      {
        finish_reason: 'stop',
        message: {
          content: JSON.stringify({
            role: 'Analista',
            company: 'Ejemplo',
            industry: '',
            objective: '',
            responsibilities: [],
            requirements: [{ name: 'Excel', priority: 'obligatorio', evidence: cite }],
            tools: ['Excel'],
            experience: '',
            technical: [],
            behavioral: [],
            keywords: ['Excel'],
          }),
        },
      },
    ],
  })
afterEach(() => vi.unstubAllGlobals())
it('Prueba de 120B usa exclusivamente una oferta sintética y confirma modelo, respuesta y evidencia', async () => {
  const fake = vi.fn(async (_url: string, _init: RequestInit) => simulated())
  vi.stubGlobal('fetch', fake)
  expect(
    (await worker.fetch(make(token, { text: 'Oferta real que jamás debería salir' }), env)).status,
  ).toBe(400)
  expect(fake).not.toHaveBeenCalled()
  const response = await worker.fetch(make(token), env)
  expect(await response.json()).toEqual({ model: MODEL, verified: true })
  const [url, options] = fake.mock.calls[0]
  expect(url).toBe('https://api.groq.com/openai/v1/chat/completions')
  const request = JSON.parse(String(options.body))
  expect(request.model).toBe(MODEL)
  expect(request.messages[1].content).toContain('Empresa: Ejemplo')
  expect(options.body).not.toContain(testKey)
  fake.mockResolvedValueOnce(simulated('otro-modelo'))
  expect((await worker.fetch(make(token), env)).status).toBe(502)
  fake.mockResolvedValueOnce(simulated(MODEL, 'Power BI'))
  expect((await worker.fetch(make(token), env)).status).toBe(502)
})
it('No refleja respuestas del proveedor ni claves ante errores o cuotas', async () => {
  for (const status of [401, 403, 429, 500]) {
    vi.stubGlobal('fetch', async () => new Response(testKey, { status }))
    const r = await worker.fetch(make(token), env)
    expect(r.status).toBe(status === 429 ? 429 : 502)
    expect(await r.text()).not.toContain(testKey)
  }
})
it('Código temporal, sesión separada, acceso posterior y rotación de clave', async () => {
  let stamp = 1
  let used = false
  const unlock = vi.fn(async () => testKey)
  const connect = localConnection({
    consumePin: (code) => {
      if (used || code !== '12345678') return false
      used = true
      return true
    },
    unlock,
    version: () => stamp,
  })
  vi.stubGlobal('fetch', async () => simulated())
  const foreign = make('12345678')
  foreign.headers.set('origin', 'https://example.org')
  expect((await connect(foreign)).status).toBe(403)
  expect((await connect(make('11111111'))).status).toBe(401)
  expect(unlock).not.toHaveBeenCalled()
  const result = await (await connect(make('12345678'))).json()
  expect(result.session).toMatch(/^win_[0-9a-f]{64}$/)
  expect(JSON.stringify(result)).not.toContain(testKey)
  expect((await connect(make('12345678'))).status).toBe(401)
  const send = () =>
    connect(make(result.session, { text: 'Se busca analista con Excel' }, '/api/analyze'))
  expect((await send()).status).toBe(200)
  const write = () =>
    connect(
      make(
        result.session,
        {
          text: 'Se busca analista con Excel',
          jobs: [{ ref: 'E1', detail: 'Preparé informes con Excel.', tools: 'Excel' }],
        },
        '/api/write',
      ),
    )
  // El proveedor simulado devuelve un análisis, inválido para la ruta de redacción.
  expect((await write()).status).toBe(422)
  stamp++
  expect((await write()).status).toBe(401)
  expect((await send()).status).toBe(401)
})
it('Limita intentos y no descifra ante códigos incorrectos', async () => {
  const unlock = vi.fn(async () => testKey)
  const connect = localConnection({ consumePin: () => false, unlock, version: () => 1 })
  for (let i = 0; i < 5; i++) expect((await connect(make('99999999'))).status).toBe(401)
  expect((await connect(make('99999999'))).status).toBe(429)
  expect(unlock).not.toHaveBeenCalled()
})
