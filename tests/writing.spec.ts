import { test, expect } from '@playwright/test'
import { examples, sampleProfile } from '../src/domain/examples'
import { initial, storageKey } from '../src/domain/model'

test('Redacción simulada en móvil, selección, rechazo y aprobación parcial con fuentes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const profile = sampleProfile()
  profile.items[0].evidence = 'Nota privada'
  profile.summary = 'Resumen original'
  await page.addInitScript(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: storageKey,
    data: { ...initial, profile },
  })
  await page.route('**/api/groq/check', (route) =>
    route.fulfill({
      json: { verified: true, model: 'openai/gpt-oss-120b', session: 'win_' + 'c'.repeat(64) },
    }),
  )
  const offer = examples[0]
  await page.route('**/api/analyze', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ text: offer.text })
    await route.fulfill({
      json: {
        company: offer.company,
        role: offer.role,
        industry: '',
        objective: 'Campañas',
        responsibilities: [],
        requirements: [
          {
            name: 'SEO',
            priority: 'obligatorio',
            evidence: 'Se requiere experiencia en SEO, GA4 y gestión web.',
          },
        ],
        tools: [],
        experience: '',
        technical: [],
        behavioral: [],
        keywords: ['SEO'],
      },
    })
  })
  let writes = 0
  const summary =
    'Mi experiencia combina SEO y gestión web con coordinación de campañas digitales y contenidos para el sitio web.'
  const detail =
    'Realicé tareas de SEO y gestión web. Coordiné campañas digitales y contenidos para el sitio web.'
  await page.route('**/api/write', async (route) => {
    writes++
    expect(route.request().postDataJSON()).toEqual({
      text: offer.text,
      jobs: [{ ref: 'E1', detail: profile.items[0].detail, tools: 'GA4' }],
    })
    await route.fulfill({
      json: {
        summary: { ref: 'E1', text: writes === 1 ? 'Experiencia en Salesforce.' : summary },
        experiences: [{ ref: 'E1', text: detail }],
      },
    })
  })
  let audits = 0
  await page.route('**/api/audit', async (route) => {
    audits++
    expect(route.request().postDataJSON()).toEqual({
      blocks: [{ ref: 'B1', source: profile.items[0].detail, tools: 'GA4', claim: summary }],
    })
    await route.fulfill({
      json: {
        checks: [
          {
            ref: 'B1',
            verdict: 'revisar',
            quote: 'campañas digitales',
            comment: 'Confirma el alcance.',
          },
        ],
      },
    })
  })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.goto('/#configuracion')
  await page.getByLabel('Código temporal de CVinfi').fill('12345678')
  await button('Probar y conectar').click()
  await button('Ir a generar CV').click()
  await page.getByText('Ofertas de ejemplo', { exact: true }).click()
  await page.getByText(offer.role).click()
  await button('Continuar').click()
  await page.getByText('Opciones con IA', { exact: true }).click()
  await button('Analizar con Groq').click()
  const modal = page.getByRole('dialog')
  await expect(modal).toContainText('Obligatorios')
  await page.getByText('Matriz de compatibilidad').click()
  await expect(modal).toContainText('83 / 100')
  await page.getByText('Cómo se calcula y cómo ajustar los pesos').click()
  await page.getByLabel('Peso · deseable').selectOption('3')
  await expect(modal).toContainText('71 / 100')
  await page.getByText('Matriz de compatibilidad').click()
  expect(writes).toBe(0)
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.getByLabel('Asistente de marketing').uncheck()
  await expect(button('Autorizar y redactar')).toBeDisabled()
  await page.getByLabel('Asistente de marketing').check()
  await button('Autorizar y redactar').click()
  await expect(modal.getByRole('alert')).toBeVisible()
  await expect(modal).not.toContainText('Experiencia en Salesforce.')
  await button('Autorizar y redactar').click()
  await expect(button('Aplicar al CV (0)')).toBeDisabled()
  await page.getByLabel('Confirmo el resumen').check()
  await button('Aplicar al CV (1)').click()
  const paper = page.locator('article')
  await expect(paper).toContainText(summary)
  await expect(paper).toContainText(profile.items[0].detail)
  await expect(paper).not.toContainText(detail)
  await expect(paper).toContainText('18 %')
  const review = page.locator('main')
  await review.getByText('Fuentes y revisión ATS').click()
  await review.getByText('Matriz de compatibilidad').click()
  await expect(review).toContainText('71 / 100')
  await review.getByText('Auditoría del CV').click()
  await review.getByText('Revisar significado y ortografía con Groq').click()
  expect(audits).toBe(0)
  await button('Autorizar revisión con Groq').click()
  await expect(review).toContainText('Groq pide revisar')
  await expect(button('PDF')).toBeDisabled()
  await page.getByLabel(/Revisé las alertas/).check()
  await expect(button('PDF')).toBeEnabled()
  await button('Editar CV').click()
  const job = page.getByRole('textbox', { name: 'Experiencia laboral', exact: true })
  await job.fill((await job.inputValue()).replace('18 %', '81 %').replace('GA4', 'Salesforce'))
  await expect(button('Word')).toBeDisabled()
  await expect(review).toContainText('Cambió la lista')
  await expect(review).toContainText('Ya no aparece el respaldo')
  await page.getByText('Comparar bloque 3 con el original').click()
  await button('Restaurar bloque 3').click()
  await expect(job).toHaveValue(/18 %/)
  await button('Vista previa').click()
  await page.getByText('Fuentes de la redacción con IA').click()
  await expect(review).toContainText('Resumen · Asistente de marketing')
  expect(
    await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).profile, storageKey),
  ).toEqual(profile)
})
