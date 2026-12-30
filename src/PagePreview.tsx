import { useState } from 'react'
import type { pageLayout } from './domain/page'
export type PreviewRows = Awaited<ReturnType<typeof pageLayout>>['rows']
export function PagePreview({ rows }: { rows: PreviewRows }) {
  const [zoom, setZoom] = useState(false)
  let y = 40
  return (
    <div className="min-w-0">
      <button type="button" className="btn" aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
        {zoom ? 'Ajustar al ancho' : 'Ampliar vista previa'}
      </button>
      <div
        tabIndex={0}
        role="region"
        aria-label="Vista previa de una página A4"
        style={{ overflow: 'auto', background: '#dce4e8', padding: 8, maxHeight: '75vh', marginTop: 8 }}
      >
        <svg
          viewBox="0 0 595 842"
          role="img"
          aria-label="Currículum en una página"
          style={{
            background: 'white',
            width: zoom ? 900 : '100%',
            maxWidth: zoom ? 'none' : 720,
            display: 'block',
            margin: 'auto',
          }}
        >
          {rows.map((row, i) => {
            y += row.gap
            return (
              <g key={i}>
                {row.lines.map((line, j) => {
                  const top = y
                  y += row.height
                  return (
                    <g key={j}>
                      {row.band && (
                        <rect x={40} y={top} width={515} height={row.height} fill="#1B2E48" />
                      )}
                      {row.line && <path d={'M40 ' + y + 'h515'} stroke="#191919" strokeWidth={0.55} />}
                      <text
                        x={row.center ? 297.5 : row.band ? 45 : 40}
                        textAnchor={row.center ? 'middle' : 'start'}
                        y={top + row.size + (row.band ? 1 : 0)}
                        style={{
                          fill: '#' + row.color,
                          fontFamily: row.font,
                          fontSize: row.size,
                          fontWeight: row.bold ? 700 : 400,
                          letterSpacing: 'normal',
                        }}
                      >
                        {line}
                      </text>
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
