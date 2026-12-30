import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  parseMemory,
  overlaps,
  memoryLimit,
  conflictingPractice,
  linkedSkills,
} from '../src/domain/memory'
import { emptyProfile, groups, itemSchema, profileSchema } from '../src/domain/model'
import { questions } from '../src/domain/interview'
import { compose } from '../src/domain/resume'
import { examples } from '../src/domain/examples'
import { buildMatrix } from '../src/domain/matrix'
const demo = readFileSync('src/memory/memoria-ejemplo.json', 'utf8')
it('vincula por el contexto declarado y advierte al atribuir práctica profesional a un ejercicio', () => {
  const items = parseMemory(demo)
  const [project, skill] = items
  expect(linkedSkills(project, items)).toEqual([skill])
  expect(conflictingPractice(skill, items)).toBe(false)
  expect(conflictingPractice({ ...skill, practice: 'Profesional' }, items)).toBe(true)
  expect(
    conflictingPractice({ ...skill, practice: 'Profesional', organization: 'Otra empresa' }, items),
  ).toBe(false)
})
const row = {
  tipo: 'proyecto',
  titulo: 'Panel',
  detalle: 'Preparé el panel.',
  fuente: 'Informe de taller, página 2',
}
const input = (...antecedentes: unknown[]) => JSON.stringify({ version: 1, antecedentes })

it('lee la plantilla y conserva cada fuente, sin dar por confirmado el contenido', () => {
  const items = parseMemory('```json\n' + demo + '\n```')
  expect(items.map((i) => i.group)).toEqual([groups[6], groups[2], groups[1], groups[2]])
  expect(items[1].organization).toBe(items[0].title)
  expect(
    items.every((i) => !i.confirmed && i.evidence.startsWith('Memoria CVinfi · Ejemplo ficticio')),
  ).toBe(true)
  const profile = profileSchema.parse({ ...emptyProfile, items })
  expect(compose(profile, examples[0])).toHaveLength(1)
  expect(questions(profile)).toHaveLength(0)
  expect(items[3]).toMatchObject({
    practice: 'Solo teoría',
    level: 'Sin especificar',
    origin: 'Estudios',
  })
})

it('mantiene proyectos de estudio y teoría como respaldo parcial sin filtrar fuentes al documento', () => {
  const items = parseMemory(demo).map((i) => ({ ...i, confirmed: true }))
  const profile = profileSchema.parse({ ...emptyProfile, items })
  const cv = compose(profile, examples[0])
    .map((s) => s.body)
    .join('\n')
  expect(cv).toContain('Proyecto · Durante estudios')
  expect(cv).toContain('Solo teoría')
  expect(cv).not.toContain('Ejemplo ficticio')
  expect(questions(profile).find((q) => q.item.title === items[0].title)?.options).toEqual([
    'Durante estudios',
  ])
  for (const tool of ['Excel', 'Google Tag Manager']) {
    const matrix = buildMatrix(profile, 'Se requiere experiencia en ' + tool + '.')
    expect(matrix.rows[0].state).toBe('Cumple parcialmente')
  }
})

it('conserva empleos y cifras, reconoce otros tipos y deja pendientes los datos dudosos', () => {
  const [job, course, soft, project] = parseMemory(
    input(
      {
        ...row,
        tipo: 'experiencia',
        institucion: 'Demo',
        inicio: '2022',
        fin: '2024-05',
        logros: 'Reduje el tiempo en 12 %.',
        herramientas: 'Excel',
      },
      { ...row, tipo: 'certificacion' },
      { ...row, tipo: 'competencia', clase: 'conductual' },
      row,
    ),
  )
  expect(job).toMatchObject({
    group: groups[0],
    organization: 'Demo',
    start: '2022',
    end: '2024-05',
    achievements: 'Reduje el tiempo en 12 %.',
    tools: 'Excel',
  })
  expect(course.group).toBe(groups[4])
  expect(soft.group).toBe(groups[3])
  for (const item of [project, soft]) {
    expect(item.practice).toBe('Por confirmar')
    expect(itemSchema.safeParse({ ...item, confirmed: true }).success).toBe(false)
  }
})

it('detecta coincidencias con referencias incompletas, sin mezclar proyectos de instituciones distintas', () => {
  const [a, b, c] = parseMemory(
    input({ ...row, institucion: 'Uno' }, { ...row, titulo: 'PÁNEL' }, { ...row, institucion: 'Dos' }),
  )
  expect(overlaps(a, b)).toBe(true)
  expect(overlaps(a, c)).toBe(false)
  expect(overlaps(a, parseMemory(input({ ...row, institucion: 'Uno' }))[0])).toBe(true)
})

it('rechaza todo el lote ante formato, extensión, fechas, fuentes o privilegios inválidos', () => {
  for (const raw of [
    '{}',
    '{',
    input(),
    input(...Array(121).fill(row)),
    'a'.repeat(memoryLimit + 1),
    JSON.stringify({ version: 2, antecedentes: [row] }),
  ])
    expect(() => parseMemory(raw)).toThrow()
  for (const extra of [
    { tipo: 'otro' },
    { fuente: ' ' },
    { confirmed: true },
    { id: 'forzado' },
    { interview: {} },
    { practica: 'Experto' },
    { inicio: '2023-13' },
    { inicio: '2024', fin: '2021' },
    { enCurso: true, fin: '2021' },
    { detalle: 'a'.repeat(2501) },
  ])
    expect(() => parseMemory(input(row, { ...row, ...extra }))).toThrow(/Ficha 2/)
})
