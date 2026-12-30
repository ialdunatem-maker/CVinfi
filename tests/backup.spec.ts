import { readFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { examples, sampleProfile } from '../src/domain/examples'
import { initial, storageKey, type Data } from '../src/domain/model'

const savedData = (page: Page) => page.evaluate((key) => localStorage.getItem(key), storageKey)
const button = (page: Page | Locator, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const file = (dialog: Locator, json: string | Buffer) =>
  dialog.getByLabel('Archivo de respaldo').setInputFiles({
    name: 'cvinfi-datos.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json),
  })
const seed = (page: Page, data: Data) =>
  page.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data))
    },
    { key: storageKey, data },
  )

test('Exporta y recupera perfil, borrador y CV editado en un navegador móvil limpio', async ({
  page,
  browser,
  baseURL,
}) => {
  await seed(page, { ...initial, profile: sampleProfile(), draft: examples[0] })
  await page.goto('/#generar/preparar')
  await button(page, 'Crear borrador local').click()
  await button(page, 'Editar CV').click()
  await page.getByRole('textbox', { name: 'Datos personales', exact: true }).fill('CV ficticio revisado')
  await button(page, 'Vista previa').click()
  await page.getByLabel(/Revisé las alertas/).check()
  await link(page, 'Configuración').click()
  const backup = page.waitForEvent('download')
  await button(page, 'Exportar datos').click()
  const bytes = await readFile(await (await backup).path())
  const expected: Data = JSON.parse(bytes.toString())
  expect(expected.records[0].reviewed).toBe(true)

  const mobile = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 800 },
    hasTouch: true,
  })
  try {
    const destination = await mobile.newPage()
    const unexpected: string[] = []
    await destination.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.startsWith('/api/') || url.origin !== new URL(baseURL!).origin) {
        unexpected.push(url.pathname)
        return route.abort()
      }
      return route.continue()
    })

    await destination.goto('/#configuracion')
    await button(destination, 'Restaurar respaldo').tap()
    const dialog = destination.getByRole('dialog', { name: 'Restaurar respaldo' })
    await file(dialog, bytes)
    await expect(dialog.getByText(expected.profile.name, { exact: true })).toBeVisible()
    await expect(dialog.getByText('1 registro · 1 con CV')).toBeVisible()
    await expect(button(dialog, 'Restaurar datos')).toBeDisabled()
    expect(await savedData(destination)).toBeNull()
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)

    await dialog.getByLabel('Confirmo que quiero restaurar este respaldo.').check()
    await button(dialog, 'Restaurar datos').tap()
    await expect(destination.getByRole('status')).toHaveText('Respaldo restaurado')
    await destination.reload()
    expect(JSON.parse((await savedData(destination))!)).toEqual(expected)
    await link(destination, 'Mi perfil').tap()
    await expect(destination.getByRole('heading', { name: expected.profile.name })).toBeVisible()
    await link(destination, 'Generar CV').tap()
    await expect(destination.getByLabel('Descripción de la oferta')).toHaveValue(expected.draft.text)
    await button(destination, 'Continuar').tap()
    await link(destination, 'Retomar la revisión').tap()
    await expect(destination.getByRole('article')).toContainText('CV ficticio revisado')
    await expect(button(destination, 'PDF')).toBeEnabled()
    await link(destination, 'Ir a Postulaciones').tap()
    await expect(
      destination.getByRole('button', { name: new RegExp(expected.draft.role) }),
    ).toBeVisible()
    expect(await savedData(page)).toBe(JSON.stringify(expected))
    expect(unexpected).toEqual([])
  } finally {
    await mobile.close()
  }
})

test('Rechaza archivos inválidos, protege cambios nuevos y permite reintentar un guardado fallido', async ({
  page,
  context,
}) => {
  const current = { ...initial, profile: { ...initial.profile, name: 'Perfil vigente' } }
  const incoming = { ...initial, profile: { ...sampleProfile(), name: 'Perfil recuperado' } }
  await seed(page, current)
  await page.goto('/#configuracion')
  const trigger = button(page, 'Restaurar respaldo')
  await trigger.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Restaurar respaldo' })

  await file(dialog, '{"version":1,"antecedentes":[]}')
  await expect(dialog.getByRole('alert')).toContainText('respaldo completo')
  expect(await savedData(page)).toBe(JSON.stringify(current))
  await file(dialog, JSON.stringify(incoming))
  await expect(dialog.getByText('Perfil recuperado')).toBeVisible()
  await dialog.getByLabel(/Confirmo que quiero reemplazar/).check()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  expect(await savedData(page)).toBe(JSON.stringify(current))

  await trigger.click()
  await file(dialog, JSON.stringify(incoming))
  await dialog.getByLabel(/Confirmo que quiero reemplazar/).check()
  const newer = {
    ...current,
    profile: { ...current.profile, name: 'Perfil actualizado en otra pestaña' },
  }
  const other = await context.newPage()
  await other.goto('/#perfil')
  await other.evaluate(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: storageKey,
    data: newer,
  })
  await expect(dialog.getByRole('alert')).toContainText('Los datos cambiaron')
  await expect(button(dialog, 'Restaurar datos')).toBeDisabled()
  await other.close()
  await file(dialog, JSON.stringify(incoming))
  await expect(dialog.getByText(newer.profile.name, { exact: true })).toBeVisible()
  const recovery = page.waitForEvent('download')
  await button(dialog, 'Descargar respaldo actual').click()
  expect(JSON.parse(await readFile(await (await recovery).path(), 'utf8'))).toEqual(newer)
  await dialog.getByLabel(/Confirmo que quiero reemplazar/).check()

  await page.evaluate((key) => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (name, value) {
      if (name === key) {
        Storage.prototype.setItem = set
        throw new DOMException('Simulación de cuota agotada', 'QuotaExceededError')
      }
      return set.call(this, name, value)
    }
  }, storageKey)
  await button(dialog, 'Restaurar datos').click()
  await expect(dialog.getByRole('alert')).toContainText('No se pudo guardar el respaldo')
  expect(await savedData(page)).toBe(JSON.stringify(newer))
  await button(dialog, 'Restaurar datos').click()
  await expect(dialog).toBeHidden()
  expect(JSON.parse((await savedData(page))!)).toEqual(incoming)
})

test('Recupera un navegador con datos dañados después de ofrecer su copia original', async ({
  page,
}) => {
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, '{datos-dañados')
  }, storageKey)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'No pudimos abrir los datos locales' })).toBeVisible()
  await button(page, 'Restaurar respaldo').click()
  const dialog = page.getByRole('dialog', { name: 'Restaurar respaldo' })
  const backup = { ...initial, profile: sampleProfile() }
  await file(dialog, JSON.stringify(backup))
  const copy = page.waitForEvent('download')
  await button(dialog, 'Descargar respaldo actual').click()
  expect(await readFile(await (await copy).path(), 'utf8')).toBe('{datos-dañados')
  await dialog.getByLabel(/Confirmo que quiero reemplazar/).check()
  await button(dialog, 'Restaurar datos').click()
  await expect(page.getByRole('status')).toHaveText('Respaldo restaurado')
  expect(JSON.parse((await savedData(page))!)).toEqual(backup)
})
