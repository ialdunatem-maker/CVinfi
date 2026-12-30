import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const nav = (p: Page, name: string) => p.getByRole('link', { name, exact: true })
test('Ejemplo, edición persistente, descargas y estadísticas separadas', async ({ page: p }) => {
  await p.goto('/')
  await button(p, 'Continuar').click()
  await expect(p.getByRole('alert')).toBeVisible()
  await p.getByText('Ofertas de ejemplo', { exact: true }).click()
  await p.getByText('CRO Analyst').click()
  await button(p, 'Continuar').click()
  await expect(p.getByRole('heading', { name: 'Prepara tu CV' })).toBeFocused()
  await button(p, 'Usar perfil de ejemplo').click()
  const paper = p.locator('article')
  await expect(paper).toContainText('DATOS FICTICIOS')
  await expect(paper).not.toContainText('Google Tag Manager')
  await expect(paper.locator('section').nth(1)).toContainText('embudos')
  await button(p, 'Editar CV').click()
  await p.getByRole('textbox', { name: 'Datos personales', exact: true }).fill('María Prueba')
  await button(p, 'Vista previa').click()
  await expect(paper).toContainText('María Prueba')
  await expect(button(p, 'PDF')).toBeDisabled()
  await p.getByLabel(/Revisé las alertas/).check()
  for (const [format, magic] of [
    ['PDF', '%PDF'],
    ['Word', 'PK'],
  ]) {
    const wait = p.waitForEvent('download')
    await button(p, format).click()
    const data = await readFile(await (await wait).path())
    expect(data.subarray(0, magic.length).toString()).toBe(magic)
    if (format === 'PDF') expect((await PDFDocument.load(data)).getPageCount()).toBe(1)
    else expect(data.includes(Buffer.from('word/document.xml'))).toBeTruthy()
  }
  await nav(p, 'Ir a Postulaciones').click()
  await p.reload()
  await p.getByText('CRO Analyst').click()
  await expect(paper).toContainText('María Prueba')
  await button(p, 'Listo').click()
  await nav(p, 'Estadísticas').click()
  await expect(p.getByText('CV generados').locator('..').locator('strong')).toHaveText('0')
})
test('Perfil, evidencia, oferta manual, historial, exportación y borrado', async ({ page: p }) => {
  await p.goto('/#perfil')
  await button(p, 'Completar datos').click()
  await p.getByLabel('Nombre completo').fill('Martín Ejemplo')
  await p.getByLabel('Correo electrónico').fill('m@example.org')
  await button(p, 'Guardar cambios').click()
  await button(p, 'Agregar Experiencia laboral').click()
  await p.getByLabel('Cargo', { exact: true }).fill('Operador de maquinaria')
  await p.getByLabel('Funciones realizadas').fill('Mantenimiento de equipos')
  await p.getByLabel('Evidencia o referencia privada').fill('archivo privado')
  await p.getByRole('checkbox', { name: /Confirmo/ }).check()
  await button(p, 'Guardar cambios').click()
  await p.reload()
  await expect(p.getByText('Operador de maquinaria')).toBeVisible()
  await button(p, 'Editar Operador de maquinaria').click()
  await p.getByLabel('Logros y resultados').fill('Calibré 4 equipos')
  await button(p, 'Guardar cambios').click()
  await nav(p, 'Generar CV').click()
  await p.getByText('Captura, enlace o datos del cargo').click()
  await button(p, 'Manual').click()
  await p.getByLabel('Cargo', { exact: true }).fill('Técnico')
  await p.getByLabel('Empresa', { exact: true }).fill('Demo Ltda.')
  await p.getByLabel('Descripción de la oferta').fill('Requerimos técnico de mantenimiento')
  await button(p, 'Guardar oferta').click()
  await button(p, 'Continuar').click()
  await button(p, 'Crear borrador local').click()
  await expect(p.locator('article')).toContainText('Calibré 4 equipos')
  await expect(p.locator('article')).not.toContainText('archivo privado')
  await nav(p, 'Ir a Postulaciones').click()
  await p.getByRole('button', { name: /Técnico.*Demo Ltda/ }).click()
  await p.getByLabel('Estado de la postulación').selectOption({ label: 'Postulado' })
  await button(p, 'Listo').click()
  await nav(p, 'Estadísticas').click()
  await expect(
    p.getByText('Postulaciones realizadas', { exact: true }).locator('..').locator('strong'),
  ).toHaveText('1')
  await nav(p, 'Mi perfil').click()
  await button(p, 'Eliminar Operador de maquinaria').click()
  await button(p, 'Eliminar').click()
  await expect(p.getByText('Operador de maquinaria')).toHaveCount(0)
  await nav(p, 'Configuración').click()
  const wait = p.waitForEvent('download')
  await button(p, 'Exportar datos').click()
  const backup = JSON.parse(await readFile(await (await wait).path(), 'utf8'))
  expect(backup.records).toHaveLength(1)
  expect(backup.profile.items).toHaveLength(0)
  await button(p, 'Eliminar datos').click()
  await button(p, 'Eliminar todo').click()
  await p.reload()
  await nav(p, 'Mi perfil').click()
  await expect(p.getByText('Martín Ejemplo')).toHaveCount(0)
})
test('Captura real con OCR local, sin tráfico de terceros', async ({ page: p }) => {
  const requests: string[] = []
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:5173/')) requests.push(r.url())
  })
  await p.goto('/')
  const image = await p.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1000
    canvas.height = 240
    const c = canvas.getContext('2d')!
    c.fillStyle = 'white'
    c.fillRect(0, 0, 1000, 240)
    c.fillStyle = 'black'
    c.font = '46px Arial'
    c.fillText('Analista de Marketing Digital', 40, 90)
    c.fillText('Experiencia en contenidos y SEO', 40, 170)
    return canvas.toDataURL()
  })
  await p.getByText('Captura, enlace o datos del cargo').click()
  await button(p, 'Captura').click()
  await p.locator('input[type=file]').setInputFiles({
    name: 'oferta.png',
    mimeType: 'image/png',
    buffer: Buffer.from(image.split(',')[1], 'base64'),
  })
  await expect(p.getByLabel('Descripción de la oferta')).toHaveValue(/Marketing Digital/, {
    timeout: 25000,
  })
  expect(requests).toEqual([])
})
test('Teléfono, navegación, enlace restringido y recorrido hasta PDF y Word', async ({ page: p }) => {
  const requests: string[] = []
  p.on('request', (request) => {
    const url = new URL(request.url())
    if (
      url.pathname.startsWith('/api/') ||
      (/^https?:$/.test(url.protocol) && url.hostname !== '127.0.0.1')
    )
      requests.push(url.href)
  })
  await p.setViewportSize({ width: 375, height: 812 })
  await p.goto('/')
  await p.getByText('Captura, enlace o datos del cargo').click()
  await button(p, 'Enlace').click()
  await p.getByLabel('Enlace público de la oferta').fill('https://example.org/trabajo')
  await button(p, 'Leer enlace').click()
  await expect(p.getByRole('alert')).toContainText('captura')
  await button(p, 'Pegar descripción').click()
  await p.getByLabel('Descripción de la oferta').fill('Oferta de prueba para perfil de ventas')
  await button(p, 'Continuar').click()
  await nav(p, 'Completar mi perfil').click()
  await expect(p.getByRole('heading', { name: 'Mi perfil' })).toBeVisible()
  await nav(p, 'Generar CV').click()
  const description = p.getByLabel('Descripción de la oferta')
  await expect(description).toHaveValue(/ventas/)
  await button(p, 'Limpiar').press('Enter')
  await expect(p.getByRole('dialog', { name: 'Limpiar oferta' })).toBeVisible()
  await p.keyboard.press('Escape')
  await expect(button(p, 'Limpiar')).toBeFocused()
  await expect(description).toHaveValue(/ventas/)
  await button(p, 'Continuar').press('Enter')
  await button(p, 'Usar perfil de ejemplo').press('Enter')
  const review = p.getByRole('heading', { name: 'Revisa tu CV' })
  await expect(review).toBeFocused()
  await expect(p.locator('[aria-current=step]')).toHaveText('3 Revisión')
  await expect(button(p, 'PDF')).toBeInViewport()
  await expect(button(p, 'Word')).toBeInViewport()
  const reviewUrl = p.url()
  await nav(p, 'Volver a generación').press('Enter')
  await nav(p, 'Volver a la oferta').press('Enter')
  await expect(description).toHaveValue(/ventas/)
  await button(p, 'Continuar').press('Enter')
  await nav(p, 'Retomar la revisión').press('Enter')
  await expect(p).toHaveURL(reviewUrl)
  await p.reload()
  await expect(review).toBeVisible()
  await expect(p.locator('article')).toContainText('DATOS FICTICIOS')
  for (const [name, extension] of [
    ['PDF', '.pdf'],
    ['Word', '.docx'],
  ]) {
    const ready = p.waitForEvent('download')
    await button(p, name).press('Enter')
    expect((await ready).suggestedFilename()).toBe('CV-ejemplo' + extension)
  }
  await button(p, 'Tema claro').click()
  for (const [width, height] of [
    [320, 640],
    [375, 812],
    [812, 375],
    [1024, 768],
  ]) {
    await p.setViewportSize({ width, height })
    expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(width)
  }
  expect(requests).toEqual([])
})
