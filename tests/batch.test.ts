import { expect, it } from 'vitest'
import { emptyProfile, groups, newItem, blankOffer } from '../src/domain/model'
import { possibleDuplicate, confirmBatch, inspectBatch, importWarnings } from '../src/domain/batch'
import { shortlist } from '../src/domain/astra'
import { buildMatrix } from '../src/domain/matrix'
it('compara empresas invertidas y períodos compatibles sin fusionar cargos distintos', () => {
  const a = {
    ...newItem(groups[0]),
    title: 'Empresa Demo',
    organization: 'Práctica profesional · Marketing · Enero',
    end: '2025-04',
  }
  const b = { ...newItem(groups[0]), title: 'Práctica en publicidad', organization: 'Empresa Demo' }
  expect(possibleDuplicate(a, b)).toBe(true)
  expect(possibleDuplicate(a, { ...b, end: '2019' })).toBe(false)
  expect(possibleDuplicate({ ...a, title: 'Analista', organization: 'Empresa Demo' }, b)).toBe(false)
  expect(importWarnings(a).length).toBeGreaterThan(1)
})
it('rechaza confirmaciones ambiguas y guarda solo el lote elegido sin modificar fichas previas', () => {
  const a = { ...newItem(groups[2]), title: 'GA4', practice: 'Por confirmar' as const }
  const b = {
    ...newItem(groups[2]),
    title: 'Google Analytics',
    practice: 'Personal' as const,
    evidence: 'Taller',
  }
  const c = { ...newItem(groups[1]), title: 'Administración', confirmed: true }
  const p = { ...emptyProfile, items: [a, b, c] }
  const rows = inspectBatch(p.items, new Set())
  expect(rows[0].blocked).toBe(true)
  expect(rows[1].duplicates).toEqual([a])
  expect(rows[1].ready).toBe(false)
  for (const ids of [[a.id], [b.id, c.id], ['desconocido'], []])
    expect(confirmBatch(p, p.items, new Set(ids))).toBeUndefined()
  const saved = confirmBatch(p, [{ ...a, title: 'Otro título' }, b, c], new Set([b.id]))
  expect(saved?.items).toEqual([a, { ...b, confirmed: true }, c])
  expect(p.items[1].confirmed).toBe(false)
})
it('reserva fuentes distintas, empareja inglés y español y no repite fichas sugeridas', () => {
  const items = Array.from({ length: 15 }, (_, k) => ({
    ...newItem(groups[2]),
    title: 'Marketing ' + k,
    practice: 'Profesional' as const,
    confirmed: true,
    detail: 'CRM y marketing',
  }))
  const job = {
    ...newItem(groups[0]),
    title: 'Analista',
    organization: 'Demo',
    confirmed: true,
    detail: 'Campañas de correo electrónico',
  }
  const project = {
    ...newItem(groups[6]),
    title: 'Segmentación de audiencias',
    practice: 'Personal' as const,
    confirmed: true,
  }
  const p = {
    ...emptyProfile,
    items: [
      ...items,
      job,
      { ...job, id: crypto.randomUUID() },
      project,
      { ...newItem(groups[2]), title: 'CRM privado' },
    ],
  }
  const offer = {
    ...blankOffer,
    role: 'Marketing Automation',
    text: 'Email campaigns, CRM and audience segmentation',
  }
  const { rows, selected } = shortlist(p, offer, buildMatrix(p, offer.text))
  expect(selected.size).toBe(12)
  expect(selected.has(project.id)).toBe(true)
  expect(rows.filter((r) => r.item.title === 'Analista' && selected.has(r.item.id))).toHaveLength(1)
  expect(rows.some((r) => r.item.title === 'CRM privado')).toBe(false)
})
