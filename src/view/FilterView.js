/**
 * FilterView — renders the filter bar and dispatches filter state changes.
 *
 * Dispatches advisor:filters-changed on any filter change (debounced for text search).
 * All user-facing labels are in Portuguese (Brazil).
 */

const CATEGORY_OPTIONS = [
  { value: 'fixed-income', label: 'Renda Fixa' },
  { value: 'treasury', label: 'Tesouro' },
  { value: 'private-credit', label: 'Crédito Privado' },
  { value: 'equities', label: 'Ações' },
  { value: 'multimarket-funds', label: 'Fundos Multimercado' },
  { value: 'real-estate', label: 'Fundos Imobiliários' },
];

export class FilterView {
  /** @param {HTMLElement} container */
  constructor(container) {
    this.container = container;
    this._debounceTimer = null;
    this._selectedCategories = new Set();
    this._render();
    this._bindEvents();
  }

  _render() {
    const checkboxItems = CATEGORY_OPTIONS.map((opt) =>
      `<div class="custom-dropdown-item" data-value="${opt.value}">
        <input type="checkbox" value="${opt.value}" id="cat-${opt.value}">
        <label for="cat-${opt.value}">${opt.label}</label>
      </div>`
    ).join('');

    this.container.innerHTML = `
      <div class="filter-bar">
        <div class="filter-group">
          <label for="filter-search">Busca</label>
          <input type="text" id="filter-search" placeholder="Buscar cliente por nome ou ID" autocomplete="off">
        </div>

        <div class="filter-group">
          <label>Tolerância ao risco</label>
          <div class="filter-checkboxes" id="filter-risk">
            <label class="checkbox-label"><input type="checkbox" name="risk" value="conservative"> Conservador</label>
            <label class="checkbox-label"><input type="checkbox" name="risk" value="moderate"> Moderado</label>
            <label class="checkbox-label"><input type="checkbox" name="risk" value="aggressive"> Agressivo</label>
          </div>
        </div>

        <div class="filter-group">
          <label>Tipo de investimento</label>
          <div class="custom-dropdown" id="category-dropdown">
            <div class="custom-dropdown-toggle" id="category-toggle">
              <span id="category-toggle-text">Todos</span>
              <span>▾</span>
            </div>
            <div class="custom-dropdown-menu" id="category-menu">
              ${checkboxItems}
            </div>
          </div>
        </div>

        <div class="filter-group">
          <label for="filter-horizon">Horizonte mínimo (anos)</label>
          <input type="number" id="filter-horizon" min="1" max="30" step="1" placeholder="1">
        </div>

        <div class="filter-group">
          <label>Tipo de cliente</label>
          <div class="filter-radios" id="filter-entity">
            <label class="radio-label"><input type="radio" name="entityType" value="all" checked> Todos</label>
            <label class="radio-label"><input type="radio" name="entityType" value="PF"> PF</label>
            <label class="radio-label"><input type="radio" name="entityType" value="PJ"> PJ</label>
          </div>
        </div>

        <div class="filter-group">
          <label for="filter-objective">Objetivo principal</label>
          <select id="filter-objective">
            <option value="all">Todos os objetivos</option>
            <option value="growth">Crescimento</option>
            <option value="income">Renda</option>
            <option value="preservation">Preservação</option>
            <option value="liquidity">Liquidez</option>
          </select>
        </div>

        <div class="filter-group filter-actions">
          <button id="btn-clear-filters" class="btn btn-secondary" type="button">Limpar filtros</button>
        </div>
      </div>
    `;
  }

