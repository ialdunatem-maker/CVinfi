import { it, expect } from 'vitest'
import { parseCV, sameEntry } from '../src/domain/parse-cv'
import { groups, profileSchema, itemSchema, printable } from '../src/domain/model'
import { compose } from '../src/domain/resume'
import { examples, sampleProfile } from '../src/domain/examples'

it('lee datos, periodos y aprendizajes explícitos sin convertir teoría en práctica', () => {
  const { personal, items } = parseCV(`Camila Ejemplo
Profesional de marketing
Santiago, Chile · camila@example.org · +56 9 1234 5678
Perfil profesional
Trabajo en marketing y ventas.
Experiencia laboral
Analista de Marketing
Empresa Uno
Enero 2022 - Actualidad
Coordiné el lanzamiento de la marca.
Aumenté el tráfico un 18 %.
Practicante
Empresa Dos
2019 – 2021
Actualicé el sitio web.
Educación
Universidad Ejemplo
Administración de Empresas
2017 - 2021
Aprendizajes: Estadística y analítica web.
Competencias técnicas
Excel (Avanzado), Power BI
Idiomas
Inglés - Intermedio
Referencias
Teléfono privado`)
  expect(personal).toMatchObject({
    name: 'Camila Ejemplo',
    city: 'Santiago, Chile',
    email: 'camila@example.org',
    phone: '+56 9 1234 5678',
    summary: 'Trabajo en marketing y ventas.',
  })
  expect(items).toHaveLength(6)
  expect(items[0]).toMatchObject({
    start: '2022-01',
    current: true,
    achievements: 'Aumenté el tráfico un 18 %.',
  })
  expect(items[1]).toMatchObject({ title: 'Practicante', start: '2019', end: '2021' })
  expect(items[2]).toMatchObject({
    group: groups[1],
    organization: 'Universidad Ejemplo',
    detail: 'Aprendizajes: Estadística y analítica web.',
  })
  expect(items[3]).toMatchObject({ level: 'Avanzado', practice: 'Por confirmar' })
  expect(items[4].level).toBe('Sin especificar')
  expect(items[5].title).toBe('Inglés')
  expect(items.some(printable)).toBe(false)
  expect(profileSchema.safeParse({ ...personal, items }).success).toBe(true)
  expect(itemSchema.safeParse({ ...items[3], confirmed: true }).success).toBe(false)
  expect(itemSchema.safeParse({ ...items[3], confirmed: true, practice: 'Solo teoría' }).success).toBe(
    true,
  )
  expect(JSON.stringify(items)).not.toContain('Teléfono privado')
})
it('reconoce ambos empleos de un CV generado y no deduce conocimientos a partir de la carrera', () => {
  const person = sampleProfile()
  const text = compose(person, examples[0])
    .map((s) => [s.heading, s.body].filter(Boolean).join('\n'))
    .join('\n')
  const parsed = parseCV(text)
  expect(parsed.items).toHaveLength(3)
  expect(parsed.items[2].detail).toBe('')
  expect(parsed.items[1].achievements).toBe('Automaticé 4 informes mensuales.')
  expect(parsed.items[0].tools).toBe('GA4')
  expect(parsed.items.every((item, i) => sameEntry(item, person.items[i]))).toBe(true)
  expect(sameEntry(parsed.items[0], { ...person.items[0], start: '2018' })).toBe(false)
})
it('distingue meses de años, acepta una carrera en curso y rechaza intervalos invertidos', () => {
  const items = parseCV('Formación académica\nMarketing | Instituto Demo | 03/2022 - presente').items
  expect(items[0]).toMatchObject({ start: '2022-03', current: true, end: '' })
  expect(
    itemSchema.safeParse({ ...items[0], start: '2023-11', end: '2023', current: false }).success,
  ).toBe(true)
  expect(
    itemSchema.safeParse({ ...items[0], start: '2024', end: '2023-12', current: false }).success,
  ).toBe(false)
})
