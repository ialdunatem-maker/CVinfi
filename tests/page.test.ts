import { it, expect } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { strFromU8, unzipSync } from 'fflate'
import { sampleProfile, examples } from '../src/domain/examples'
import {
  changeProfile,
  checkProfile,
  profilePacket,
  charge,
  assemble,
  checkedWriting,
  prepare,
} from '../src/domain/astra'
import { buildMatrix } from '../src/domain/matrix'
import { compact } from '../src/domain/compact'
import { styled, singlePdf, singleWord, pageLayout } from '../src/domain/page'
const profile = sampleProfile()
const offer = examples[0]
const items = profile.items.slice(0, 1)
const matrix = buildMatrix(profile, offer.text)
const ref = 'F1'
const full = assemble(
  profile,
  offer,
  items,
  {
    summary: [{ ref, text: 'Realicé tareas de SEO y gestión web.' }],
    details: [{ ref, text: 'Coordiné campañas digitales.' }],
  },
  new Map(),
  0,
  true,
)
it('recupera SEO, evita repetir el perfil y mantiene cifras y fuentes en ambos formatos', async () => {
  const doc = compact(full, items, offer, matrix)
  expect(doc[1].astra?.onePage).toBe(true)
  expect(full[1].astra?.onePage).toBeUndefined()
  expect(doc[1].source).toBe(items[0].id)
  const pdf = await singlePdf(doc, false)
  expect((await PDFDocument.load(await pdf.arrayBuffer())).getPageCount()).toBe(1)
  const word = await singleWord(doc, false)
  const xml = strFromU8(unzipSync(new Uint8Array(await word.arrayBuffer()))['word/document.xml'])
  expect(xml.match(/SEO/g)).toHaveLength(1)
  expect(xml).toContain('18 %')
  expect(xml).toContain('GA4')
})
it('rechaza el exceso sin recortar texto', async () => {
  await expect(pageLayout([{ ...full[0], body: 'Texto largo. '.repeat(1200) }], false)).rejects.toThrow(
    'excede una página',
  )
})
it('descarta frases dudosas pero exige referencias válidas y al menos una frase respaldada', () => {
  const p = prepare(profile, offer, items).data!
  const bad = { ref, text: 'Logré un 999 %.' }
  const ok = { ref, text: 'Experiencia en SEO.' }
  const check = (summary: (typeof bad)[]) => checkedWriting(p, { summary, details: [] })
  expect(check([bad, ok])).toEqual({ result: { summary: [ok], details: [] }, discarded: 1 })
  expect(() => check([bad])).toThrow()
  expect(() => check([ok, { ...bad, ref: 'F9' }])).toThrow()
})

it('restaurar el primer empleo mantiene la sugerencia de Sol en el segundo', () => {
  const jobs = profile.items.slice(0, 2)
  const doc = assemble(
    profile,
    offer,
    jobs,
    {
      summary: [{ ref, text: 'Perfil de ejemplo.' }],
      details: [
        { ref, text: 'Primero.' },
        { ref: 'F2', text: 'Segundo.' },
      ],
    },
    new Map([['D1', 'Corrección del segundo empleo.']]),
    0,
    true,
    new Set(['F1']),
  )
  expect(doc.slice(2).map((section) => section.source)).toEqual(jobs.map((job) => job.id))
  expect(doc.find((s) => s.source === jobs[0].id)?.body).toContain(jobs[0].detail)
  expect(doc.find((s) => s.source === jobs[1].id)?.body).toContain('Corrección del segundo empleo.')
})

it('recupera solo la frase solicitada y conserva la redacción personalizada', () => {
  const items = [{ ...profile.items[0], detail: 'Realicé tareas de SEO. Usé Canva para afiches.' }]
  const doc = compact(full, items, offer, matrix)
  const text = doc.map((s) => s.body).join(' ')
  expect(text).toContain('Coordiné campañas digitales.')
  expect(text).toContain('SEO')
  expect(text).not.toContain('Canva')
})

it('evita añadir una segunda descripción de la misma tarea para recuperar SEO', () => {
  const detail =
    'Analicé el posicionamiento SEO de páginas de productos mediante clics y palabras clave.'
  const items = [{ ...profile.items[0], detail }]
  const copy = structuredClone(full)
  copy[2].body = copy[2].body.replace(
    'Coordiné campañas digitales.',
    'Analicé páginas de productos mediante clics y palabras clave.',
  )
  const result = compact(copy, items, offer, matrix)
  expect(result[2].body).toContain(detail)
  expect(result[2].body.match(/palabras clave/g)).toHaveLength(1)
})

it('valida la alternativa, conserva el cuerpo y cambia el diseño sin alterar la fuente', async () => {
  const p = prepare(profile, offer, profile.items).data!
  const only = profilePacket(p, {
    selected: ['F1'],
    summary: [{ ref, text: 'Experiencia en SEO.' }],
    details: [],
  })
  expect(only.facts).toHaveLength(1)
  const summary = [{ ref, text: 'Experiencia en SEO.' }]
  expect(() => checkProfile(only, { summary, details: [] })).toThrow()
  expect(() => checkProfile(only, { summary: [{ ref: 'F2', text: 'Otra fuente.' }] })).toThrow()
  const changed = changeProfile(full, items, checkProfile(only, { summary }).summary)
  expect(changed.slice(2)).toEqual(full.slice(2))
  expect(changed[1].astra?.regenerated).toBe(true)
  expect(charge('profile', 1000, 100)).toBe(charge('write', 1000, 100))
  for (const design of ['moderno', 'clasico', 'editorial'] as const) {
    const doc = styled(changed, design)
    expect(doc[1].astra?.design).toBe(design)
    expect((await pageLayout(doc, false)).used).toBeLessThan(751)
  }
})
