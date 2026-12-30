import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const baseURL = 'http://127.0.0.1:5173'
const channel = existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe')
  ? 'chrome'
  : undefined
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  timeout: 45000,
  workers: 1,
  use: { baseURL, channel, viewport: { width: 1366, height: 768 }, locale: 'es-CL' },
  webServer: { command: 'pnpm dev', url: baseURL, reuseExistingServer: true, timeout: 60000 },
})
