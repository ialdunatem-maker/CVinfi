import { test, expect } from '@playwright/test'
import { storageKey, type Data } from '../src/domain/model'

test('entrevista local en móvil desde la importación hasta el CV, sin enviar respuestas', async ({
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
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const answer = dialog.getByLabel('Tu respuesta')
  const review = button('Revisar respuesta')
  const confirm = button('Confirmar y agregar')
  const start = button('Iniciar entrevista')
  const text = 'Segmenté las campañas con Salesforce.'
  await page.goto('/#perfil')
  await expect(start).toHaveCount(0)
  await button('Importar CV').click()
  await dialog
    .getByLabel(/pega aquí/)
    .fill(
      [
        'Andrea Demo',
        'Experiencia laboral',
        'Analista | Empresa Ficticia | 2021 - 2023',
        'Coordiné campañas digitales.',
        'Aumenté el tráfico en 18 %.',
        'Formación académica',
        'Marketing | Instituto Demo | 2016 - 2019',
        'Proyectos',
        'Proyecto pendiente',
      ].join('\n'),
    )
  await button('Identificar antecedentes').click()
  for (const card of (await dialog.locator('section').all()).slice(0, 2)) {
    await card.locator('summary').click()
    await card.getByLabel(/Confirmo la veracidad/).check()
  }
  await dialog.getByLabel(/Revisé los datos personales/).check()
  await button('Guardar en mi perfil').click()
  await expect(start).toBeVisible()
  const initial = await data()
  await start.press('Enter')
  await expect(dialog).toContainText('Pregunta 1 de 2')
  await expect(dialog).toContainText('18 %')
  await expect(dialog).not.toContainText('Instituto Demo')
  await answer.fill('Coordiné campañas digitales.')
  await review.click()
  await expect(dialog.getByRole('alert')).toContainText('ya está')
  await answer.fill('Borrador temporal')
  await review.click()
  await expect(confirm).toBeVisible()
  expect(await data()).toEqual(initial)
  await page.keyboard.press('Escape')
  await start.click()
  await expect(answer).toHaveValue('')
  await answer.fill('Versión previa')
  await review.click()
  await button('Editar respuesta').click()
  await expect(answer).toHaveValue('Versión previa')
  await answer.fill(text)
  await review.click()
  await expect(dialog).toContainText(text)
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await confirm.press('Enter')
  await expect(dialog).toContainText('Pregunta 2 de 2')
  await expect(answer).toHaveValue('')
  await answer.fill('Descartar esto')
  await button('Omitir').click()
  await button('Listo').click()
  await page.reload()
  const saved = await data()
  expect(saved.profile.items).toHaveLength(3)
  const { interview, ...original } = saved.profile.items[0]
  expect(original).toEqual(initial.profile.items[0])
  expect(interview).toMatchObject({ text, source: 'Entrevista guiada', confirmed: true })
  expect(saved.profile.items.slice(1)).toEqual(initial.profile.items.slice(1))
  await button('Editar Analista').click()
  await expect(dialog).toContainText(interview!.question)
  await expect(dialog).toContainText(text)
  await dialog.getByLabel(/Quitar la respuesta/).check()
  await page.keyboard.press('Escape')
  await start.click()
  await expect(dialog).toContainText('Pregunta 1 de 1')
  await expect(dialog).toContainText('Instituto Demo')
  await answer.fill('Estudié pruebas A/B.')
  await review.click()
  await expect(dialog.getByRole('alert')).toContainText('práctica')
  await dialog.getByLabel('Tipo de práctica').selectOption('Solo teoría')
  await review.click()
  await confirm.click()
  await button('Listo').click()
  await expect(start).toHaveCount(0)
  await button('Ir a generar CV').click()
  await page.getByText('Ofertas de ejemplo', { exact: true }).click()
  await page.getByText('CRO Analyst').click()
  await button('Continuar').click()
  await button('Crear borrador local').click()
  const paper = page.locator('article')
  await expect(paper).toContainText('18 %')
  await expect(paper).toContainText(text)
  await expect(paper).toContainText('Solo teoría · Estudié pruebas A/B.')
  await expect(paper).not.toContainText('Entrevista guiada')
  await expect(paper).not.toContainText('Proyecto pendiente')
  const history = (await data()).records
  await page.goto('/#perfil')
  await button('Editar Analista').click()
  await dialog.getByLabel(/Quitar la respuesta/).check()
  await button('Guardar cambios').click()
  await expect(start).toBeVisible()
  expect((await data()).profile.items[0]).toEqual(original)
  expect((await data()).records).toEqual(history)
  expect(requests).toEqual([])
})
