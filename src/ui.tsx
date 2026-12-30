import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Modal({
  title,
  close,
  children,
  wide = false,
  visible = true,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
  visible?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    if (!visible) return
    const d = ref.current!
    const trigger = document.activeElement
    d.showModal()
    return () => {
      d.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [visible])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="modalHeader">
        <h2>{title}</h2>
        <button className="icon" type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      <div className="modalBody">{children}</div>
    </dialog>
  )
}
export function Field({
  label,
  value,
  set,
  multi = false,
  type = 'text',
  limit = 180,
  required = false,
  placeholder = '',
  full = false,
}: {
  label: string
  value: string
  set: (s: string) => void
  multi?: boolean
  type?: string
  limit?: number
  required?: boolean
  placeholder?: string
  full?: boolean
}) {
  const attrs = {
    value,
    maxLength: limit,
    placeholder,
    required,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(e.target.value),
  }
  return (
    <label className={multi || full ? 'col-span-full' : ''}>
      {label}
      {multi ? <textarea rows={4} {...attrs} /> : <input type={type} {...attrs} />}
    </label>
  )
}
export function Select({
  label,
  value,
  options,
  set,
}: {
  label: string
  value: string
  options: readonly string[]
  set: (v: string) => void
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  )
}
export function Hero({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="hero">
      <div className="relative">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </div>
  )
}
