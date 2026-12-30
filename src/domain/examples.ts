import { blankOffer, emptyProfile, groups, newItem, type Offer, type Profile } from './model'

// Synthetic examples based on the brief. They never populate the personal profile.
export const examples: Offer[] = [
  {
    ...blankOffer,
    example: true,
    company: 'Southern Technology Group',
    role: 'Analista de Marketing Digital',
    text: 'Cargo: Analista de Marketing Digital\nEmpresa: Southern Technology Group\n\nBuscamos a quien gestione campañas digitales y contenidos para fortalecer nuestra presencia web. Se requiere experiencia en SEO, GA4 y gestión web. Se valorará conocimiento de Salesforce.',
  },
  {
    ...blankOffer,
    example: true,
    company: 'Kibernum',
    role: 'CRO Analyst',
    text: 'Cargo: CRO Analyst\nEmpresa: Kibernum\n\nAnalizar el comportamiento de usuarios y los embudos de conversión. Interpretar métricas de analítica digital y elaborar recomendaciones. Deseable manejo de Google Tag Manager y pruebas A/B.',
  },
]
export function sampleProfile(): Profile {
  const base = { ...newItem(groups[0]), organization: 'Estudio Ejemplo', confirmed: true }
  return {
    ...emptyProfile,
    name: 'Alex Demo',
    headline: 'Profesional de marketing y analítica digital',
    email: 'alex@example.com',
    city: 'Santiago, Chile',
    items: [
      {
        ...base,
        title: 'Asistente de marketing',
        start: '2022-01',
        end: '2023-12',
        detail:
          'Coordiné campañas digitales y contenidos para el sitio web. Realicé tareas de SEO y gestión web.',
        tools: 'GA4',
        achievements: 'Aumenté el tráfico orgánico en un 18 %.',
      },
      {
        ...base,
        id: crypto.randomUUID(),
        title: 'Analista digital',
        start: '2024-01',
        current: true,
        detail:
          'Analicé el comportamiento de usuarios y los embudos de conversión. Preparé recomendaciones basadas en métricas de analítica digital.',
        tools: 'Looker Studio',
        achievements: 'Automaticé 4 informes mensuales.',
      },
      {
        ...newItem(groups[1]),
        title: 'Administración de Empresas',
        organization: 'Instituto Ejemplo',
        end: '2021-12',
        confirmed: true,
      },
    ],
  }
}
