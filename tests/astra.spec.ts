import { test, expect } from '@playwright/test'
import { initial, storageKey } from '../src/domain/model'
import { examples, sampleProfile } from '../src/domain/examples'

for (const mode of ['Sol', 'rápido', 'fallo de Sol']) {
  test('Astra simulado en móvil · ' + mode, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    const profile = sampleProfile()
    profile.items[0].evidence = 'Evidencia privada'
    await page.addInitScript(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
      key: storageKey,
      data: { ...initial, profile },
    })
    const calls: string[] = []
    const cost = { input: 1300, output: 600, usd: 0.04 }
    const summary = 'Experiencia en SEO y gestión web.'
    const replacement = 'Coordiné contenidos para el sitio web.'
    await page.route('**/api/astra/**', async (route) => {
      const req = route.request()
      const path = req.url().split('/').pop()!
      calls.push(path)
      if (path === 'check') return route.fulfill({ json: { session: 'astra_' + 'a'.repeat(64) } })
      expect(req.postData()).not.toMatch(/Alex Demo|Evidencia privada|Estudio Ejemplo|18 %/)
      expect(req.postDataJSON().packet.facts[0].title).toBe('Asistente de marketing')
      if (path === 'profile') {
        expect(req.postDataJSON().draft).toBeUndefined()
        return route.fulfill({
          json: {
            cost,
            result: { summary: [{ ref: 'F1', text: 'Experiencia en gestión web y SEO.' }] },
          },
        })
      }
      if (path === 'write')
        return route.fulfill({
          json: { cost, result: { summary: [{ ref: 'F1', text: summary }], details: [] } },
        })
      if (mode === 'fallo de Sol')
        return route.fulfill({ status: 502, json: { error: 'Sol no disponible' } })
      return route.fulfill({
        json: {
          cost,
          result: {
            observations: 'Revisión de ejemplo',
            gaps: [],
            changes: [{ id: 'S0', replacement, reason: 'Ejemplo de cambio' }],
          },
        },
      })
    })
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await page.goto('/#configuracion')
    await page.getByLabel('Código temporal de Astra').fill('12345678')
    await button('Conectar Astra').click()
    await button('Ir a generar CV').click()
    await page.getByText('Ofertas de ejemplo', { exact: true }).click()
    await page.getByText(examples[0].role).click()
    await button('Continuar').click()
    await page.getByText('Opciones con IA', { exact: true }).click()
    await button('Preparar con Astra').click()
    const modal = page.getByRole('dialog')
    await expect(modal).toContainText('Revisar lo que recibirá OpenAI')
    expect(calls).toEqual(['check'])
    if (mode === 'rápido') await page.getByLabel(/Revisar también con Sol/).uncheck()
    await button(mode === 'rápido' ? 'Autorizar solo Astra' : 'Autorizar Astra y Sol').click()
    const save = button('Guardar CV aprobado')
    await expect(save).toBeDisabled()
    const fit = page.getByLabel(/Ajustar a una página/)
    await expect(fit).toBeChecked()
    await fit.uncheck()
    await fit.check()
    await expect(modal).toContainText('El contenido cabe en una página A4')
    if (mode === 'Sol') {
      const choice = page.getByLabel('Usar sugerencia de Sol')
      await expect(choice).not.toBeChecked()
      await choice.check()
      await button('Cerrar').click()
      await page.getByRole('link', { name: 'Volver a la oferta' }).click()
      await button('Continuar').click()
      await button('Retomar Astra').click()
      await expect(choice).toBeChecked()
      expect(calls).toEqual(['check', 'write', 'review'])
      for (const value of ['moderno', 'clasico', 'editorial']) {
        await page.getByLabel('Diseño del CV').selectOption(value)
        await expect(modal.getByRole('img', { name: 'Currículum en una página' })).toBeVisible()
      }
      await modal.getByText('Alternativa para el perfil profesional').click()
      await button('Regenerar solo el perfil · con costo').click()
      await expect(modal).toContainText('0,120000')
      const use = page.getByLabel('Usar el perfil nuevo')
      await use.check()
      await expect(modal).toContainText('Experiencia en gestión web y SEO.')
      await use.uncheck()
    }
    if (mode === 'fallo de Sol')
      await expect(modal.getByRole('alert')).toContainText('Sol no disponible')
    expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await page.getByLabel(/Confirmo las fuentes/).check()
    await save.click()
    await expect(page.locator('article')).toContainText(mode === 'Sol' ? replacement : summary)
    await expect(page.locator('article')).toContainText('18 %')
    if (mode === 'Sol') {
      await page.getByText('Vista previa del diseño A4').click()
      await expect(page.getByRole('img', { name: 'Currículum en una página' })).toBeVisible()
      await expect(page.locator('.reviewTools')).toContainText('Editorial')
      for (const name of ['Word', 'PDF']) {
        const download = page.waitForEvent('download')
        await button(name).click()
        expect((await download).suggestedFilename()).toMatch(name === 'Word' ? /\.docx$/ : /\.pdf$/)
      }
    }
    expect(calls).toEqual(
      mode === 'rápido'
        ? ['check', 'write']
        : ['check', 'write', 'review', ...(mode === 'Sol' ? ['profile'] : [])],
    )
    await page.getByText('Fuentes y revisión ATS').click()
    await expect(page.getByText('Fuentes del CV aprobado')).toBeVisible()
  })
}
