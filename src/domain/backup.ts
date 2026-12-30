import { download } from './download.ts'
import { dataSchema, type Data } from './model.ts'

export function readBackup(text: string): Data {
  let value: unknown
  try {
    value = JSON.parse(text.trim())
  } catch {
    throw Error('El archivo no contiene un JSON válido. Prueba con un respaldo exportado desde CVinfi.')
  }
  const checked = dataSchema.safeParse(value)
  if (!checked.success)
    throw Error('El archivo no es un respaldo completo de CVinfi. Elige el archivo de Exportar datos.')

  const { profile, records } = checked.data
  if (
    new Set(profile.items.map((item) => item.id.toLowerCase())).size !== profile.items.length ||
    new Set(records.map((record) => record.id.toLowerCase())).size !== records.length
  )
    throw Error(
      'El respaldo tiene fichas o registros con identificadores repetidos. Prueba con otra copia.',
    )

  if (
    records.some(
      ({ document, original }) =>
        document.length !== original.length ||
        document.some((block, i) => block.source !== original[i].source),
    )
  )
    throw Error('Un CV del respaldo no coincide con sus fuentes originales. Prueba con otra copia.')

  return checked.data
}

export function exportBackup(data: Data | string, filename = 'cvinfi-datos.json') {
  const content = typeof data === 'string' ? data : JSON.stringify(data, null, 2)
  download(new Blob([content], { type: 'application/json' }), filename)
}
