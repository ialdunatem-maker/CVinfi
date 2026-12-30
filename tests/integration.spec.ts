import { test, expect } from '@playwright/test'
import { initial, storageKey } from '../src/domain/model'

test('Código Windows, prueba de conexión y análisis con perfil ficticio (Groq simulado)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const session = 'win_' + 'd'.repeat(64)
  let count = 0
  await page.route('**/api/groq/check', async (route) => {
    expect(route.request().postDataJSON()).toEqual({})
    expect(route.request().headers().authorization).toBe('Bearer 12345678')
    count++
    if (count === 1) return route.fulfill({ status: 429, json: { error: 'Espera un minuto.' } })
    await route.fulfill({ json: { session, model: 'openai/gpt-oss-120b', verified: true } })
  })
  await page.route('**/api/analyze', async (route) => {
    expect(route.request().headers().authorization).toBe('Bearer ' + session)
    expect(Object.keys(route.request().postDataJSON())).toEqual(['text'])
    await route.fulfill({
      json: {
        role: 'CRO Analyst',
        company: 'Kibernum',
        industry: '',
        objective: 'Análisis de embudos',
        requirements: [],
        technical: [],
        behavioral: [],
        keywords: ['conversión'],
        experience: '',
        tools: [],
        responsibilities: [],
      },
    })
  })
  await page.goto('/#configuracion')
  const code = page.getByLabel('Código temporal de CVinfi')
  const button = page.getByRole('button', { name: 'Probar y conectar' })
  await code.fill('gsk_fake_for_test')
  await expect(button).toBeDisabled()
  await code.fill('12345678')
  await button.click()
  await expect(page.getByRole('alert')).toContainText('Espera un minuto.')
  await expect(page.getByRole('link', { name: 'Configuración' })).toHaveText('Modo local')
  await code.fill('12345678')
  await button.click()
  await expect(page.getByRole('status')).toHaveText('Conexión verificada')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
  await page.getByRole('button', { name: 'Ir a generar CV' }).click()
  await page.getByText('Ofertas de ejemplo', { exact: true }).click()
  await page.getByText('CRO Analyst').click()
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByText('Opciones con IA', { exact: true }).click()
  await page.getByRole('button', { name: 'Analizar con Groq', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Análisis de embudos')
  await page.getByRole('dialog').getByRole('button', { name: 'Crear borrador local' }).click()
  await expect(page.locator('article')).toContainText('DATOS FICTICIOS')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(session)
  await page.reload()
  await expect(page.getByRole('link', { name: 'Configuración' })).toHaveText('Modo local')
})

test('Análisis simulado envía solo la oferta y excluye requisitos ajenos del CV', async ({ page }) => {
  const profile = {
    ...initial.profile,
    name: 'Usuario de prueba',
    email: 'privado@example.org',
    summary: 'Actualicé contenidos web.',
  }
  const data = { ...initial, profile }
  await page.addInitScript(({ key, data }) => localStorage.setItem(key, JSON.stringify(data)), {
    key: storageKey,
    data,
  })
  const description = 'Analista de pruebas con experiencia en Salesforce'
  const secret = 'token-personal-de-prueba-para-cvinfi'
  await page.route('**/api/groq/check', async (route) => {
    expect(route.request().postDataJSON()).toEqual({})
    expect(route.request().headers().authorization).toBe('Bearer ' + secret)
    await route.fulfill({ json: { verified: true, model: 'openai/gpt-oss-120b' } })
  })
  let payload: unknown
  await page.route('**/api/analyze', async (route) => {
    payload = route.request().postDataJSON()
    await route.fulfill({
      json: {
        role: 'Analista',
        company: 'Empresa demo',
        industry: '',
        objective: 'Verificar contenido',
        responsibilities: [],
        requirements: [{ name: 'Salesforce', priority: 'obligatorio', evidence: 'Salesforce' }],
        tools: ['Salesforce'],
        experience: '',
        technical: [],
        behavioral: [],
        keywords: ['Salesforce'],
      },
    })
  })
  await page.goto('/#configuracion')
  await page.getByRole('button', { name: 'Acceso avanzado con token' }).click()
  await page.getByLabel('Token de acceso a CVinfi').fill(secret)
  await page.getByRole('button', { name: 'Probar y conectar' }).click()
  await expect(page.getByRole('status')).toContainText('Conexión verificada')
  await page.getByRole('link', { name: 'Generar CV' }).click()
  await page.getByLabel('Descripción de la oferta').fill(description)
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.getByRole('button', { name: 'Crear borrador local', exact: true }).click()
  await expect(page.locator('article')).toContainText('Actualicé contenidos')
  expect(payload).toBeUndefined()
  await page.getByRole('link', { name: 'Volver a generación', exact: true }).click()
  await page.getByText('Crear otro CV para esta oferta', { exact: true }).click()
  await page.getByRole('button', { name: 'Analizar con Groq', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Salesforce')
  expect(payload).toEqual({ text: description })
  await page.getByRole('dialog').getByRole('button', { name: 'Crear borrador local' }).click()
  await expect(page.locator('article')).toContainText('Actualicé contenidos')
  await expect(page.locator('article')).not.toContainText('Salesforce')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(secret)
})
test('Importación de Lever simulada, elimina parámetros y no interpreta HTML', async ({ page }) => {
  const path = '/demo/00000000-0000-0000-0000-000000000001'
  await page.route('https://api.lever.co/**', async (route) => {
    expect(route.request().url()).toBe('https://api.lever.co/v0/postings' + path + '?mode=json')
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        text: 'Técnico de laboratorio',
        descriptionPlain: 'Se requiere experiencia en control de calidad.',
        lists: [{ text: 'Funciones', content: '<li>Registrar muestras</li>' }],
      },
    })
  })
  await page.goto('/')
  await page.getByText('Captura, enlace o datos del cargo').click()
  await page.getByRole('button', { name: 'Enlace', exact: true }).click()
  await page.getByLabel('Enlace público de la oferta').fill('https://jobs.lever.co' + path + '?demo=1')
  await page.getByRole('button', { name: 'Leer enlace' }).click()
  await expect(page.getByLabel('Descripción de la oferta')).toHaveValue(/Registrar muestras/)
})
