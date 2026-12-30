import { expect, it } from 'vitest'
import { emptyProfile, groups, newItem } from '../src/domain/model'
import { parseCV } from '../src/domain/parse-cv'
import { applyCorrections, suggestions } from '../src/domain/profile-review'
import { buildMatrix } from '../src/domain/matrix'
import { examples } from '../src/domain/examples'

it('separa empleador, práctica con año compartido, herramientas y certificados académicos', () => {
  const text = `Experiencia laboral
Agencia Demo | Práctica Profesional – Diseño gráfico | Marzo – Agosto 2022
Diseñé piezas gráficas.
Competencias técnicas
Marketing y Ventas: CRM | CRM móvil
Herramientas: Excel avanzado | Google Analytics 4
Certificaciones académicas
Universidad Demo
Métodos de Investigación
Información adicional
Disponibilidad inmediata`
  const { items } = parseCV(text)
  expect(items[0]).toMatchObject({
    title: 'Práctica Profesional – Diseño gráfico',
    organization: 'Agencia Demo',
    start: '2022-03',
    end: '2022-08',
  })
  expect(items.slice(1).map((item) => item.title)).toEqual([
    'CRM',
    'CRM móvil',
    'Excel',
    'Google Analytics 4',
    'Métodos de Investigación',
  ])
  expect(items.at(-1)).toMatchObject({
    organization: 'Universidad Demo',
    group: groups[4],
    confirmed: false,
  })
})
it('propone y aplica solo correcciones elegidas sin tocar el perfil original', () => {
  const job = {
    ...newItem(groups[0]),
    title: 'Agencia Demo',
    organization: 'Práctica Profesional · Diseño gráfico · Marzo',
    end: '2022-08',
    confirmed: true,
    evidence:
      'Agencia Demo | Práctica Profesional – Diseño gráfico | Marzo – Agosto 2022\nDiseñé piezas gráficas.',
  }
  const project = {
    ...newItem(groups[6]),
    title: 'Marketing y Ventas: CRM',
    evidence: '● Marketing y Ventas: CRM | Ventas● Herramientas: Excel avanzado | Google Analytics 4',
  }
  const soft = [
    'Certificaciones académicas',
    'Instituto Demo',
    'Administración',
    'Información adicional',
  ].map((title) => ({ ...newItem(groups[3]), title }))
  const profile = { ...emptyProfile, items: [job, project, ...soft] }
  const fixes = suggestions(profile)
  expect(fixes).toHaveLength(3)
  expect(fixes[1].after).toHaveLength(4)
  const result = applyCorrections(profile, [fixes[0]])
  expect(result.data?.items[0]).toMatchObject({
    organization: 'Agencia Demo',
    start: '2022-03',
    confirmed: true,
  })
  expect(profile.items[0].start).toBe('')
  expect(result.data?.items.slice(1)).toEqual(profile.items.slice(1))
  expect(
    applyCorrections(profile, fixes)
      .data?.items.slice(1)
      .every((i) => !i.confirmed),
  ).toBe(true)
})
it('identifica una mención pendiente sin dar por hecho dominio o práctica', () => {
  const item = { ...newItem(groups[2]), title: 'Google Analytics 4', practice: 'Profesional' as const }
  const profile = { ...emptyProfile, items: [item] }
  const find = () => buildMatrix(profile, examples[0].text).rows.find((r) => r.name === 'GA4')
  expect(find()?.reason).toContain('ficha pendiente')
  expect(find()?.state).toBe('Pendiente de confirmar')
  item.confirmed = true
  expect(find()?.state).toBe('Cumple')
})