  _bindEvents() {
    const searchInput = this.container.querySelector('#filter-search');
    const riskCheckboxes = this.container.querySelectorAll('#filter-risk input');
    const horizonInput = this.container.querySelector('#filter-horizon');
    const entityRadios = this.container.querySelectorAll('#filter-entity input');
    const objectiveSelect = this.container.querySelector('#filter-objective');
    const clearBtn = this.container.querySelector('#btn-clear-filters');

    // Debounced text search
    searchInput.addEventListener('input', () => {
      clearTimeout(this._debounceTimer);
      this._debounceTimer = setTimeout(() => this._dispatchFilters(), 300);
    });

    // Immediate dispatch for other controls
    riskCheckboxes.forEach((cb) => cb.addEventListener('change', () => this._dispatchFilters()));
    horizonInput.addEventListener('input', () => this._dispatchFilters());
    entityRadios.forEach((r) => r.addEventListener('change', () => this._dispatchFilters()));
    objectiveSelect.addEventListener('change', () => this._dispatchFilters());
    clearBtn.addEventListener('click', () => this._clearFilters());

    // Custom dropdown behavior
    this._bindCategoryDropdown();
  }

  /**
   * renderInvestmentCategoryDropdown
   * Binds the custom checkbox dropdown for investment category filtering.
   * Replaces the native <select multiple> element.
   */
  _bindCategoryDropdown() {
    const toggle = this.container.querySelector('#category-toggle');
    const menu = this.container.querySelector('#category-menu');
    const checkboxes = menu.querySelectorAll('input[type="checkbox"]');

    // Toggle open/close on button click
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.classList.toggle('open');
    });

    // Close on click outside
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target) && e.target !== toggle && !toggle.contains(e.target)) {
        menu.classList.remove('open');
      }
    });

    // Handle checkbox changes — close dropdown after selection
    checkboxes.forEach((cb) => {
      cb.addEventListener('change', (e) => {
        e.stopPropagation();
        if (cb.checked) {
          this._selectedCategories.add(cb.value);
        } else {
          this._selectedCategories.delete(cb.value);
        }
        this._updateCategoryToggleText();
        this._dispatchFilters();
        // Close dropdown after selection
        menu.classList.remove('open');
      });
    });

    // Allow clicking the label/row to toggle checkbox
    menu.querySelectorAll('.custom-dropdown-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        if (e.target.tagName === 'INPUT') return; // already handled
        const cb = item.querySelector('input[type="checkbox"]');
        cb.checked = !cb.checked;
        cb.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
  }

  _updateCategoryToggleText() {
    const textEl = this.container.querySelector('#category-toggle-text');
    const count = this._selectedCategories.size;
    if (count === 0) {
      textEl.textContent = 'Todos';
    } else {
      textEl.textContent = `Tipo de investimento (${count})`;
    }
  }

  _getFilterState() {
    const searchQuery = this.container.querySelector('#filter-search').value.trim();

    const riskTolerance = [];
    this.container.querySelectorAll('#filter-risk input:checked').forEach((cb) => {
      riskTolerance.push(cb.value);
    });

    const investmentCategories = Array.from(this._selectedCategories);

    const horizonVal = this.container.querySelector('#filter-horizon').value;
    const minHorizon = horizonVal ? Number(horizonVal) : 1;

    const entityType = this.container.querySelector('#filter-entity input:checked')?.value || 'all';
    const objective = this.container.querySelector('#filter-objective').value;

    return { searchQuery, riskTolerance, investmentCategories, minHorizon, entityType, objective };
  }

  _dispatchFilters() {
    const filters = this._getFilterState();
    document.dispatchEvent(new CustomEvent('advisor:filters-changed', { detail: { filters } }));
  }

  _clearFilters() {
    this.container.querySelector('#filter-search').value = '';
    this.container.querySelectorAll('#filter-risk input').forEach((cb) => { cb.checked = false; });
    // Clear custom dropdown
    this._selectedCategories.clear();
    this.container.querySelectorAll('#category-menu input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
    this._updateCategoryToggleText();
    this.container.querySelector('#filter-horizon').value = '';
    const allRadio = this.container.querySelector('#filter-entity input[value="all"]');
    if (allRadio) allRadio.checked = true;
    this.container.querySelector('#filter-objective').value = 'all';
    this._dispatchFilters();
  }
}
