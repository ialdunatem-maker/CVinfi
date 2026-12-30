import { openAI } from './openai.ts'
import { randomBytes } from 'node:crypto'
import { statSync } from 'node:fs'
import type { Plugin } from 'vite'
import worker from '../worker/index.ts'
import { consumePin, files, unlock } from './windows.ts'

const origin = 'http://127.0.0.1:5173'
const maxAge = 8 * 60 * 60 * 1000
const version = () => statSync(files().key).mtimeMs
const denied = (error: string, status: number) => Response.json({ error }, { status })

export function localConnection(security = { consumePin, unlock, version }, astra = false) {
  let session: { token: string; expiry: number; version: number } | undefined
  let attempts: number[] = []
  let calls: number[] = []
  const AI_LIMIT = {
    limit: async () => {
      calls = calls.filter((time) => Date.now() - time < 60000)
      if (calls.length >= 4) return { success: false }
      calls.push(Date.now())
      return { success: true }
    },
  }
  return async (req: Request) => {
    const url = new URL(req.url)
    if (
      url.origin !== origin ||
      req.headers.get('origin') !== origin ||
      req.method !== 'POST' ||
      req.headers.get('content-type') !== 'application/json'
    )
      return denied('Solicitud no permitida.', 403)
    const check = url.pathname === (astra ? '/api/astra/check' : '/api/groq/check')
    const auth = req.headers.get('authorization')
    const expired = () =>
      denied(
        'La sesión terminó. Obtén un nuevo código con Configurar ' +
          (astra ? 'Astra' : 'Groq') +
          '.cmd.',
        401,
      )
    if (check) {
      attempts = attempts.filter((time) => Date.now() - time < 60000)
      if (attempts.length >= 5) return denied('Espera un minuto antes de volver a intentar.', 429)
      attempts.push(Date.now())
      if (!auth?.startsWith('Bearer ') || !security.consumePin(auth.slice(7)))
        return denied(
          'Código incorrecto, ya usado o vencido. Abre Configurar ' +
            (astra ? 'Astra' : 'Groq') +
            '.cmd para obtener uno nuevo.',
          401,
        )
    } else if (!session || Date.now() >= session.expiry || auth !== 'Bearer ' + session.token)
      return expired()
    try {
      const stamp = security.version()
      if (!check && stamp !== session?.version) return expired()
      const token = check
        ? (astra ? 'astra_' : 'win_') + randomBytes(32).toString('hex')
        : session!.token
      const key = await security.unlock()
      if (stamp !== security.version()) return expired()
      if (astra) {
        if (check) {
          session = { token, expiry: Date.now() + maxAge, version: stamp }
          return Response.json({ session: token })
        }
        if (!(await AI_LIMIT.limit()).success) return denied('Espera un minuto antes de continuar.', 429)
        return openAI(req, key)
      }
      const headers = new Headers(req.headers)
      headers.set('authorization', 'Bearer ' + token)
      const response = await worker.fetch(new Request(req, { headers }), {
        GROQ_API_KEY: key,
        CVINFI_TOKEN: token,
        AI_LIMIT,
      })
      if (!check || !response.ok) return response
      session = { token, expiry: Date.now() + maxAge, version: stamp }
      return Response.json({ ...((await response.json()) as object), session: token })
    } catch {
      return denied(
        'No se pudo abrir la clave. Revisa Configurar ' +
          (astra ? 'Astra' : 'Groq') +
          '.cmd con tu usuario de Windows.',
        503,
      )
    }
  }
}

// Local bridge only for the Windows wizard. The production Worker still requires server secrets.
export function windowsGroq(): Plugin {
  return {
    name: 'cvinfi-windows',
    apply: 'serve',
    enforce: 'pre',
    configureServer(server) {
      if (process.platform !== 'win32') return
      const connect = localConnection()
      const astraConnect = localConnection(
        {
          consumePin: (code) => consumePin(code, true),
          unlock: () => unlock(true),
          version: () => statSync(files(true).key).mtimeMs,
        },
        true,
      )
      server.middlewares.use(async (req, res, next) => {
        const auth = req.headers.authorization ?? ''
        const pairing = req.url === '/api/groq/check' && /^Bearer [0-9]{8}$/.test(auth)
        const analyze =
          (req.url === '/api/analyze' || req.url === '/api/write' || req.url === '/api/audit') &&
          auth.startsWith('Bearer win_')
        const astra = [
          '/api/astra/check',
          '/api/astra/write',
          '/api/astra/review',
          '/api/astra/profile',
        ].includes(req.url ?? '')
        if (!astra && !pairing && !analyze) return next()
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', 'application/json')
        const fail = (status: number) => {
          res.statusCode = status
          res.end(JSON.stringify({ error: 'Solicitud local inválida.' }))
        }
        if (
          req.socket.remoteAddress !== '127.0.0.1' ||
          req.headers.host !== '127.0.0.1:5173' ||
          req.headers.origin !== origin ||
          req.method !== 'POST' ||
          req.headers['content-type'] !== 'application/json'
        )
          return fail(403)
        const size = Number(req.headers['content-length'])
        if (!size || size > 60000) return fail(413)
        try {
          const chunks: Buffer[] = []
          for await (const chunk of req) chunks.push(chunk)
          const response = await (astra ? astraConnect : connect)(
            new Request(origin + req.url, {
              method: 'POST',
              headers: {
                'content-type': 'application/json',
                'content-length': String(size),
                origin,
                authorization: auth,
              },
              body: Buffer.concat(chunks).toString('utf8'),
            }),
          )
          res.statusCode = response.status
          res.end(await response.text())
        } catch {
          fail(500)
        }
      })
    },
  }
}
