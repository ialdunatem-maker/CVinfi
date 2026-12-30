// Servidor y asistente de Windows. Nunca importar desde src/.
import { spawnSync, execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { randomInt, randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export function files(astra = false) {
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA || !process.env.SystemRoot)
    throw Error('Se requiere Windows.')
  const dir = join(process.env.LOCALAPPDATA, 'CVinfi')
  return {
    dir,
    key: join(dir, astra ? 'openai.dpapi' : 'groq.dpapi'),
    pin: join(dir, astra ? 'acceso-astra.json' : 'acceso.json'),
    shell: join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
  }
}
const flags = ['-NoLogo', '-NoProfile']
const init =
  "$ErrorActionPreference='Stop'; Import-Module (Join-Path $PSHOME 'Modules\\Microsoft.PowerShell.Security\\Microsoft.PowerShell.Security.psd1')"
const promptKey = [
  init,
  "$s=Read-Host 'Pega tu clave de Groq (entrada oculta) y presiona Enter' -AsSecureString",
  'if ($s.Length -lt 24 -or $s.Length -gt 512) {exit 2}',
  "$clear=[System.Net.NetworkCredential]::new('', $s).Password",
  "if ($clear -cnotmatch '^gsk_[a-zA-Z0-9_-]+$') {exit 2}",
  '$clear=$null',
  '$s | ConvertFrom-SecureString | Set-Content -LiteralPath $env:CVINFI_NEW_KEY -Encoding ascii',
  '$s.Dispose()',
].join('; ')

export function unlock(astra = false): Promise<string> {
  const { shell, key } = files(astra)
  // The child receives a file path, never the password on its command line.
  const read =
    init +
    "; $s=Get-Content -LiteralPath $env:CVINFI_KEY_FILE | ConvertTo-SecureString; [Console]::Out.Write([System.Net.NetworkCredential]::new('', $s).Password); $s.Dispose()"
  return new Promise((resolve, reject) => {
    execFile(
      shell,
      [...flags, '-NonInteractive', '-Command', read],
      {
        windowsHide: true,
        timeout: 8000,
        maxBuffer: 4096,
        env: { ...process.env, CVINFI_KEY_FILE: key },
      },
      (err, keyValue) => {
        if (
          err ||
          !(astra ? /^sk-[a-zA-Z0-9_-]{21,509}$/ : /^gsk_[a-zA-Z0-9_-]{20,508}$/).test(keyValue)
        )
          return reject(Error('No se pudo abrir la clave de Windows.'))
        resolve(keyValue)
      },
    )
  })
}

function configure(action: string, astra: boolean) {
  const { dir, shell, key, pin } = files(astra)
  if (action === 'remove') {
    for (const file of [pin, key]) if (existsSync(file)) unlinkSync(file)
    console.log(
      astra
        ? 'Copia local eliminada. Revoca la clave en https://platform.openai.com/api-keys'
        : 'Copia local eliminada. Para revocar la clave entra en https://console.groq.com/keys',
    )
    return
  }
  mkdirSync(dir, { recursive: true })
  if (action === 'replace' || !existsSync(key)) {
    const tmp = join(dir, randomBytes(16).toString('hex') + '.tmp')
    try {
      const ps = spawnSync(
        shell,
        [
          ...flags,
          '-Command',
          astra ? promptKey.replace('Groq', 'OpenAI').replace('^gsk_', '^sk-') : promptKey,
        ],
        {
          stdio: 'inherit',
          env: { ...process.env, CVINFI_NEW_KEY: tmp },
        },
      )
      if (ps.status !== 0 || !existsSync(tmp)) {
        console.log(
          'No se guardo la clave. Revisa que hayas copiado la clave completa del proveedor, sin espacios.',
        )
        process.exitCode = 1
        return
      }
      renameSync(tmp, key)
      console.log(
        'Clave cifrada para tu usuario de Windows. Copia otro texto y, si usas historial, elimina la clave con Windows + V.',
      )
    } finally {
      if (existsSync(tmp)) unlinkSync(tmp)
    }
  }
  const code = String(randomInt(10000000, 100000000))
  writeFileSync(pin, JSON.stringify({ code, expires: Date.now() + 600000 }))
  console.log('\nCodigo temporal de CVinfi:  ' + code + '\n')
  console.log(
    astra
      ? 'Escribelo en Configuracion y pulsa Conectar Astra.'
      : 'Escribelo en Configuracion y pulsa "Probar y conectar".',
  )
  console.log('Dura 10 minutos. No compartas el codigo ni una captura de esta ventana.')
}

export function consumePin(code: string, astra = false) {
  const { pin } = files(astra)
  if (!/^\d{8}$/.test(code) || !existsSync(pin)) return false
  const saved = JSON.parse(readFileSync(pin, 'utf8'))
  if (typeof saved.expires !== 'number' || saved.expires < Date.now() || saved.code !== code)
    return false
  unlinkSync(pin)
  return true
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    configure(process.argv[2], process.argv[3] === 'astra')
  } catch {
    console.error(
      'No se pudo configurar la clave. Comprueba que Windows permita guardar datos de tu usuario.',
    )
    process.exitCode = 1
  }
}
