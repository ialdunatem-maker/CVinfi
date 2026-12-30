import { expect, it } from 'vitest'
import { sampleProfile } from '../src/domain/examples'
import { blankOffer, groups, newItem, sectionSchema } from '../src/domain/model'
import { compose } from '../src/domain/resume'
import { candidates, verifyWriting, writingContext, writingInput } from '../src/domain/writing'
import { applyChanges, changesFor } from '../src/domain/adapt'
import { auditBlocks } from '../src/domain/semantic'
import { leadFormat } from '../worker/lead'

function setup() {
  const profile = sampleProfile()
  const job = profile.items[0]
  job.interview = {
    text: 'Respuesta privada.',
    source: 'Entrevista guiada',
    reference: 'Referencia privada',
    question: 'Pregunta privada',
    confirmed: true,
    practice: 'Profesional',
  }
  job.evidence = 'Evidencia privada'
  const study = {
    ...newItem(groups[1]),
    title: 'Taller de SEO y gestión web',
    detail: 'Estudié medición de campañas, SEO, gestión web y GA4.',
    confirmed: true,
  }
  profile.items = [study, job]
  const offer = { ...blankOffer, text: 'Se requiere SEO, GA4 y gestión web. Medición de campañas.' }
  const base = compose(profile, offer)
  const entries = candidates(profile, base, offer.text)
  const request = writingInput.parse({ text: offer.text, jobs: entries.map((e) => e.job) })
  const context = writingContext(request)
  const format = leadFormat(context.lead!, request.jobs)
  const raw = {
    summary: 'Tengo experiencia en SEO y gestión web.',
    details: {
      E1: 'Trabajé en SEO y gestión web. Coordiné campañas digitales y contenidos para el sitio web.',
      E2: study.detail,
    },
  }
  const draft = verifyWriting(format.read(raw), request)
  const changes = changesFor(profile, base, entries, draft)
  return { job, study, profile, offer, base, entries, request, context, format, raw, draft, changes }
}

it('prioriza un empleo pertinente frente a un taller con más términos y conserva ambas fuentes', () => {
  const { job, study, base, entries, context, format, raw } = setup()
  expect(base[1].source).toBe(job.id)
  expect(entries[0].source).toBe(job.id)
  expect(base[2].source).toBe(study.id)
  expect(context).toMatchObject({
    lead: 'E1',
    topic: 'Realicé tareas de SEO y gestión web.',
    subject: 'SEO y gestión web',
  })
  expect(JSON.stringify(context)).not.toMatch(/privada|18 %|Estudio Ejemplo|Alex Demo/i)
  expect(() => format.read({ ...raw, details: { E1: raw.details.E1 } })).toThrow()
  expect(() => format.read({ ...raw, details: { ...raw.details, E3: 'texto' } })).toThrow()
})

it('permite dos funciones completas de la misma ficha y conserva el logro local', () => {
  const { format, raw, request, base, profile, entries } = setup()
  const text =
    'Profesional con experiencia en SEO y gestión web, coordinación de campañas digitales y contenidos para el sitio web.'
  const draft = verifyWriting(format.read({ ...raw, summary: text }), request)
  const changes = changesFor(profile, base, entries, draft)
  const doc = applyChanges(base, changes, { company: 'Tienda Demo', promote: true, compact: true })
  expect(doc[1].heading).toBe('Perfil profesional · Tienda Demo')
  expect(doc[1].body).toBe(
    text + ' Como asistente de marketing, aumenté el tráfico orgánico en un 18 %.',
  )
  expect(doc[2].body).toContain('Coordiné campañas')
  expect(doc[2].body).not.toContain('Trabajé en SEO')
  expect(auditBlocks(doc)[0].claim).toBe(text)
})

