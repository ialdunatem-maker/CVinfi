import { createRemoteJWKSet, jwtVerify } from 'jose'

export type AccessSettings = {
  CVINFI_ACCESS_TEAM?: string
  CVINFI_ACCESS_AUD?: string
  CVINFI_OWNER_EMAIL?: string
}

const keys = new Map<string, ReturnType<typeof createRemoteJWKSet>>()

export async function accessOwner(req: Request, env: AccessSettings) {
  const team = env.CVINFI_ACCESS_TEAM
  const audience = env.CVINFI_ACCESS_AUD
  const owner = env.CVINFI_OWNER_EMAIL?.trim().toLowerCase()
  const token = req.headers.get('Cf-Access-Jwt-Assertion')
  if (!team || !/^[a-z0-9][a-z0-9-]{0,62}$/i.test(team) || !audience || !owner || !token) return
  const issuer = 'https://' + team + '.cloudflareaccess.com'
  let key = keys.get(issuer)
  if (!key) {
    key = createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs'))
    keys.set(issuer, key)
  }
  try {
    const { payload } = await jwtVerify(token, key, {
      issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'iat', 'sub', 'email'],
    })
    if (typeof payload.email === 'string' && payload.email.toLowerCase() === owner) return owner
  } catch {
    // Una sesión que no se puede verificar queda fuera del área privada.
  }
}
