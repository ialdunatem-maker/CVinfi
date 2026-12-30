import { atsOverview, literalTerms, visibleTerms } from '../src/domain/keywords'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { sampleProfile, examples } from '../src/domain/examples'
import { groups, newItem } from '../src/domain/model'
import { buildMatrix } from '../src/domain/matrix'
import { compact } from '../src/domain/compact'
import {
  candidates,
  reviewPage,
  charge,
  prepare,
  shortlist,
  checkDraft,
  checkReview,
  assemble,
} from '../src/domain/astra'
import { localConnection } from '../scripts/local-groq'
const profile = sampleProfile()
const packet = prepare(profile, examples[0], profile.items).data!
const draft = {
  summary: [{ ref: 'F1', text: 'Experiencia en SEO.' }],
  details: [{ ref: 'F1', text: 'Coordiné campañas digitales.' }],
}
const response = {
  observations: 'Revisa la redacción',
  gaps: [],
  changes: [{ id: 'D0', replacement: 'Realicé tareas de SEO.', reason: 'Precisión' }],
}
afterEach(() => {
  vi.unstubAllGlobals()
})
describe('Astra y Sol con perfiles ficticios', () => {
  it('selecciona etapas distintas según la oferta y descarta fichas privadas y pendientes', () => {
    const p = sampleProfile()
    p.items.push(
      {
        ...newItem(groups[0]),
        title: 'Preparación de pedidos',
        detail: 'Despachos por SKU',
        confirmed: true,
      },
      {
        ...newItem(groups[6]),
        title: 'Catálogo de comercio electrónico',
        detail: 'Revisé productos en marketplaces.',
        practice: 'Personal',
        confirmed: true,
      },
      { ...newItem(groups[9]), title: 'SEO', confirmed: true },
      { ...newItem(groups[0]), title: 'Despachos' },
    )
    for (const [role, expected] of [
      ['Marketing digital', 'Asistente de marketing'],
      ['Operaciones y despachos', 'Preparación de pedidos'],
      ['Catálogo e-commerce', 'Catálogo de comercio electrónico'],
    ]) {
      const { rows, selected } = shortlist(p, { ...examples[0], role, text: role }, buildMatrix(p, role))
      expect(rows).toHaveLength(5)
      expect(rows[0].item.title).toBe(expected)
      expect(selected.has(rows[0].item.id)).toBe(true)
    }
  })
  it('mantiene la experiencia más pertinente arriba en el CV y en la página de Sol', () => {
    const p = sampleProfile()
    const work = (title: string, start: string, end: string) => ({
      ...newItem(groups[0]),
      title,
      start,
      end,
      detail: 'Atendí a clientes y organicé pedidos.',
      confirmed: true,
    })
    const [marketing] = p.items
    const older = work('Atención de clientes', '2023', '2024')
    const recent = work('Asistencia de sala', '2022', '2025')
    p.items = [older, marketing, recent]
    const offer = examples[0]
    const items = shortlist(p, offer, buildMatrix(p, offer.text)).rows.map(({ item }) => item)
    expect(items.map((item) => item.id)).toEqual([marketing.id, recent.id, older.id])

    const packet = prepare(p, offer, items).data!
    const rankedDraft = checkDraft(packet, { ...draft, selected: ['F3', 'F2', 'F1'] })
    const document = assemble(p, offer, items, rankedDraft, new Map(), 0, false)
    expect(document.slice(2).map((section) => section.source)).toEqual(items.map((item) => item.id))
    expect(document[2].heading).toBe('Experiencia laboral')
    expect(document[2].body).toContain('18 %')
    expect(document[1].astra?.sources[0].id).toBe(marketing.id)
    expect(
      reviewPage(packet, rankedDraft)
        .slice(1)
        .map((section) => section.source),
    ).toEqual(['F1', 'F2', 'F3'])
  })
  it('excluye datos privados y separa revisión de aprobación', () => {
    const p = sampleProfile()
    p.items[0].evidence = 'secret'
    p.items[0].interview = {
      source: 'Entrevista guiada',
      question: 'secret',
      text: 'secret',
      reference: 'secret',
      practice: 'Personal',
      confirmed: true,
    }
    const data = prepare(p, examples[0], p.items).data
    expect(JSON.stringify(data)).not.toMatch(/secret|Estudio Ejemplo|Alex Demo|18 %|2022/)
    const doc = assemble(
      p,
      examples[0],
      p.items,
      draft,
      new Map([['D0', response.changes[0].replacement]]),
      0.03,
      true,
    )
    expect(doc.find((section) => section.source === p.items[0].id)?.body).toContain(
      'Realicé tareas de SEO.',
    )
    expect(doc.find((section) => section.source === p.items[0].id)?.body).toContain('18 %')
    expect(doc[1].astra?.sources[0].id).toBe(p.items[0].id)
  })
  it('abre con el logro pertinente y permite guardar una redacción pública sin perder el original', () => {
    const p = sampleProfile()
    const [item] = p.items
    const offer = examples[0]
    const original =
      'Automaticé 4 informes de inventario.\nAnalicé 96 páginas para orientar mejoras de SEO.'
    const preferred = 'Analicé 96 páginas para orientar mejoras del sitio.'
    const approval = { ...draft, details: [] }
    item.achievements = original
    const generate = () => assemble(p, offer, [item], approval, new Map(), 0, false)
    expect(generate()[2].body.split('\n')[1]).toBe('Analicé 96 páginas para orientar mejoras de SEO.')
    expect(generate()[2].body).toContain('Automaticé 4 informes de inventario.')

    item.cvAchievement = preferred
    const doc = compact(generate(), [item], offer, buildMatrix(p, offer.text))
    expect(doc[2].body.split('\n')[1]).toBe(preferred)
    expect(doc[2].body).not.toContain('4 informes de inventario')
    expect(item.achievements).toBe(original)
    const packet = prepare(p, offer, [item]).data!
    expect(packet.facts[0].localResults).toBe(true)
    expect(JSON.stringify(packet)).not.toContain('96 páginas')
  })
  it('rechaza referencias ajenas, herramientas, cifras alteradas y cambios duplicados', () => {
    for (const text of ['Dominio de Salesforce', 'Logré 90 %', 'Excel avanzado'])
      expect(() => checkDraft(packet, { ...draft, summary: [{ ref: 'F1', text }] })).toThrow()
    expect(() => checkDraft(packet, { ...draft, summary: [{ ref: 'F99', text: 'SEO' }] })).toThrow()
    expect(() =>
      checkReview(packet, draft, { ...response, changes: [...response.changes, ...response.changes] }),
    ).toThrow()
    expect(() =>
      checkReview(packet, draft, { ...response, changes: [{ ...response.changes[0], id: 'S8' }] }),
    ).toThrow()
  })
  it('lee términos del aviso sin inferir respaldo ni contar el encabezado', () => {
    const offer = 'Analizar el catálogo, conversión, SKU, CRM y Google Ads.'
    expect(literalTerms(offer)).toEqual(['catálogo', 'conversión', 'SKU', 'CRM', 'Google Ads'])
    expect(
      visibleTerms(offer, [
        { heading: '', source: 'Datos personales', body: 'CRM' },
        { heading: '', source: 'ejemplo', body: 'Revisión de catalogo y SKU' },
      ]),
    ).toEqual(['catálogo', 'SKU'])
  })
  it('bloquea atribuciones de experiencia profesional en teoría y pérdidas de cifras', () => {
    const f = packet.facts[0]
    const theoretical = { ...packet, facts: [{ ...f, practice: 'Solo teoría' as const }] }
    expect(() => checkDraft(theoretical, draft)).toThrow()
    const metric = {
      ...packet,
      facts: [{ ...f, detail: 'Coordiné 12 campañas. Realicé tareas de SEO.' }],
    }
    const valid = { ...draft, details: [{ ref: f.ref, text: 'Coordiné 12 campañas.' }] }
    expect(checkDraft(metric, valid)).toEqual(valid)
    expect(() => checkReview(metric, valid, response)).toThrow()
  })
  it('factura lectura, escritura corta y larga de caché sin duplicarlas', () => {
    expect(charge('write', 1000, 100, 100, 300, 100)).toBeCloseTo(0.01284, 7)
    expect(charge('review', 1000, 100)).toBe(0.003)
  })
  it('vincula sin consumo, valida el origen, realiza dos llamadas simuladas y separa las credenciales', async () => {
    const connect = localConnection(
      { version: () => 1, consumePin: (c) => c === '12345678', unlock: async () => 'secreto-ficticio' },
      true,
    )
    const mock = vi.fn(async (_url: string, opts: RequestInit) => {
      const body = JSON.parse(String(opts.body))
      expect(body.store).toBe(false)
      expect(body.text.format.strict).toBe(true)
      return Response.json({
        status: 'completed',
        output: [
          {
            type: 'message',
            content: [
              {
                type: 'output_text',
                text: JSON.stringify(body.model === 'gpt-6.3-astra' ? draft : response),
              },
            ],
          },
        ],
        usage: { input_tokens: 1000, output_tokens: 100, input_tokens_details: { cached_tokens: 0 } },
      })
    })
    vi.stubGlobal('fetch', mock)
    const origin = 'http://127.0.0.1:5173'
    const post = (path: string, t: string, data: unknown, from = origin) =>
      connect(
        new Request(origin + '/api/astra/' + path, {
          method: 'POST',
          headers: { authorization: 'Bearer ' + t, origin: from, 'content-type': 'application/json' },
          body: JSON.stringify(data),
        }),
      )
    expect((await post('check', '12345678', {}, 'https://example.com')).status).toBe(403)
    const { session } = await (await post('check', '12345678', {})).json()
    expect(session).toMatch(/^astra_/)
    expect((await post('write', 'win_test', { packet })).status).toBe(401)
    expect((await post('write', session, { packet, apiKey: 'no' })).status).toBe(422)
    expect(mock).not.toHaveBeenCalled()
    const first = await (await post('write', session, { packet })).json()
    expect(first.result).toEqual(draft)
    expect(first.cost.usd).toBe(0.012)
    expect(JSON.stringify(first)).not.toContain('secreto-ficticio')
    expect((await (await post('review', session, { packet, draft })).json()).result).toEqual(response)
    expect(mock).toHaveBeenCalledTimes(2)
  })
})

