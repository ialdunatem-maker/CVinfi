import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { unzipSync, strFromU8 } from 'fflate'
import { parseMemory } from '../src/domain/memory'
import { initial, storageKey, type Data } from '../src/domain/model'
import type { WritingInput } from '../src/domain/writing'
import type { AuditInput } from '../src/domain/semantic'

test('Groq simulado en móvil · selección, fuentes del resumen, historial y descargas sin empleos', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const items = parseMemory(readFileSync('src/memory/memoria-ejemplo.json', 'utf8')).map((i) => ({
    ...i,
    confirmed: true,
  }))
  const [project, skill, study, theory] = items
  project.detail = 'Preparé el panel. Analicé las ventas.'
  project.achievements = 'Reduje los errores en un 12 %.'
  project.interview = {
    source: 'Entrevista guiada',
    question: 'Pregunta privada',
    reference: 'Referencia privada',
    text: 'Revisé los datos del taller.',
    confirmed: true,
    practice: 'Durante estudios',
  }
  const profile = { ...initial.profile, name: 'Andrea Demo', summary: 'Resumen anterior', items }
  const text = 'Se requiere Excel. Deseable Google Tag Manager y medición de campañas.'
  const calls: string[] = []
  const external: string[] = []
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== 'http://127.0.0.1:5173') {
      external.push(url.origin)
      return route.abort()
    }
    if (!url.pathname.startsWith('/api/')) return route.continue()
    calls.push(url.pathname)
    expect(req.postData()).not.toMatch(
      /Andrea Demo|Referencia privada|Revisé los datos|Pregunta privada|Informe de taller|12 %|Resumen anterior|Memoria CVinfi/,
    )
    if (url.pathname === '/api/groq/check')
      return route.fulfill({
        json: { verified: true, model: 'openai/gpt-oss-120b', session: 'win_' + 'c'.repeat(64) },
      })
    if (url.pathname === '/api/analyze') {
      expect(req.postDataJSON()).toEqual({ text })
      return route.fulfill({
        json: {
          company: '',
          role: 'Analista',
          industry: '',
          objective: 'Analizar ventas',
          responsibilities: [],
          requirements: [],
          tools: [],
          experience: '',
          technical: [],
          behavioral: [],
          keywords: [],
        },
      })
    }
    if (url.pathname === '/api/write') {
      const { jobs } = req.postDataJSON() as WritingInput
      expect(jobs.map((j) => j.detail)).toEqual([project.detail, theory.detail, study.detail])
      return route.fulfill({
        json: {
          summary: jobs.map((j) => ({ ref: j.ref, text: j.detail.split('. ')[0] })),
          experiences: jobs.map((j) => ({
            ref: j.ref,
            text: j.context?.kind === 'Proyecto' ? 'Analicé las ventas. Preparé el panel.' : j.detail,
          })),
        },
      })
    }
    expect(url.pathname).toBe('/api/audit')
    const { blocks } = req.postDataJSON() as AuditInput
    expect(blocks.map((b) => b.context?.kind)).toEqual(['Proyecto', 'Competencia', 'Proyecto'])
    expect(blocks[1].claim).toContain('Solo teoría')
    return route.fulfill({
      json: {
        checks: blocks.map((b) => ({
          ref: b.ref,
          quote: b.source,
          comment: 'Se conserva el alcance.',
          verdict: 'respaldado',
        })),
      },
    })
  })
  await page.goto('/#configuracion')
  await page.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
    key: storageKey,
    value: { ...initial, profile },
  })
  await page.reload()
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await page.getByLabel('Código temporal de CVinfi').fill('12345678')
  await button('Probar y conectar').click()
  await button('Ir a generar CV').click()
  await page.getByLabel('Descripción de la oferta').fill(text)
  await button('Continuar').click()
  await page.getByText('Opciones con IA', { exact: true }).click()
  await button('Analizar con Groq').click()
  const write = button('Autorizar y redactar')
  await expect(write).toBeDisabled()
  await dialog.getByText(/Ver más fichas/).click()
  for (const item of [project, theory, study])
    await dialog.getByLabel(item.title, { exact: true }).press('Space')
  await expect(dialog.getByLabel(skill.title, { exact: true })).toBeDisabled()
  await expect(dialog).toContainText('Selección · 3 de 3')
  expect(calls).toEqual(['/api/groq/check', '/api/analyze'])
  await write.click()
  await expect(button('Aplicar al CV (0)')).toBeDisabled()
  await expect(dialog).toContainText('Formación académica · ' + study.detail)
  await expect(dialog).toContainText('Google Tag Manager · Solo teoría · ' + theory.detail)
  for (const item of [project, theory])
    await dialog.getByLabel('Incluir en el resumen · ' + item.title).check()
  await dialog.getByLabel('Confirmo el cambio · ' + project.title).check()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await button('Aplicar al CV (3)').click()
  const paper = page.locator('article')
  await expect(paper).toContainText('Proyecto · Durante estudios · Preparé el panel.')
  await expect(paper).toContainText('Google Tag Manager · Solo teoría')
  await expect(paper).toContainText('Analicé las ventas. Preparé el panel.')
  await expect(paper).toContainText('12 %')
  await expect(paper).toContainText(skill.detail)
  await expect(paper).not.toContainText('Resumen anterior')
  await expect(paper).not.toContainText('Formación académica · ' + study.detail)
  const review = page.locator('main')
  await review.getByText('Auditoría del CV').click()
  await review.getByText('Revisar significado y ortografía con Groq').click()
  expect(calls).toHaveLength(3)
  await button('Autorizar revisión con Groq').click()
  await expect(review).toContainText('3 de 3 con respaldo')
  for (const format of ['Word', 'PDF']) {
    const download = page.waitForEvent('download')
    await button(format).click()
    const bytes = readFileSync(await (await download).path())
    if (format === 'PDF') expect(bytes.subarray(0, 4).toString()).toBe('%PDF')
    else {
      const xml = strFromU8(unzipSync(bytes)['word/document.xml'])
      expect(xml).toContain('12 %')
      expect(xml).toContain('Google Tag Manager · Solo teoría')
      expect(xml).not.toMatch(/Informe de taller|Referencia privada|Pregunta privada|Memoria CVinfi/)
    }
  }
  await page.getByRole('link', { name: 'Ir a Postulaciones', exact: true }).click()
  await page.reload()
  await page.getByRole('button', { name: /Analista/ }).click()
  await dialog.getByText('Fuentes y revisión ATS').click()
  await dialog.getByText('Fuentes de la redacción con IA').click()
  await expect(dialog).toContainText('Resumen · ' + project.title)
  const data: Data = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), storageKey)
  expect(data.profile).toEqual(profile)
  expect(data.records[0].original.filter((s) => s.summaryPart).map((s) => s.source)).toEqual([
    project.id,
    theory.id,
  ])
  expect(calls).toEqual(['/api/groq/check', '/api/analyze', '/api/write', '/api/audit'])
  expect(external).toEqual([])
})