it('impide mezclar tareas en el resumen, subir el nivel, cambiar verbos o perder funciones', () => {
  const { raw, format, request } = setup()
  for (const summary of [
    'Tengo experiencia en campañas digitales SEO.',
    'Tengo experiencia avanzada en SEO.',
    'Mi experiencia combina SEO y gestión web con Excel avanzado.',
    'Profesional con experiencia en SEO y gestión web y en pruebas A/B.',
    'Experiencia en SEO y gestión web con GA4.',
    'Experiencia en SEO y Salesforce.',
  ]) {
    expect(() => verifyWriting(format.read({ ...raw, summary }), request)).toThrow()
  }
  for (const E1 of [
    'Trabajé en SEO y gestión web.',
    raw.details.E1.replace('Coordiné', 'Lideré'),
    raw.details.E1 + ' Aumenté ventas en 50 %.',
    raw.details.E1 + ' Reduje el tiempo de reporte en un 30 %.',
    'Coordiné SEO y gestión web. Trabajé en campañas digitales y contenidos para el sitio web.',
  ]) {
    expect(() =>
      verifyWriting(format.read({ ...raw, details: { ...raw.details, E1 } }), request),
    ).toThrow()
  }
})

it('solo mueve la cifra y compacta con aprobación, conserva el perfil y deja la auditoría sin datos locales', () => {
  const { base, job, profile, changes } = setup()
  const snapshot = structuredClone(profile)
  const normal = applyChanges(base, changes)
  expect(normal[1].body).not.toContain('18 %')
  expect(normal[2].body).toContain('Trabajé en SEO')
  expect(normal[2].body).toContain(job.achievements)
  const opts = { compact: true, promote: true }
  const partial = applyChanges(base, [changes[1]], opts)
  expect(partial[1].body).toContain('Trabajé en SEO')
  expect(partial[1].body).toContain(job.achievements)
  const doc = sectionSchema.array().parse(applyChanges(base, changes, opts))
  expect(doc[1]).toMatchObject({ source: job.id, localAchievement: job.achievements })
  expect(doc[1].body).toContain('gestión web. Aumenté el tráfico orgánico en un 18 %.')
  expect(doc[2].body).not.toMatch(/Trabajé en SEO|18 %/)
  expect(doc[2].body).toContain('Respuesta privada.')
  expect(doc[2].body).toContain('GA4')
  expect(doc[2].body).toContain('Coordiné campañas')
  expect(
    doc
      .map((s) => s.body)
      .join(' ')
      .match(/18 %/g),
  ).toHaveLength(1)
  expect(auditBlocks(doc)).toHaveLength(2)
  expect(JSON.stringify(auditBlocks(doc))).not.toMatch(/18 %|privada/i)
  expect(profile).toEqual(snapshot)
})

it('protege logros ya presentes y evita quitar una oración con un matiz adicional', () => {
  const { profile, job, offer, entries, draft } = setup()
  profile.summary = job.achievements
  job.detail = job.detail.replace('SEO', 'SEO local')
  const base = compose(profile, offer)
  const [summary, detail] = changesFor(profile, base, entries, {
    ...draft,
    experiences: [
      {
        ref: 'E1',
        text: 'Trabajé en SEO local y gestión web. Coordiné campañas digitales y contenidos para el sitio web.',
      },
    ],
  })
  expect(summary.highlight).toBeUndefined()
  expect(detail.compact).toBeUndefined()
})

it('acepta equivalencias acotadas en conversión y conserva la relación entre análisis y usuarios', () => {
  const profile = sampleProfile()
  const offer = {
    ...blankOffer,
    text: 'Cargo: Analista de conversión. Analizar embudos de conversión y comportamiento de usuarios.',
  }
  const base = compose(profile, offer)
  const entries = candidates(profile, base, offer.text)
  const request = { text: offer.text, jobs: [entries[0].job] }
  const draft = verifyWriting(
    {
      summary: {
        ref: 'E1',
        text: 'Tengo experiencia en análisis del comportamiento de usuarios y los embudos de conversión.',
      },
      experiences: [
        {
          ref: 'E1',
          text: 'Analicé el comportamiento de usuarios y los embudos de conversión. Elaboré recomendaciones a partir de métricas de analítica digital.',
        },
      ],
    },
    request,
  )
  const changes = changesFor(profile, base, entries, draft)
  const doc = applyChanges(base, changes, { compact: true, promote: true })
  expect(doc[1].body).toContain('Automaticé 4 informes mensuales.')
  expect(doc[2].body).toContain('Elaboré recomendaciones a partir de métricas')
  expect(doc[2].body).not.toContain('Analicé')
})
