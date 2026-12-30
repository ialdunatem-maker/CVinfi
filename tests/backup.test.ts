import { describe, expect, it } from 'vitest'
import { readBackup } from '../src/domain/backup'
import { initial, type Application } from '../src/domain/model'
import { examples, sampleProfile } from '../src/domain/examples'

const saved: Application = {
  id: 'e84be33f-aa19-419f-b916-864a61c005b4',
  offer: examples[0],
  date: '2026-12-15T12:00:00.000Z',
  status: 'Guardada',
  result: '',
  applied: false,
  interviewed: false,
  responded: false,
  document: [],
  original: [],
  demo: true,
}

describe('respaldos de CVinfi', () => {
  it('lee el formato exportado y conserva los registros anteriores sin campos opcionales', () => {
    const data = { ...initial, draft: examples[0], profile: sampleProfile(), records: [saved] }
    expect(readBackup(JSON.stringify(data, null, 2))).toEqual(data)
  })

  it('distingue un JSON dañado de un archivo que no es un respaldo', () => {
    expect(() => readBackup('{')).toThrow('JSON válido')
    expect(() => readBackup('{"version":1,"antecedentes":[]}')).toThrow('respaldo completo')
  })

  it('rechaza fichas y registros con identificadores repetidos', () => {
    const profile = sampleProfile()
    profile.items.push({ ...profile.items[0], id: profile.items[0].id.toUpperCase() })
    expect(() => readBackup(JSON.stringify({ ...initial, profile }))).toThrow(
      'identificadores repetidos',
    )
    expect(() => readBackup(JSON.stringify({ ...initial, records: [saved, saved] }))).toThrow(
      'identificadores repetidos',
    )
  })

  it('rechaza un CV sin el bloque original correspondiente', () => {
    const record = { ...saved, document: [{ heading: '', source: 'perfil', body: 'Perfil ficticio' }] }
    expect(() => readBackup(JSON.stringify({ ...initial, records: [record] }))).toThrow(
      'fuentes originales',
    )
  })
})
