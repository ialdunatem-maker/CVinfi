import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { z } from 'zod'
import { dataSchema, type Data } from './domain/model'

const reply = z.object({ revision: z.string(), data: dataSchema, astra: z.boolean() })
export type CloudWorkspace = z.infer<typeof reply>

export async function loadWorkspace(signal: AbortSignal) {
  const response = await fetch('/api/workspace', { cache: 'no-store', redirect: 'error', signal })
  if (!response.ok) throw Error('No se pudo abrir el espacio privado.')
  return reply.parse(await response.json())
}

const writeReply = z.object({ revision: z.uuid() })

export function useCloudSave(
  cloud: CloudWorkspace | undefined,
  value: Data | null,
  persisted: RefObject<Data | null>,
) {
  const revision = useRef(cloud?.revision)
  const active = useRef(false)
  const [status, setStatus] = useState<'saved' | 'saving' | 'failed' | 'conflict'>('saved')

  const save = useCallback(
    async (next: Data) => {
      if (revision.current === undefined) return 'El espacio privado no está conectado.'
      if (active.current) return 'Espera a que termine de guardar los cambios en curso.'
      active.current = true
      setStatus('saving')
      try {
        const response = await fetch('/api/workspace', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'If-Match': '"' + revision.current + '"' },
          body: JSON.stringify(next),
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(20_000),
        })
        if (response.status === 409) {
          setStatus('conflict')
          return 'Los datos cambiaron en otro dispositivo. Exporta los cambios pendientes antes de recargar.'
        }
        if (!response.ok) {
          const body = await response.json().catch(() => null)
          setStatus('failed')
          return typeof body?.error === 'string' ? body.error : 'No se pudieron guardar los cambios.'
        }
        revision.current = writeReply.parse(await response.json()).revision
        persisted.current = next
        setStatus('saved')
      } catch {
        setStatus('failed')
        return 'No se pudo confirmar el guardado. Revisa la conexión y vuelve a intentarlo.'
      } finally {
        active.current = false
      }
    },
    [persisted],
  )

  const pending = !!cloud && !!value && value !== persisted.current
  useEffect(() => {
    if (!value || !pending || status !== 'saved') return
    const timer = setTimeout(() => void save(value), 450)
    return () => clearTimeout(timer)
  }, [value, pending, status, save])

  useEffect(() => {
    if (!pending && status !== 'saving') return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [pending, status])

  return { status, pending, save }
}
