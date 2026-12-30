import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { SignJWT, exportJWK, generateKeyPair } from 'jose'
import { afterEach, expect, it, vi } from 'vitest'
import { initial } from '../src/domain/model'
import { sampleProfile } from '../src/domain/examples'
import { cloudRequest, type CloudSettings } from '../worker/cloud'
import { workspace, type WorkspaceDB } from '../worker/workspace'

const origin = 'https://cvinfi.example.test'
const owner = 'propietaria@example.test'
const request = (path: string, init?: RequestInit) => new Request(origin + path, init)
const save = (revision: string, data = initial) =>
  request('/api/workspace', {
    method: 'PUT',
    body: JSON.stringify(data),
    headers: { Origin: origin, 'Content-Type': 'application/json', 'If-Match': '"' + revision + '"' },
  })

function sqlite() {
  const database = new DatabaseSync(':memory:')
  database.exec(readFileSync(new URL('../migrations/0001_workspace.sql', import.meta.url), 'utf8'))
  const adapter = {
    prepare(query: string) {
      const stmt = database.prepare(query)
      const bind = (...values: (string | number)[]) => ({
        bind,
        all: async <T>() => ({ results: stmt.all(...values) as T[] }),
        run: async () => ({ meta: { changes: Number(stmt.run(...values).changes) } }),
      })
      return bind()
    },
    async batch(statements: Parameters<WorkspaceDB['batch']>[0]) {
      database.exec('BEGIN')
      try {
        const results = []
        for (const stmt of statements) results.push(await stmt.run())
        database.exec('COMMIT')
        return results
      } catch (e) {
        database.exec('ROLLBACK')
        throw e
      }
    },
  } satisfies WorkspaceDB
  return { adapter, close: () => database.close() }
}

afterEach(() => vi.unstubAllGlobals())

it('recupera el mismo espacio, preserva Unicode, separa propietarios y rechaza versiones obsoletas', async () => {
  const db = sqlite()
  try {
    const read = (person = owner) => workspace(request('/api/workspace'), db.adapter, person, false)
    expect(await (await read()).json()).toEqual({ revision: '', data: initial, astra: false })
    const profile = sampleProfile()
    profile.items = Array.from({ length: 140 }, () => ({
      ...profile.items[0],
      id: crypto.randomUUID(),
      detail: 'Registro de práctica 🧪 '.repeat(100),
    }))
    const data = { ...initial, profile }
    const response = await workspace(save('', data), db.adapter, owner, false)
    expect(response.status).toBe(200)
    const { revision } = await response.json()
    expect(await (await read()).json()).toEqual({ revision, data, astra: false })
    expect(await (await read('otra@example.test')).json()).toEqual({
      revision: '',
      data: initial,
      astra: false,
    })
    expect((await workspace(save(''), db.adapter, owner, false)).status).toBe(409)
    expect(await (await read()).json()).toEqual({ revision, data, astra: false })
    const reset = await workspace(save(revision), db.adapter, owner, false)
    expect(reset.status).toBe(200)
    expect((await (await read()).json()).data).toEqual(initial)
  } finally {
    db.close()
  }
})

it('limita la app y la API al correo autorizado por Access y deja Astra y Sol sin consumo inicial', async () => {
  const team = 'cvinfi-test'
  const issuer = 'https://' + team + '.cloudflareaccess.com'
  const audience = 'cvinfi-private-test'
  const { publicKey, privateKey } = await generateKeyPair('RS256')
  const jwk = { ...(await exportJWK(publicKey)), kid: 'prueba', alg: 'RS256' }
  const outbound = vi.fn(async (_url: RequestInfo | URL) => Response.json({ keys: [jwk] }))
  vi.stubGlobal('fetch', outbound)
  const env: CloudSettings = {
    CVINFI_ACCESS_TEAM: team,
    CVINFI_ACCESS_AUD: audience,
    CVINFI_OWNER_EMAIL: owner,
    CVINFI_ASTRA_ENABLED: '0',
    OPENAI_API_KEY: 'clave-ficticia',
    AI_LIMIT: { limit: vi.fn(async () => ({ success: true })) },
    ASSETS: { fetch: async () => new Response('App privada') },
  }
  const token = (email: string, target = audience) =>
    new SignJWT({ email })
      .setProtectedHeader({ alg: 'RS256', kid: 'prueba' })
      .setIssuer(issuer)
      .setAudience(target)
      .setSubject('cuenta-prueba')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey)
  const auth = async (email = owner, target = audience) => ({
    'Cf-Access-Jwt-Assertion': await token(email, target),
  })

  expect((await cloudRequest(request('/'), env)).status).toBe(403)
  expect(
    (await cloudRequest(request('/', { headers: await auth('otra@example.test') }), env)).status,
  ).toBe(403)
  expect(
    (await cloudRequest(request('/', { headers: await auth(owner, 'otra-app') }), env)).status,
  ).toBe(403)
  expect(await (await cloudRequest(request('/', { headers: await auth() }), env)).text()).toBe(
    'App privada',
  )
  const headers = { ...(await auth()), Origin: origin, 'Content-Type': 'application/json' }
  expect(
    (await cloudRequest(request('/api/astra/write', { method: 'POST', headers, body: '{}' }), env))
      .status,
  ).toBe(503)
  expect(
    (await cloudRequest(request('/api/astra/review', { method: 'POST', headers, body: '{}' }), env))
      .status,
  ).toBe(503)
  expect(env.AI_LIMIT.limit).not.toHaveBeenCalled()
  expect(outbound).toHaveBeenCalledTimes(1)
  expect(String(outbound.mock.calls[0]?.[0])).toBe(issuer + '/cdn-cgi/access/certs')
})
