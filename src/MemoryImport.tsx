import { useRef, useState } from 'react'
import { Copy, Download, FileJson } from 'lucide-react'
import { download } from './domain/download'
import { memoryLimit, parseMemory } from './domain/memory'
import type { Profile } from './domain/model'
import { MemoryReview } from './MemoryReview'
import { Modal } from './ui'
import requestText from './memory/solicitud-cvinfi.txt?raw'
import example from './memory/memoria-ejemplo.json?raw'

export type MemoryProps = { profile: Profile; save: (profile: Profile) => void; close: () => void }

export function MemoryImport(props: MemoryProps) {
  const [text, setText] = useState('')
  const [items, setItems] = useState<ReturnType<typeof parseMemory> | null>(null)
  const [error, fail] = useState('')
  const [busy, loading] = useState(false)
  const [notice, notify] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const instructions = useRef<HTMLDetailsElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(requestText)
      notify('Instrucciones copiadas. Pégalas en tu chat.')
    } catch {
      if (instructions.current) instructions.current.open = true
      notify('Selecciona y copia las instrucciones de abajo.')
    }
  }
  function analyze(raw: string) {
    fail('')
    try {
      setItems(parseMemory(raw))
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Revisa el archivo y vuelve a intentarlo.')
    }
  }
  async function read(file?: File) {
    if (!file) return
    if (file.size > memoryLimit)
      return fail('El archivo supera 1 MB. Divide la memoria en archivos más pequeños.')
    loading(true)
    try {
      const raw = await file.text()
      setText(raw)
      analyze(raw)
    } catch {
      fail('No pudimos abrir el archivo. Pega el contenido para intentarlo de nuevo.')
    } finally {
      loading(false)
    }
  }
  if (items) return <MemoryReview {...props} items={items} back={() => setItems(null)} />
  return (
    <Modal title="Importar memoria" close={props.close} wide>
      <h3>1. Pídele el archivo a tu chat</h3>
      <p className="mt-2">
        Copia las instrucciones y pégalas en el chat donde trabajaste. Solo podrá reunir lo que tenga a
        la vista. Puedes repetir el proceso en otros chats.
      </p>
      <div className="flex gap-2 flex-wrap mt-4">
        <button className="btn" onClick={copy}>
          <Copy /> Copiar instrucciones
        </button>
        <button
          className="btn"
          onClick={() =>
            download(new Blob([example], { type: 'application/json' }), 'memoria-ejemplo.json')
          }
        >
          <Download /> Ejemplo ficticio
        </button>
      </div>
      <p role="status" className="accent mt-2">
        {notice}
      </p>
      <details ref={instructions}>
        <summary>Ver instrucciones para el chat</summary>
        <textarea
          className="w-full p-3"
          readOnly
          rows={7}
          aria-label="Instrucciones para el chat"
          value={requestText}
          onFocus={(e) => e.currentTarget.select()}
        />
      </details>
      <h3 className="mt-4">2. Carga tu memoria profesional</h3>
      <p className="mt-2">
        Revisa las fuentes antes de confirmar. CVinfi lee el archivo en este navegador, sin conectarse a
        tus chats ni enviar datos a Groq.
      </p>
      <input
        hidden
        ref={fileInput}
        type="file"
        aria-label="Archivo de memoria"
        accept=".json,application/json"
        onChange={(e) => {
          void read(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <button
        className="drop w-full my-4 !min-h-32"
        disabled={busy}
        onClick={() => fileInput.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (!busy) void read(e.dataTransfer.files[0])
        }}
      >
        <FileJson />
        <b>{busy ? 'Leyendo memoria…' : 'Seleccionar archivo de memoria'}</b>
        <span>JSON de CVinfi · Hasta 1 MB y 120 fichas</span>
      </button>
      <label>
        O pega el JSON del chat
        <textarea
          rows={4}
          disabled={busy}
          spellCheck={false}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            fail('')
          }}
        />
      </label>
      {error && (
        <p className="mt-3" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="btn" onClick={props.close}>
          Cancelar
        </button>
        <button className="btn primary" disabled={busy || !text.trim()} onClick={() => analyze(text)}>
          Analizar memoria
        </button>
      </div>
    </Modal>
  )
}
