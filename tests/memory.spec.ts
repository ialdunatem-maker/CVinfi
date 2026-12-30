import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { storageKey, type Data } from '../src/domain/model'

test('memoria en móvil desde el ejemplo descargable hasta el CV sin sobrescribir datos ni enviar solicitudes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const requests: string[] = []
  page.on('request', (r) => {
    if (
      r.url().includes('/api/') ||
      (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:5173/'))
    )
      requests.push(r.url())
  })
  const data = (): Promise<Data> =>
    page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), storageKey)
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const load = btn('Importar memoria')
  const file = dialog.getByLabel('Archivo de memoria')
  const save = btn('Guardar en mi perfil')
  const selection = dialog.getByLabel(/Revisé la selección/)
  await page.goto('/#perfil')
  await btn('Completar datos').click()
  await page.getByLabel('Nombre completo').fill('Andrea Demo')
  await btn('Guardar cambios').click()
  await load.press('Enter')
  await dialog.getByText('Ver instrucciones para el chat').click()
  await expect(dialog.getByLabel('Instrucciones para el chat')).toHaveValue(/memoria-cvinfi.json/)
  const download = page.waitForEvent('download')
  await btn('Ejemplo ficticio').click()
  const buffer = await readFile(await (await download).path())
  await file.setInputFiles({
    name: 'mal.json',
    mimeType: 'application/json',
    buffer: Buffer.from('no válido'),
  })
  await expect(dialog.getByRole('alert')).toContainText('JSON')
  await file.setInputFiles({ name: 'memoria.json', mimeType: 'application/json', buffer })
  await expect(dialog).toContainText('4 de 4 fichas')
  await expect(dialog).toContainText('Solo teoría (1)')
  await expect(save).toBeDisabled()
  const cards = dialog.locator('section[id]')
  const project = cards.first()
  await expect(project).toContainText('Competencias vinculadas por nombre · Excel')
  await project.locator('summary').click()
  const confirm = project.getByLabel(/Confirmo la veracidad/)
  await confirm.check()
  await project.getByLabel('Descripción').fill('Preparé el panel de prueba.')
  await expect(confirm).not.toBeChecked()
  await confirm.check()
  await cards.last().locator('summary').click()
  await cards
    .last()
    .getByLabel(/Confirmo la veracidad/)
    .check()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await selection.check()
  expect((await data()).profile.items).toHaveLength(0)
  await save.click()
  await expect(dialog).toHaveCount(0)
  await page.reload()
  await expect(btn('Iniciar entrevista')).toBeVisible()
  const saved = await data()
  expect(saved.profile.name).toBe('Andrea Demo')
  expect(saved.profile.items.map((i) => i.confirmed)).toEqual([true, false, false, true])
  expect(saved.profile.items[0].evidence).toContain('Informe de taller')
  await load.click()
  await dialog.getByLabel(/O pega el JSON/).fill(buffer.toString())
  await btn('Analizar memoria').click()
  await expect(dialog).toContainText('0 de 4 fichas')
  await selection.check()
  await expect(save).toBeDisabled()
  await page.keyboard.press('Escape')
  expect(await data()).toEqual(saved)
  await btn('Ir a generar CV').click()
  await page.getByText('Ofertas de ejemplo', { exact: true }).click()
  await page.getByText('CRO Analyst').click()
  await btn('Continuar').click()
  await btn('Crear borrador local').click()
  const paper = page.locator('article')
  await expect(paper).toContainText('Preparé el panel de prueba.')
  await expect(paper).toContainText('Solo teoría')
  await expect(paper).not.toContainText('Informe de taller')
  await expect(paper).not.toContainText('Agrupé datos')
  expect(requests).toEqual([])
})