it('prioriza experiencia y piezas para campañas sobre proyectos personales repetitivos', () => {
  const p = sampleProfile()
  const art = {
    ...newItem(groups[2]),
    confirmed: true,
    title: 'Piezas gráficas',
    detail: 'Adapté afiches para campañas en Canva.',
    practice: 'Profesional' as const,
  }
  p.items.push(
    art,
    ...Array.from({ length: 15 }, (_, i) => ({
      ...newItem(groups[6]),
      confirmed: true,
      title: 'Proyecto ' + i,
      detail: 'IA marketing campañas segmentación',
      practice: 'Personal' as const,
    })),
  )
  const offer = {
    ...examples[0],
    role: 'Marketing AI',
    text: 'Campaigns, assets, templates, segmentation, marketing AI',
  }
  const { selected } = shortlist(p, offer, buildMatrix(p, offer.text))
  expect(selected.has(art.id)).toBe(true)
  expect(selected.has(p.items[0].id)).toBe(true)
  expect(selected.size).toBeLessThanOrEqual(12)
})

it('amplía las candidatas y respeta el subconjunto elegido sin exponer los logros privados', () => {
  const p = sampleProfile()
  for (let n = 0; n < 45; n++)
    p.items.push({
      ...newItem(groups[2]),
      title: 'Herramienta ' + n,
      confirmed: true,
      practice: 'Profesional',
    })
  const list = shortlist(p, examples[0], buildMatrix(p, examples[0].text))
  const ids = candidates(list)
  expect(ids.size).toBe(36)
  const input = prepare(
    p,
    examples[0],
    p.items.filter((i) => ids.has(i.id)),
  ).data!
  const selected = { ...draft, selected: ['F1', 'F2'] }
  expect(checkDraft(input, selected)).toEqual(selected)
  for (const refs of [['F1', 'F1'], ['F2'], ['F1', 'F99'], input.facts.slice(0, 13).map((f) => f.ref)])
    expect(() => checkDraft(input, { ...draft, selected: refs })).toThrow()
  const page = reviewPage(input, selected)
  expect(page.map((x) => x.source)).toEqual(['Astra', 'F1', 'F2'])
  expect(JSON.stringify(page)).not.toMatch(/Alex Demo|Estudio Ejemplo|18 %|example.org/)
  expect(JSON.stringify(page)).toContain('logros reservados')
})

it('distingue traducción, falta de fuente y título de postulación', () => {
  const doc = assemble(profile, examples[0], profile.items, draft, new Map(), 0, false)
  doc[0].body = 'CRM'
  doc[2].body += ' HubSpot'
  const overview = atsOverview('CRM SEO campaigns HubSpot', doc)
  expect(overview.pending).toContain('CRM')
  expect(overview.matches).toContain('SEO')
  expect(overview.related).toContain('campaigns → campañas')
  expect(overview.unverified).toContain('HubSpot')
})
