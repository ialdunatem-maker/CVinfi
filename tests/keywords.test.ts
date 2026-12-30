it('conecta solo etapas elegidas y separadas sin duplicar cifras ni enviarlas a revisión', () => {
  const p = sampleProfile()
  const offer = { ...blankOffer, text: 'Se requiere SEO y gestión web.' }
  const generate = () => {
    const base = compose(p, offer)
    const entries = candidates(p, base, offer.text)
    const jobs = entries.map((e) => e.job)
    const draft = verifyWriting(
      {
        summary: { ref: jobs[0].ref, text: 'Puedo aportar mi experiencia en SEO y gestión web.' },
        experiences: jobs.map((j) => ({ ref: j.ref, text: j.detail })),
      },
      { text: offer.text, jobs },
    )
    const changes = changesFor(p, base, entries, draft)
    return (career: boolean) =>
      applyChanges(base, changes, { company: 'Tienda Demo', promote: true, career })
  }
  const run = generate()
  const doc = run(true)
  expect(doc[1].secondStage?.source).toBe(p.items[1].id)
  expect(doc[1].body).toContain('Más adelante, como analista digital, automaticé 4 informes')
  expect(
    doc
      .map((s) => s.body)
      .join(' ')
      .match(/4 informes/g),
  ).toHaveLength(1)
  expect(auditBlocks(doc)).toEqual(auditBlocks(run(false)))
  expect(run(false)[1].secondStage).toBeUndefined()
  p.items[1].start = '2023'
  expect(generate()(true)[1].secondStage).toBeUndefined()
})

import { expect, it } from 'vitest'
import { keywords } from '../src/domain/keywords'
import { buildMatrix } from '../src/domain/matrix'
import { sampleProfile } from '../src/domain/examples'
import { groups, newItem, blankOffer } from '../src/domain/model'
import { compose } from '../src/domain/resume'
import { applyChanges, changesFor, targetName } from '../src/domain/adapt'
import { auditBlocks } from '../src/domain/semantic'
import { candidates, verifyWriting } from '../src/domain/writing'
import { leadFormat } from '../worker/lead'

it('distingue términos visibles, eliminados, parciales y agregados sin fuente', () => {
  const p = sampleProfile()
  p.items.push({ ...newItem(groups[2]), confirmed: true, title: 'Excel', practice: 'Durante estudios' })
  const offer = { ...blankOffer, text: 'Se requiere GA4, Excel y Salesforce.' }
  const m = buildMatrix(p, offer.text)
  const doc = compose(p, offer)
  expect(keywords(m, doc).map((r) => r.status)).toEqual([
    'Visible con respaldo',
    'Visible · respaldo parcial',
    'Sin respaldo suficiente',
  ])
  const job = doc.find((s) => s.body.includes('GA4'))!
  job.body = job.body.replace('GA4', 'GA40 Salesforce')
  expect(keywords(m, doc).map((r) => r.status)).toEqual([
    'Falta la expresión literal',
    'Visible · respaldo parcial',
    'Visible · revisar fuente',
  ])
})
it('incorpora cargo, empresa y cifra localmente sin alterar el envío de revisión', () => {
  const p = sampleProfile()
  const offer = { ...blankOffer, text: 'Se requiere SEO y gestión web.' }
  const base = compose(p, offer)
  const entries = candidates(p, base, offer.text).slice(0, 1)
  const job = entries[0].job
  const text = 'Puedo aportar mi experiencia en SEO y gestión web.'
  const draft = verifyWriting(
    { summary: { ref: job.ref, text }, experiences: [{ ref: job.ref, text: job.detail }] },
    { text: offer.text, jobs: [job] },
  )
  const changes = changesFor(p, base, entries, draft)
  const doc = applyChanges(base, changes, { company: 'Tienda Demo', promote: true })
  expect(doc[1].body).toBe(
    'Como asistente de marketing, aumenté el tráfico orgánico en un 18 %. Puedo aportar a Tienda Demo mi experiencia en SEO y gestión web.',
  )
  expect(auditBlocks(doc)).toEqual([{ ref: 'B1', source: job.detail, tools: 'GA4', claim: text }])
  expect(applyChanges(base, changes)[1].body).toBe(text)
  expect(targetName('<script>')).toBe('')
  expect(targetName('https://ejemplo.cl')).toBe('')
})
it('solo quita la cita inicial si es literal y del empleo elegido', () => {
  const job = { ref: 'E1', detail: 'Coordiné campañas digitales.', tools: '' }
  const format = leadFormat('E1', [job])
  const text = 'Puedo aportar mi experiencia en campañas digitales.'
  const read = (line: string) =>
    format.read({ summary: line + ' ' + text, details: { E1: job.detail } }).summary[0].text
  expect(read(job.detail)).toBe(text)
  expect(read('Lideré campañas.')).toContain('Lideré')
})
