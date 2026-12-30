import { describe, it, expect } from 'vitest'
import { examples, sampleProfile } from '../src/domain/examples'
import { compose, describe as describeItem, identify } from '../src/domain/resume'
import { itemSchema, blankOffer, groups, newItem } from '../src/domain/model'
describe('Borradores locales', () => {
  it('prioriza campañas o embudos sin añadir requisitos ajenos y conserva fechas y logros', () => {
    const p = sampleProfile()
    const [a, b] = examples.map((o) => compose(p, o))
    expect(a[1].body).toContain('campañas')
    expect(b[1].body).toContain('embudos')
    for (const doc of [a, b]) {
      expect(JSON.stringify(doc)).toContain('18 %')
      expect(JSON.stringify(doc)).toContain('ene. 2022')
      expect(JSON.stringify(doc)).not.toMatch(/Salesforce|Google Tag Manager|pruebas A\/B/i)
    }
  })
  it('conserva las fuentes y ambos logros con las palabras clave observadas en Groq', () => {
    const profile = sampleProfile()
    // Reproducción sin red de los dos análisis de ofertas sintéticas.
    const keywords = [
      [
        'marketing digital',
        'SEO',
        'GA4',
        'Salesforce',
        'campañas digitales',
        'contenidos',
        'presencia web',
      ],
      [
        'CRO',
        'analítica digital',
        'Google Tag Manager',
        'pruebas A/B',
        'comportamiento usuarios',
        'embudos de conversión',
      ],
    ]
    examples.forEach((offer, index) => {
      const doc = compose(profile, offer, keywords[index])
      expect(doc[1].source).toBe(profile.items[index].id)
      for (const item of profile.items.slice(0, 2)) {
        const sections = doc.filter((section) => section.source === item.id)
        expect(sections).toHaveLength(1)
        expect(sections[0].body).toContain(item.achievements)
        expect(sections[0].body).toContain(item.tools)
        expect(sections[0].body).toContain(item.detail)
      }
      expect(doc.map((section) => section.body).join(' ')).not.toMatch(
        /Salesforce|Google Tag Manager|\bGTM\b|pruebas A\/B/i,
      )
    })
  })
  it('omite duplicados, pendientes y evidencias privadas', () => {
    const p = sampleProfile()
    p.items.push(
      p.items[0],
      { ...newItem(groups[2]), title: 'Salesforce' },
      { ...newItem(groups[9]), title: 'Privado', confirmed: true },
    )
    expect(compose(p, examples[0])).toHaveLength(4)
  })
  it('admite cargos desconocidos, preserva habilidades y distingue GA4 de GA40', () => {
    const p = sampleProfile()
    p.items.push({
      ...newItem(groups[2]),
      title: 'Teledetección',
      confirmed: true,
      practice: 'Solo teoría',
    })
    const o = identify({ ...blankOffer, text: 'Cargo: Oceanógrafa\nEmpresa: Litoral\nGA40' })
    expect(o.role).toBe('Oceanógrafa')
    const doc = compose(p, o)
    expect(doc[1].body).toContain('Analista digital')
    expect(doc.at(-1)?.body).toContain('Solo teoría')
  })
  it('rechaza fechas invertidas', () => {
    expect(itemSchema.safeParse({ ...sampleProfile().items[0], end: '2020-12' }).success).toBe(false)
  })
  it('muestra solo el año o mes confirmado y distingue un término sin inicio', () => {
    const item = { ...newItem(groups[0]), title: 'Analista' }
    expect(describeItem({ ...item, start: '2024', end: '2025-05' })).toBe('Analista · 2024 – may. 2025')
    expect(describeItem({ ...item, end: '2025-05' })).toBe('Analista · Hasta may. 2025')
    expect(describeItem({ ...item, start: '2025-01' })).toBe('Analista · Inicio ene. 2025')
    expect(describeItem({ ...item, start: '2025-01', current: true })).toBe(
      'Analista · ene. 2025 – Actualidad',
    )
  })
})
