import { readBackup } from '../src/domain/backup.ts'
import { initial } from '../src/domain/model.ts'
import { BodyTooLarge, error, json, readBody, sameOriginJson } from './http.ts'

type Statement = {
  bind(...values: (string | number)[]): Statement
  all<T>(): Promise<{ results: T[] }>
  run(): Promise<{ meta: { changes: number } }>
}

export type WorkspaceDB = {
  prepare(query: string): Statement
  batch(statements: Statement[]): Promise<{ meta: { changes: number } }[]>
}

const maxBody = 8 * 1024 * 1024
// Acota cada parte a menos del límite de una cadena en D1, incluso con texto Unicode.
const partLength = 250_000

export async function workspace(req: Request, db: WorkspaceDB, owner: string, astra: boolean) {
  if (req.method === 'GET') {
    const { results } = await db
      .prepare(
        'SELECT s.revision, p.content FROM cv_workspace s JOIN cv_workspace_part p' +
          ' ON s.owner = p.owner AND s.revision = p.revision WHERE s.owner = ? ORDER BY p.position',
      )
      .bind(owner)
      .all<{ revision: string; content: string }>()
    if (!results.length) return json({ revision: '', data: initial, astra })
    return json({
      revision: results[0].revision,
      data: readBackup(results.map(({ content }) => content).join('')),
      astra,
    })
  }
  if (req.method !== 'PUT') return error('Método inválido.', 405)
  if (!sameOriginJson(req)) return error('Origen o formato inválido.', 403)
  const expected = req.headers.get('if-match')
  if (!expected || !/^"(?:[0-9a-f-]{36})?"$/.test(expected))
    return error('Falta la versión del espacio de trabajo. Vuelve a abrir CVinfi.', 428)

  let content: string
  try {
    content = JSON.stringify(readBackup(await readBody(req, maxBody)))
  } catch (e) {
    if (e instanceof BodyTooLarge)
      return error('El espacio excede el tamaño admitido para guardar.', 413)
    return error('El espacio de trabajo no pudo validarse.', 400)
  }

  const previous = expected.slice(1, -1)
  const revision = crypto.randomUUID()
  const update = previous
    ? db
        .prepare('UPDATE cv_workspace SET revision = ? WHERE owner = ? AND revision = ?')
        .bind(revision, owner, previous)
    : db
        .prepare(
          'INSERT INTO cv_workspace (owner, revision) VALUES (?, ?) ON CONFLICT(owner) DO NOTHING',
        )
        .bind(owner, revision)
  const insert = db.prepare(
    'INSERT INTO cv_workspace_part (owner, revision, position, content)' +
      ' SELECT ?1, ?2, ?3, ?4 FROM cv_workspace WHERE owner = ?1 AND revision = ?2',
  )
  const parts: Statement[] = []
  for (let start = 0; start < content.length;) {
    let end = start + partLength
    const last = content.charCodeAt(end - 1)
    if (last >= 0xd800 && last <= 0xdbff) end--
    parts.push(insert.bind(owner, revision, parts.length, content.slice(start, end)))
    start = end
  }
  const cleanup = db
    .prepare(
      'DELETE FROM cv_workspace_part WHERE owner = ?1 AND revision <> ?2' +
        ' AND EXISTS (SELECT 1 FROM cv_workspace WHERE owner = ?1 AND revision = ?2)',
    )
    .bind(owner, revision)
  const [saved] = await db.batch([update, ...parts, cleanup])
  if (!saved.meta.changes) return error('Los datos cambiaron desde otro dispositivo.', 409)
  return json({ revision })
}
