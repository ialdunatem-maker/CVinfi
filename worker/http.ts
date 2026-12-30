export const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })

export const error = (message: string, status: number) => json({ error: message }, status)

export function sameOriginJson(req: Request) {
  return (
    req.headers.get('origin') === new URL(req.url).origin &&
    req.headers.get('content-type')?.split(';')[0] === 'application/json'
  )
}

export class BodyTooLarge extends Error {}

export async function readBody(req: Request, limit: number) {
  if (Number(req.headers.get('content-length')) > limit) throw new BodyTooLarge()
  const reader = req.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  const parts: string[] = []
  let length = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > limit) {
        await reader.cancel().catch(() => {})
        throw new BodyTooLarge()
      }
      parts.push(decoder.decode(value, { stream: true }))
    }
    return parts.join('') + decoder.decode()
  } finally {
    reader.releaseLock()
  }
}
