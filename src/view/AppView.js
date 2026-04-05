/**
 * AppView — orchestrates sub-views and renders the main layout.
 *
 * Listens for Controller → View events on `document` and updates the DOM.
 * Dispatches View → Controller events via CustomEvent on `document`.
 * All user-facing text is in Portuguese (Brazil).
 */

import { FilterView } from './FilterView.js';
import { ClientDetailView } from './ClientDetailView.js';
import {
  RISK_LABELS, CATEGORY_LABELS, CATEGORY_COLORS, formatClientName,
} from '../utils/formatters.js';

const RISK_CLASSES = { conservative: 'badge-green', moderate: 'badge-yellow', aggressive: 'badge-red' };
const GOAL_LABELS = { 'short-term': 'Curto prazo', 'medium-term': 'Médio prazo', 'long-term': 'Longo prazo' };

function formatBRL(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
}

export class AppView {
  /** @param {HTMLElement} root */
  constructor(root) {
    this.root = root || document.getElementById('app');
    this._buildLayout();
    this._initSubViews();
    this._bindControllerEvents();
    this._initTrainHelpPopover();
  }

  _buildLayout() {
    this.root.innerHTML = `
      <header class="app-header">
        <div class="header-content">
          <div>
            <h1>Advisor Insights</h1>
            <p class="subtitle">Motor de Suitability com IA — Monte Bravo</p>
          </div>
          <div class="header-actions">
            <div id="training-status">
              <span class="training-badge training-not-ready">🔴 Modelo não treinado — clique em Treinar para começar</span>
            </div>
            <button id="btn-train" class="btn btn-primary">Treinar Modelo</button>
            <div class="train-help-wrapper">
              <span class="train-help-icon" id="train-help-toggle" title="Ajuda sobre o treinamento">ⓘ</span>
              <div class="train-help-popover" id="train-help-popover">
                <h4>O que é "Treinar Modelo"?</h4>
                <p>O botão <strong>Treinar Modelo</strong> ensina a IA a reconhecer padrões nos perfis dos seus clientes.</p>
                <p><strong>Como funciona:</strong> A IA analisa os 500 clientes da base — perfil de risco, patrimônio, horizonte, objetivos, experiência — e aprende quais tipos de investimento são mais adequados para cada combinação de características.</p>
                <p><strong>Preciso clicar nesse botão?</strong> Sim, apenas uma vez ao abrir a aplicação. O treinamento leva alguns segundos e acontece automaticamente em segundo plano — você pode continuar usando os filtros enquanto ele roda.</p>
                <p><strong>E se eu não treinar?</strong> Você ainda pode filtrar e ver os perfis dos clientes. Mas as Recomendações da IA e a coluna de Similaridade só aparecem depois que o modelo estiver treinado.</p>
                <p><strong>Preciso retreinar?</strong> Não, a menos que novos clientes sejam adicionados à base ou os perfis sejam atualizados. Nesta versão, o treinamento é feito sobre os dados já carregados.</p>
                <div class="help-note">
                  O fluxo é simples: Abrir a aplicação → clicar "Treinar Modelo" uma vez → Usar os filtros para encontrar clientes → Clicar no cliente → ver as recomendações.
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <section id="filter-section" class="section-filters"></section>

      <div class="layout-container" id="layout-container">
        <section class="panel panel-left">
          <div id="results-table-container"></div>
        </section>
        <section class="panel panel-right hidden" id="detail-panel"></section>
      </div>

      <section class="section-simulation">
        <details id="simulation-collapse">
          <summary class="sim-toggle">Simular novo perfil</summary>
          <p class="sim-description">Preencha os campos abaixo para ver como a IA classificaria um cliente hipotético.</p>
          <div id="simulation-form"></div>
        </details>
      </section>

      <div id="error-banner" class="error-banner hidden"></div>
    `;
  }

  _initSubViews() {
    this.filterView = new FilterView(this.root.querySelector('#filter-section'));
    this.clientDetailView = new ClientDetailView(this.root.querySelector('#detail-panel'));
  }

