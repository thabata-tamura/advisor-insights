/**
 * Shared formatting utilities for client display.
 * All user-facing labels in Portuguese (Brazil).
 */

export const RISK_LABELS = {
  conservative: 'Conservador',
  moderate: 'Moderado',
  aggressive: 'Agressivo',
};

export const OBJECTIVE_LABELS = {
  income: 'Renda',
  growth: 'Crescimento',
  preservation: 'Preservação',
  liquidity: 'Liquidez',
};

export const KNOWLEDGE_LABELS = {
  basic: 'Básico',
  intermediate: 'Intermediário',
  advanced: 'Avançado',
};

// Labels for PF clients (individuals)
export const EMPLOYMENT_LABELS_PF = {
  employed: 'Empregado CLT',
  'self-employed': 'Autônomo / Freelancer',
  'business-owner': 'Sócio / Empresário',
  retired: 'Aposentado',
  unemployed: 'Sem vínculo empregatício',
};

// Labels for PJ clients (companies)
export const EMPLOYMENT_LABELS_PJ = {
  employed: 'Empresa contratada (PJ CLT)',
  'self-employed': 'MEI / Microempreendedor Individual',
  'business-owner': 'Empresa própria (ME / LTDA)',
  retired: 'Empresa inativa',
  unemployed: 'Empresa sem faturamento ativo',
};

export const CATEGORY_LABELS = {
  'fixed-income': 'Renda Fixa',
  treasury: 'Tesouro',
  'private-credit': 'Crédito Privado',
  equities: 'Ações',
  'multimarket-funds': 'Fundos Multimercado',
  'real-estate': 'Fundos Imobiliários',
};

export const CATEGORY_COLORS = {
  'fixed-income':       { bg: '#e8f5e9', color: '#2e7d32' },
  'treasury':           { bg: '#e3f2fd', color: '#1565c0' },
  'private-credit':     { bg: '#fff8e1', color: '#f57f17' },
  'equities':           { bg: '#fce4ec', color: '#c62828' },
  'multimarket-funds':  { bg: '#f3e5f5', color: '#6a1b9a' },
  'real-estate':        { bg: '#e0f2f1', color: '#00695c' },
};

/**
 * formatClientName
 * Returns the display name for a client.
 * For PJ clients, appends a legal entity suffix based on employmentStatus.
 * @param {Object} profile
 * @returns {string} Formatted display name
 */
export function formatClientName(profile) {
  const name = profile.fullName || profile.id;
  if (profile.entityType !== 'PJ') return name;

  switch (profile.employmentStatus) {
    case 'self-employed':
      return `${name} MEI`;
    case 'business-owner': {
      const numId = parseInt((profile.id || '').replace('client-', ''), 10) || 0;
      return numId % 2 === 0 ? `${name} LTDA` : `${name} ME`;
    }
    case 'employed':
      return `${name} S/A`;
    default:
      return name;
  }
}

/**
 * getEmploymentLabel
 * Returns the correct field label and value for employment/entity status,
 * depending on whether the client is PF (individual) or PJ (company).
 * @param {Object} profile
 * @returns {{ label: string, value: string }}
 */
export function getEmploymentLabel(profile) {
  if (profile.entityType === 'PJ') {
    return {
      label: 'Natureza jurídica',
      value: EMPLOYMENT_LABELS_PJ[profile.employmentStatus] ?? profile.employmentStatus,
    };
  }
  return {
    label: 'Status de emprego',
    value: EMPLOYMENT_LABELS_PF[profile.employmentStatus] ?? profile.employmentStatus,
  };
}
