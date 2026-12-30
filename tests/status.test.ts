import { it, expect } from 'vitest'
import { updateStatus, blankOffer, recordSchema } from '../src/domain/model'
it('mantiene la entrevista al avanzar sin contar descartes previos al envío', () => {
  const draft = recordSchema.parse({
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    status: 'Guardada',
    result: '',
    applied: false,
    interviewed: false,
    responded: false,
    offer: blankOffer,
    document: [],
    original: [],
    demo: false,
  })
  expect(updateStatus(draft, 'Descartado').applied).toBe(false)
  expect(updateStatus(draft, 'CV generado').applied).toBe(false)
  const meeting = updateStatus(draft, 'Entrevista')
  const result = updateStatus(meeting, 'Contratado')
  expect([result.interviewed, result.applied, result.responded]).toEqual([true, true, true])
})
