/**
 * ClientDetailView — renders the full client profile detail panel
 * with AI recommendations and similar clients.
 *
 * All user-facing labels are in Portuguese (Brazil).
 */

import {
  RISK_LABELS, OBJECTIVE_LABELS, KNOWLEDGE_LABELS,
  CATEGORY_LABELS, CATEGORY_COLORS,
  formatClientName, getEmploymentLabel,
} from '../utils/formatters.js';

const AI_DISCLAIMER = 'Sugestões geradas por IA. Não substituem a análise do assessor.';

const RISK_CLASSES = { conservative: 'badge-green', moderate: 'badge-yellow', aggressive: 'badge-red' };
const GOAL_LABELS = { 'short-term': 'Curto prazo', 'medium-term': 'Médio prazo', 'long-term': 'Longo prazo' };

function formatBRL(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
}

export class ClientDetailView {
  /** @param {HTMLElement} container */
  constructor(container) {
    this.container = container;
  }

  /**
   * Render full profile details, AI recommendations, and similar clients.
   * @param {Object} profile
   * @param {{category: string, confidence: number}[]} recommendations
   * @param {{profile: Object, score: number}[]} similarProfiles
   */
  render(profile, recommendations, similarProfiles) {
    this.container.classList.remove('hidden');

    const displayName = formatClientName(profile);
    const riskLabel = RISK_LABELS[profile.riskTolerance] || profile.riskTolerance;
    const riskClass = RISK_CLASSES[profile.riskTolerance] || '';
    const goalLabel = GOAL_LABELS[profile.investmentGoalPriority] || profile.investmentGoalPriority;
    const employment = getEmploymentLabel(profile);
    const knowledgeLabel = KNOWLEDGE_LABELS[profile.financialKnowledgeLevel] || profile.financialKnowledgeLevel;
    const categories = (profile.investmentCategories || []).map((c) => CATEGORY_LABELS[c] || c).join(', ');
    const objectives = (profile.objectives || []).map((o) => OBJECTIVE_LABELS[o] || o).join(', ');

    const profileHTML = `
      <div class="detail-section">
        <h3>Perfil do Cliente</h3>
        <table class="details-table">
          <tr><th>Nome</th><td>${displayName}</td></tr>
          <tr><th>Idade</th><td>${profile.age ?? '—'} anos</td></tr>
          <tr><th>Tipo</th><td><span class="badge badge-entity">${profile.entityType}</span></td></tr>
          <tr><th>Risco</th><td><span class="badge ${riskClass}">${riskLabel}</span> (Score: ${profile.riskProfileScore ?? '—'})</td></tr>
          <tr><th>Patrimônio</th><td>${formatBRL(profile.netWorth)}</td></tr>
          <tr><th>Renda anual</th><td>${formatBRL(profile.income)}</td></tr>
          <tr><th>Despesas mensais</th><td>${formatBRL(profile.monthlyExpenses ?? 0)}</td></tr>
          <tr><th>Dependentes</th><td>${profile.dependents ?? '—'}</td></tr>
          <tr><th>Horizonte</th><td>${profile.investmentHorizon} anos — ${goalLabel}</td></tr>
          <tr><th>${employment.label}</th><td>${employment.value}</td></tr>
          <tr><th>Conhecimento financeiro</th><td>${knowledgeLabel}</td></tr>
          <tr><th>Experiência (anos)</th><td>${profile.investmentExperienceYears ?? '—'}</td></tr>
          <tr><th>Reserva de emergência</th><td>${profile.hasEmergencyFund ? 'Sim' : 'Não'}</td></tr>
          <tr><th>Prefere ESG</th><td>${profile.prefersSociallyResponsible ? 'Sim' : 'Não'}</td></tr>
          <tr><th>Residência fiscal</th><td>${profile.taxResidency === 'brazil' ? 'Brasil' : 'Exterior'}</td></tr>
          <tr><th>Objetivos</th><td>${objectives}</td></tr>
          <tr><th>Categorias atuais</th><td>${categories}</td></tr>
        </table>
      </div>
    `;

    let recsHTML = '';
    if (recommendations && recommendations.length > 0) {
      const bars = recommendations.map((r) => `
        <div class="confidence-row">
          <span class="confidence-category">${CATEGORY_LABELS[r.category] || r.category}</span>
          <div class="confidence-bar"><div class="confidence-fill" style="width:${(r.confidence * 100).toFixed(1)}%"></div></div>
          <span class="confidence-label">${(r.confidence * 100).toFixed(1)}%</span>
        </div>
      `).join('');

      recsHTML = `
        <div class="detail-section">
          <h3>Recomendações da IA para este perfil</h3>
          ${bars}
          <p class="disclaimer">${AI_DISCLAIMER}</p>
        </div>
      `;
    }

    let similarHTML = '';
    if (similarProfiles && similarProfiles.length > 0) {
      const rows = similarProfiles.map((sp) => {
        const simName = sp.profile ? formatClientName(sp.profile) : '—';
        return `
          <tr>
            <td>${simName}</td>
            <td><span class="badge ${RISK_CLASSES[sp.profile?.riskTolerance] || ''}">${RISK_LABELS[sp.profile?.riskTolerance] || '—'}</span></td>
            <td>${(sp.score * 100).toFixed(1)}%</td>
          </tr>
        `;
      }).join('');

      similarHTML = `
        <div class="detail-section">
          <h3>Clientes similares</h3>
          <table class="results-table">
            <thead><tr><th>Nome</th><th>Risco</th><th>Similaridade</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    this.container.innerHTML = `
      <div class="detail-panel-content">
        <div class="detail-left">${profileHTML}</div>
        <div class="detail-right">${recsHTML}${similarHTML}</div>
      </div>
    `;
  }

  hide() {
    this.container.classList.add('hidden');
    this.container.innerHTML = '';
  }
}
