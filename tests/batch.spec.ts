import { test, expect } from '@playwright/test'
import { initial, newItem, groups, storageKey } from '../src/domain/model'
test('105 pendientes en móvil · filtros, práctica, confirmación por página y deshacer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const items = Array.from({ length: 105 }, (_, k) => ({
    ...newItem(groups[2]),
    title: 'Técnica ' + k,
    practice: k === 0 ? ('Por confirmar' as const) : ('Durante estudios' as const),
    evidence: 'Ejercicio ficticio ' + k,
    detail: 'Descripción de ejemplo',
  }))
  items[2].title = items[1].title
  const data = { ...initial, profile: { ...initial.profile, items } }
  await page.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data))
    },
    { key: storageKey, data },
  )
  let requests = 0
  await page.route('**/api/**', (r) => {
    requests++
    return r.abort()
  })
  await page.goto('/#perfil')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Revisar pendientes (105)').click()
  const modal = page.getByRole('dialog')
  await expect(modal.getByRole('status')).toContainText('1–10 de 105')
  await button('Marcar sin alertas de esta página (7)').click()
  await expect(modal.getByLabel('Incluir · Técnica 0', { exact: true })).toBeDisabled()
  await expect(modal.getByLabel(/Es una ficha distinta/).first()).not.toBeChecked()
  await button('Siguiente').click()
  await expect(modal.getByRole('status')).toContainText('11–20')
  await modal.getByLabel('Buscar en pendientes').fill('tecnica 0')
  await modal.getByText('Editar esta ficha').click()
  await modal.getByLabel('Experiencia práctica').selectOption('Solo teoría')
  await modal.getByLabel('Incluir · Técnica 0', { exact: true }).check()
  await modal.getByLabel('Descripción').fill('Fundamentos del curso')
  await expect(modal.getByLabel('Incluir · Técnica 0', { exact: true })).not.toBeChecked()
  await modal.getByLabel('Incluir · Técnica 0', { exact: true }).check()
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await button('Revisar selección (8)').click()
  await expect(button('Confirmar y guardar (8)')).toBeDisabled()
  await modal.getByLabel(/Confirmo la veracidad/).check()
  await button('Confirmar y guardar (8)').click()
  await expect(button('Revisar pendientes (97)')).toBeVisible()
  await button('Deshacer último lote').click()
  await expect(button('Revisar pendientes (105)')).toBeVisible()
  await page.reload()
  await expect(button('Revisar pendientes (105)')).toBeVisible()
  expect(requests).toBe(0)
})
