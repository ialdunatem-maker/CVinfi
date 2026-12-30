import { openAI } from '../scripts/openai.ts'
import { accessOwner, type AccessSettings } from './access.ts'
import { BodyTooLarge, error, readBody, sameOriginJson } from './http.ts'
import { workspace, type WorkspaceDB } from './workspace.ts'

export type CloudSettings = AccessSettings & {
  CVINFI_CLOUD?: string
  CVINFI_ASTRA_ENABLED?: string
  OPENAI_API_KEY?: string
  CV_DB?: WorkspaceDB
  ASSETS?: { fetch(request: Request): Promise<Response> }
  AI_LIMIT: { limit(args: { key: string }): Promise<{ success: boolean }> }
}

export async function cloudRequest(req: Request, env: CloudSettings) {
  const owner = await accessOwner(req, env)
  if (!owner) return error('Inicia sesión con el correo autorizado para CVinfi.', 403)
  const { pathname } = new URL(req.url)
  const astra = env.CVINFI_ASTRA_ENABLED === '1' && !!env.OPENAI_API_KEY

  if (pathname === '/api/workspace') {
    if (!env.CV_DB) return error('La base de CVinfi está pendiente de conexión.', 503)
    try {
      return await workspace(req, env.CV_DB, owner, astra)
    } catch {
      return error('La base de CVinfi no pudo completar la operación. Vuelve a intentarlo.', 503)
    }
  }

  if (['/api/astra/write', '/api/astra/review', '/api/astra/profile'].includes(pathname)) {
    if (req.method !== 'POST') return error('Método inválido.', 405)
    if (!sameOriginJson(req)) return error('Origen o formato inválido.', 403)
    if (!astra || !env.OPENAI_API_KEY)
      return error(
        'Astra y Sol están desactivados. Su habilitación requiere autorización de consumo.',
        503,
      )
    if (!(await env.AI_LIMIT.limit({ key: owner })).success)
      return error('Espera un minuto antes de volver a intentar.', 429)
    try {
      const body = await readBody(req, 60_000)
      const response = await openAI(
        new Request(req.url, { method: 'POST', body }),
        env.OPENAI_API_KEY,
        true,
      )
      const headers = new Headers(response.headers)
      headers.set('Cache-Control', 'no-store')
      return new Response(response.body, { status: response.status, headers })
    } catch (e) {
      if (e instanceof BodyTooLarge) return error('Acorta el aviso o selecciona menos fichas.', 413)
      return error('No se pudo procesar la solicitud.', 400)
    }
  }

  if (pathname.startsWith('/api/')) return error('Ruta desconocida.', 404)
  if (req.method !== 'GET' && req.method !== 'HEAD') return error('Método inválido.', 405)
  if (!env.ASSETS) return error('La aplicación está pendiente de publicación.', 503)
  const response = await env.ASSETS.fetch(req)
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Content-Type-Options', 'nosniff')
  return new Response(response.body, { status: response.status, headers })
}