  _initTrainHelpPopover() {
    const toggle = this.root.querySelector('#train-help-toggle');
    const popover = this.root.querySelector('#train-help-popover');

    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      popover.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
      if (!popover.contains(e.target) && e.target !== toggle) {
        popover.classList.remove('open');
      }
    });
  }

  _bindControllerEvents() {
    this.root.querySelector('#btn-train').addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('advisor:train-model', { detail: {} }));
    });

    document.addEventListener('advisor:profiles-loaded', (e) => {
      this._renderResultsTable(e.detail.profiles);
      this._renderSimulationForm();
    });

    document.addEventListener('advisor:filter-results-ready', (e) => {
      this._renderResultsTable(e.detail.profiles);
    });

    document.addEventListener('advisor:results-ready', (e) => {
      const { similarProfiles, recommendations, profile } = e.detail;
      this.clientDetailView.render(profile, recommendations, similarProfiles);
      // Add client-selected class to layout container
      const layout = this.root.querySelector('#layout-container');
      layout.classList.add('client-selected');
    });

    document.addEventListener('advisor:training-status', (e) => {
      this._renderTrainingStatus(e.detail);
    });

    document.addEventListener('advisor:error', (e) => {
      this._showError(e.detail.message);
    });
  }

  /**
   * Render the results table with filtered or full profiles.
   * @param {Object[]} profiles
   */
  _renderResultsTable(profiles) {
    const container = this.root.querySelector('#results-table-container');
    if (!profiles || profiles.length === 0) {
      container.innerHTML = '<p class="no-results">Nenhum cliente encontrado com os filtros aplicados.</p>';
      return;
    }

    const rows = profiles.map((p) => {
      const displayName = formatClientName(p);
      const riskLabel = RISK_LABELS[p.riskTolerance] || p.riskTolerance;
      const riskClass = RISK_CLASSES[p.riskTolerance] || '';
      const categories = (p.investmentCategories || []).map((c) => {
        const colors = CATEGORY_COLORS[c] || { bg: '#e3f2fd', color: '#1565c0' };
        const label = CATEGORY_LABELS[c] || c;
        return `<span class="tag" style="background:${colors.bg};color:${colors.color}">${label}</span>`;
      }).join(' ');

      return `
        <tr class="clickable-row" data-id="${p.id}">
          <td>${displayName}</td>
          <td><span class="badge badge-entity">${p.entityType}</span></td>
          <td><span class="badge ${riskClass}">${riskLabel}</span></td>
          <td>${formatBRL(p.netWorth)}</td>
          <td>${p.investmentHorizon} anos</td>
          <td class="categories-cell">${categories}</td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <table class="results-table">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Tipo</th>
            <th>Risco</th>
            <th>Patrimônio</th>
            <th>Horizonte</th>
            <th>Categorias</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="results-count">${profiles.length} cliente(s) encontrado(s)</p>
    `;

    container.querySelectorAll('.clickable-row').forEach((row) => {
      row.addEventListener('click', () => {
        document.dispatchEvent(new CustomEvent('advisor:client-selected', { detail: { profileId: row.dataset.id } }));
      });
    });
  }

  /**
   * Render training status badge.
   * @param {{status: string, progress?: number, error?: string, profileCount?: number}} state
   */
  _renderTrainingStatus(state) {
    const container = this.root.querySelector('#training-status');
    const { status, progress, error, profileCount } = state;

    if (status === 'training') {
      const pct = progress != null ? `${Math.round(progress)}%` : '';
      container.innerHTML = `
        <span class="training-badge training-active">🟡 Treinando... ${pct} concluído</span>
        <div class="progress-track"><div class="progress-fill" style="width:${progress || 0}%"></div></div>
      `;
    } else if (status === 'complete') {
      const countText = profileCount ? ` — ${profileCount} clientes carregados` : '';
      container.innerHTML = `<span class="training-badge training-done">🟢 Modelo pronto${countText}</span>`;
    } else if (status === 'error') {
      container.innerHTML = `<span class="training-badge training-error">Erro no treinamento: ${error}</span>`;
    } else {
      container.innerHTML = `<span class="training-badge training-not-ready">🔴 Modelo não treinado — clique em Treinar para começar</span>`;
    }
  }

  /**
   * Render the simulation form with all enriched profile fields.
   */
  _renderSimulationForm() {
    const container = this.root.querySelector('#simulation-form');

    container.innerHTML = `
      <form id="sim-form" class="sim-form">
        <div class="sim-grid">
          <label>Nome completo
            <input type="text" name="fullName" placeholder="Nome do cliente simulado">
          </label>
          <label>Idade
            <input type="number" name="age" min="18" max="80" placeholder="Ex: 35">
          </label>
          <label>Tipo de cliente
            <select name="entityType">
              <option value="PF">PF</option>
              <option value="PJ">PJ</option>
            </select>
          </label>
          <label>Tolerância ao risco
            <select name="riskTolerance">
              <option value="conservative">Conservador</option>
              <option value="moderate">Moderado</option>
              <option value="aggressive">Agressivo</option>
            </select>
          </label>
          <label>Score de risco (1–10)
            <input type="number" name="riskProfileScore" min="1" max="10" step="1" placeholder="1–10">
          </label>
          <label>Patrimônio (R$)
            <input type="number" name="netWorth" min="1" step="1000" placeholder="Ex: 500000" required>
          </label>
          <label>Renda anual (R$)
            <input type="number" name="income" min="1" step="1000" placeholder="Ex: 120000" required>
          </label>
          <label>Despesas mensais (R$)
            <input type="number" name="monthlyExpenses" min="1" step="100" placeholder="Ex: 5000">
          </label>
          <label>Horizonte de investimento (anos)
            <input type="number" name="investmentHorizon" min="1" max="30" step="1" placeholder="1–30" required>
          </label>
          <label>Status de emprego
            <select name="employmentStatus">
              <option value="employed">Empregado</option>
              <option value="self-employed">Autônomo</option>
              <option value="business-owner">Empresário</option>
              <option value="retired">Aposentado</option>
              <option value="unemployed">Desempregado</option>
            </select>
          </label>
          <label>Conhecimento financeiro
            <select name="financialKnowledgeLevel">
              <option value="basic">Básico</option>
              <option value="intermediate">Intermediário</option>
              <option value="advanced">Avançado</option>
            </select>
          </label>
          <label>Anos de experiência
            <input type="number" name="investmentExperienceYears" min="0" max="30" step="1" placeholder="0–30">
          </label>
          <label>Dependentes
            <input type="number" name="dependents" min="0" max="6" step="1" placeholder="0–6">
          </label>
          <label>Residência fiscal
            <select name="taxResidency">
              <option value="brazil">Brasil</option>
              <option value="abroad">Exterior</option>
            </select>
          </label>
          <label class="checkbox-inline">
            <input type="checkbox" name="hasEmergencyFund"> Tem reserva de emergência
          </label>
          <label class="checkbox-inline">
            <input type="checkbox" name="prefersSociallyResponsible"> Prefere investimentos ESG
          </label>
        </div>
        <fieldset>
          <legend>Objetivos</legend>
          <label class="checkbox-label"><input type="checkbox" name="objectives" value="growth"> Crescimento</label>
          <label class="checkbox-label"><input type="checkbox" name="objectives" value="income"> Renda</label>
          <label class="checkbox-label"><input type="checkbox" name="objectives" value="preservation"> Preservação</label>
          <label class="checkbox-label"><input type="checkbox" name="objectives" value="liquidity"> Liquidez</label>
        </fieldset>
        <button type="submit" class="btn btn-primary">Ver recomendações para este perfil</button>
      </form>
    `;

    container.querySelector('#sim-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const objectives = fd.getAll('objectives');
      const horizon = Number(fd.get('investmentHorizon'));

      const profile = {
        id: 'simulated',
        fullName: fd.get('fullName') || 'Cliente Simulado',
        age: Number(fd.get('age')) || 30,
        entityType: fd.get('entityType'),
        riskTolerance: fd.get('riskTolerance'),
        riskProfileScore: Number(fd.get('riskProfileScore')) || 5,
        netWorth: Number(fd.get('netWorth')),
        income: Number(fd.get('income')),
        monthlyExpenses: Number(fd.get('monthlyExpenses')) || 3000,
        investmentHorizon: horizon,
        investmentGoalPriority: horizon <= 3 ? 'short-term' : horizon <= 10 ? 'medium-term' : 'long-term',
        objectives,
        investmentCategories: [],
        employmentStatus: fd.get('employmentStatus'),
        financialKnowledgeLevel: fd.get('financialKnowledgeLevel'),
        investmentExperienceYears: Number(fd.get('investmentExperienceYears')) || 0,
        hasEmergencyFund: !!fd.get('hasEmergencyFund'),
        dependents: Number(fd.get('dependents')) || 0,
        taxResidency: fd.get('taxResidency'),
        prefersSociallyResponsible: !!fd.get('prefersSociallyResponsible'),
      };

      document.dispatchEvent(new CustomEvent('advisor:simulate-profile', { detail: { profile } }));
    });
  }

  _showError(message) {
    const banner = this.root.querySelector('#error-banner');
    banner.textContent = message;
    banner.classList.remove('hidden');
    setTimeout(() => banner.classList.add('hidden'), 6000);
  }
}
