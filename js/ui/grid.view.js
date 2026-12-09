import {
  STATUS_LABELS,
  generateCoordinates,
  calculateDaysElapsed,
  formatDateBR
} from "../services/horta.service.js";

export class GridView {
  constructor({ gridEl, summaryEl, dimensionLabelEl, onSelectQuadrant }) {
    this.gridEl = gridEl;
    this.summaryEl = summaryEl;
    this.dimensionLabelEl = dimensionLabelEl || null;
    this.onSelectQuadrant = onSelectQuadrant;
  }

  render(bed, activeRecords, allRecords = null) {
    if (!this.gridEl || !bed) return;

    const summarySource = Array.isArray(allRecords) ? allRecords : activeRecords;
    this.renderSummary(bed, summarySource);

    const rows = Math.min(8, Math.max(1, parseInt(bed.rows, 10) || 3));
    const cols = Math.min(8, Math.max(1, parseInt(bed.cols, 10) || 3));
    const totalQuadrants = rows * cols;

    this.gridEl.style.setProperty("--grid-cols", String(cols));
    this.gridEl.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;;

    if (this.dimensionLabelEl) {
      this.dimensionLabelEl.textContent = `${rows}×${cols} (${totalQuadrants} quadrantes de 30×30 cm)`;
    }

    const coords = generateCoordinates(rows, cols);
    const byCoord = new Map((activeRecords || []).map((r) => [r.quadrant, r]));

    this.gridEl.innerHTML = "";

    for (const coord of coords) {
      const record = byCoord.get(coord);
      const card = document.createElement("article");
      card.className = `quadrant-card ${record ? `quadrant-card--${record.status}` : ""}`;
      card.addEventListener("click", () => this.onSelectQuadrant(coord, record || null));

      if (!record) {
        card.innerHTML = `
          <div class="quadrant-card__top">
            <span class="quadrant-card__coord">${coord}</span>
          </div>
          <div class="quadrant-card__empty-center">
            <i data-lucide="plus" class="quadrant-card__plus-icon" aria-hidden="true"></i>
            <span>Plantar</span>
          </div>
          <div></div>
        `;
      } else {
        const refDate = record.transplantDate || record.plantDate;
        const days = calculateDaysElapsed(refDate);
        card.innerHTML = `
          <div class="quadrant-card__top">
            <span class="quadrant-card__coord">${coord}</span>
            <span class="badge badge--${record.status}">${STATUS_LABELS[record.status]}</span>
          </div>
          <div>
            <div class="quadrant-card__crop">${this.escapeHTML(record.crop)}</div>
            <div class="quadrant-card__meta">
              <span>Plantio: ${formatDateBR(record.plantDate)} (${days}d)</span>
              <span>${record.method === "sementeira" ? "Sementeira" : "Direto no canteiro"}</span>
            </div>
          </div>
        `;
      }

      this.gridEl.appendChild(card);
    }
  }

  renderSummary(bed, records) {
    if (!this.summaryEl) return;

    const list = Array.isArray(records) ? records : [];
    const totalQuadrants = (Number(bed?.rows) || 3) * (Number(bed?.cols) || 3);
    const normalizeStatus = (raw) => String(raw || "").trim().toLowerCase();

    const activeOnly = list.filter((r) => !r.archived);
    const inBed = activeOnly.filter((r) => normalizeStatus(r.status) === "canteiro").length;
    const inSeedling = activeOnly.filter((r) => normalizeStatus(r.status) === "sementeira").length;

    const harvested = list.filter((r) => {
      const st = normalizeStatus(r.status);
      return st === "colhido" || st === "colhidos" || st === "colheita";
    }).length;

    const failed = list.filter((r) => {
      const st = normalizeStatus(r.status);
      return st === "falhou" || st === "falha" || st === "perdido";
    }).length;

    this.summaryEl.innerHTML = `
      <div class="summary-card">
        <div>
          <div class="summary-card__title">No Canteiro</div>
          <div class="summary-card__value summary-card__value--green">${inBed}</div>
          <div class="summary-card__sub">${inBed} de ${totalQuadrants} quadrantes</div>
        </div>
        <div class="summary-card__icon summary-card__icon--green" aria-hidden="true">
          <i data-lucide="layout-grid"></i>
        </div>
      </div>

      <div class="summary-card">
        <div>
          <div class="summary-card__title">Em Sementeira</div>
          <div class="summary-card__value summary-card__value--amber">${inSeedling}</div>
          <div class="summary-card__sub">Aguardando transplante</div>
        </div>
        <div class="summary-card__icon summary-card__icon--amber" aria-hidden="true">
          <i data-lucide="sprout"></i>
        </div>
      </div>

      <div class="summary-card">
        <div>
          <div class="summary-card__title">Colheitas</div>
          <div class="summary-card__value summary-card__value--green">${harvested}</div>
          <div class="summary-card__sub">Ciclos concluídos</div>
        </div>
        <div class="summary-card__icon summary-card__icon--green" aria-hidden="true">
          <i data-lucide="shopping-basket"></i>
        </div>
      </div>

      <div class="summary-card">
        <div>
          <div class="summary-card__title">Falhas / Perdas</div>
          <div class="summary-card__value summary-card__value--red">${failed}</div>
          <div class="summary-card__sub">Aprendizados registrados</div>
        </div>
        <div class="summary-card__icon summary-card__icon--red" aria-hidden="true">
          <i data-lucide="alert-triangle"></i>
        </div>
      </div>
    `;
  }

  escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }
}