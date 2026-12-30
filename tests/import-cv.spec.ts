import { test, expect } from '@playwright/test'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { Document, Packer, Paragraph } from 'docx'
import { initial, storageKey, newItem, groups } from '../src/domain/model'
const lines = [
  'Camila Ejemplo',
  'Analista digital',
  'demo@example.org',
  'Experiencia laboral',
  'Analista | Empresa Demo | 2020 - 2022',
  'Coordiné campañas digitales.',
  'Aumenté el tráfico en 18 %.',
  'Formación académica',
  'Marketing | Instituto Demo | 2016 - 2019',
  'Aprendí análisis de datos.',
]
test('importa un PDF y un DOCX en móvil, agrega aprendizaje y respeta antecedentes previos', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const requests: string[] = []
  page.on('request', (r) => {
    if (
      r.url().includes('/api/') ||
      (/^https?:/.test(r.url()) && !r.url().startsWith('http://127.0.0.1:5173/'))
    )
      requests.push(r.url())
  })
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const sheet = pdf.addPage()
  lines.forEach((s, i) => sheet.drawText(s, { x: 36, y: 740 - i * 25, size: 12, font }))
  const word = new Document({
    sections: [{ children: lines.map((s, i) => new Paragraph(i === 2 ? 'otro@example.org' : s)) }],
  })
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  await page.goto('/#perfil')
  await btn('Importar CV').click()
  const upload = page.getByLabel('Archivo de currículum')
  await upload.setInputFiles({
    name: 'falso.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('no pdf'),
  })
  await expect(dialog.getByRole('alert')).toBeVisible()
  await upload.setInputFiles({
    name: 'perfil.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await pdf.save()),
  })
  await btn('Identificar antecedentes').click()
  await expect(dialog.getByLabel('Nombre completo')).toHaveValue('Camila Ejemplo')
  await expect(dialog.getByText(/Antecedentes · 2 seleccionados/)).toBeVisible()
  const cards = dialog.locator('section')
  await cards.first().locator('summary').click()
  await expect(dialog.getByLabel('Logros y resultados')).toHaveValue(/18 %/)
  await cards.first().getByLabel('Confirmo la veracidad de este antecedente').check()
  await cards.nth(1).locator('summary').click()
  await expect(dialog.getByLabel('¿Qué aprendiste en estos estudios?')).toHaveValue(
    'Aprendí análisis de datos.',
  )
  await btn('Agregar aprendizaje').click()
  const learning = cards.nth(2)
  await learning.getByLabel('Competencia', { exact: true }).fill('Estadística')
  await learning
    .getByRole('combobox', { name: 'Experiencia práctica', exact: true })
    .selectOption('Solo teoría')
  await learning.getByLabel('Confirmo la veracidad de este antecedente').check()
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await expect(btn('Guardar en mi perfil')).toBeDisabled()
  await dialog.getByLabel(/Revisé los datos personales/).check()
  await btn('Guardar en mi perfil').click()
  await expect(dialog).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Camila Ejemplo' })).toBeVisible()
  await expect(page.getByText('Estadística', { exact: true })).toBeVisible()
  await btn('Importar CV').click()
  await upload.setInputFiles({
    name: 'antiguo.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await Packer.toBuffer(word),
  })
  await btn('Identificar antecedentes').click()
  await expect(dialog.getByText('Posible duplicado.', { exact: false })).toHaveCount(2)
  await expect(dialog.getByLabel('Correo electrónico')).toHaveValue('demo@example.org')
  await expect(dialog.getByText(/En el CV · otro@example.org/)).toBeVisible()
  await page.keyboard.press('Escape')
  const data: typeof initial = await page.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)!),
    storageKey,
  )
  expect(data.profile.items).toHaveLength(3)
  expect(data.profile.items[2]).toMatchObject({
    origin: 'Estudios',
    organization: 'Marketing',
    practice: 'Solo teoría',
    confirmed: true,
  })
  expect(JSON.stringify(data)).not.toContain('otro@example.org')
  await btn('Ir a generar CV').click()
  await page.getByText('Ofertas de ejemplo', { exact: true }).click()
  await page.getByText('CRO Analyst').click()
  await btn('Continuar').click()
  await btn('Crear borrador local').click()
  await expect(page.locator('article')).toContainText('18 %')
  await expect(page.locator('article')).toContainText('Solo teoría')
  await expect(page.locator('article')).not.toContainText('Instituto Demo')
  expect(requests).toEqual([])
})
test('corrige una importación solo después de aprobar y permite deshacer sin duplicar el historial', async ({
  page,
}) => {
  const old = {
    ...newItem(groups[0]),
    title: 'Tienda Demo',
    organization: 'Encargado de ventas',
    start: '2020',
    end: '2021',
    evidence: 'Tienda Demo | Encargado de ventas | 2020 – 2021',
    confirmed: true,
  }
  const data = { ...initial, profile: { ...initial.profile, items: [old] } }
  await page.addInitScript(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: storageKey,
    data,
  })
  await page.goto('/#perfil')
  const btn = (name: string) => page.getByRole('button', { name, exact: true })
  await btn('Revisar sugerencias (1)').click()
  await expect(btn('Aplicar al perfil (0)')).toBeDisabled()
  await page.getByLabel('Confirmo esta corrección').check()
  await btn('Aplicar al perfil (1)').click()
  await expect(btn('Editar Encargado de ventas')).toBeVisible()
  await btn('Deshacer correcciones').click()
  await expect(btn('Editar Tienda Demo')).toBeVisible()
  await btn('Comparar con ejemplos').click()
  await expect(page.getByText('Matriz de compatibilidad')).toHaveCount(2)
  await btn('Listo').click()
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), storageKey)).toEqual(data)
})
test('lee un PDF de imagen con OCR local', async ({ page }) => {
  await page.goto('/#perfil')
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1000
    canvas.height = 260
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 1000, 260)
    ctx.fillStyle = 'black'
    ctx.font = '48px Arial'
    ctx.fillText('Camila Ejemplo', 40, 80)
    ctx.fillText('Analista de Marketing Digital', 40, 170)
    return canvas.toDataURL()
  })
  const pdf = await PDFDocument.create()
  const image = await pdf.embedPng(png)
  const sheet = pdf.addPage([500, 130])
  sheet.drawImage(image, { x: 0, y: 0, width: 500, height: 130 })
  await page.getByRole('button', { name: 'Importar CV' }).click()
  await page.getByLabel('Archivo de currículum').setInputFiles({
    name: 'escaneado.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(await pdf.save()),
  })
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue(/Marketing Digital/, {
    timeout: 22000,
  })
})
