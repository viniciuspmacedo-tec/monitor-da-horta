import {
  STATUS_LABELS,
  generateCoordinates,
  calculateDaysElapsed,
  formatDateBR,
  groupSimilarRecords
} from "../services/horta.service.js";

export class GridView {
  constructor({
    gridEl,
    summaryEl,
    dimensionLabelEl,
    seedlingListEl = null,
    onSelectQuadrant,
    onSelectRecord = null,
    onDuplicateRecord = null,
    onSelectQuadrantList = null
  }) {
    this.gridEl = gridEl;
    this.summaryEl = summaryEl;
    this.dimensionLabelEl = dimensionLabelEl || null;
    this.seedlingListEl = seedlingListEl || null;
    this.onSelectQuadrant = onSelectQuadrant;
    this.onSelectRecord = onSelectRecord;
    this.onDuplicateRecord = onDuplicateRecord;
    this.onSelectQuadrantList = onSelectQuadrantList;
  }

  render(bed, activeRecords, allRecords = null) {
    if (!this.gridEl || !bed) return;

    const summarySource = Array.isArray(allRecords) ? allRecords : activeRecords;
    this.renderSummary(bed, summarySource);

    const rows = Math.min(8, Math.max(1, parseInt(bed.rows, 10) || 3));
    const cols = Math.min(8, Math.max(1, parseInt(bed.cols, 10) || 3));
    const totalQuadrants = rows * cols;

    this.gridEl.style.setProperty("--grid-cols", String(cols));
    this.gridEl.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;

    if (this.dimensionLabelEl) {
      this.dimensionLabelEl.textContent = `${rows}×${cols} (${totalQuadrants} quadrantes de 30×30 cm)`;
    }

    const coords = generateCoordinates(rows, cols);
    const activeList = Array.isArray(activeRecords) ? activeRecords : [];

    // Agrupa todos os registros ativos do canteiro por coordenada
    const byCoord = new Map();

    for (const rec of activeList) {
      if (
        rec.archived ||
        rec.bedId !== bed.id ||
        !rec.quadrant ||
        rec.quadrant === "SEM" ||
        rec.status === "sementeira"
      ) {
        continue;
      }

      if (!byCoord.has(rec.quadrant)) {
        byCoord.set(rec.quadrant, []);
      }
      byCoord.get(rec.quadrant).push(rec);
    }

    this.gridEl.innerHTML = "";

    for (const coord of coords) {
      const items = byCoord.get(coord) || [];
      const card = document.createElement("article");

      if (items.length === 0) {
        card.className = "quadrant-card";
        card.addEventListener("click", () => this.onSelectQuadrant?.(coord, null));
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
        const primary = items[0];
        const isMulti = items.length > 1;
        card.className = `quadrant-card quadrant-card--${primary.status} ${isMulti ? "quadrant-card--multi" : ""}`;

        // No celular (ou ao clicar fora de um mini-card), mantém o comportamento atual
        card.addEventListener("click", (e) => {
          if (e.target.closest("[data-crop-card]") || e.target.closest("[data-add-crop]")) {
            return;
          }
          if (isMulti && typeof this.onSelectQuadrantList === "function") {
            this.onSelectQuadrantList(coord, items);
          } else {
            this.onSelectQuadrant?.(coord, primary);
          }
        });

        const miniCardsHTML = items
          .map((rec, idx) => {
            const refDate = rec.transplantDate || rec.plantDate;
            const days = calculateDaysElapsed(refDate);
            return `
          <div
            class="quadrant-mini-card quadrant-mini-card--${rec.status}"
            data-crop-card
            data-record-index="${idx}"
            role="button"
            tabindex="0"
            title="${this.escapeHTML(rec.crop)} (${days}d)"
          >
            <span class="quadrant-mini-card__crop">${this.escapeHTML(rec.crop)}</span>
            <span class="quadrant-mini-card__days">${days}d</span>
          </div>
        `;
          })
          .join("");

        // Resumo compacto para telas pequenas (mantém o visual mobile atual)
        const refDate = primary.transplantDate || primary.plantDate;
        const days = calculateDaysElapsed(refDate);
        const mobileSummaryHTML = isMulti
          ? `
            <div class="quadrant-card__mobile-summary">
              <div class="quadrant-card__crop">${items.map((i) => this.escapeHTML(i.crop)).join(" • ")}</div>
              <div class="quadrant-card__meta">
                <span>${items.length} cultivos no quadrante</span>
              </div>
            </div>
          `
          : `
            <div class="quadrant-card__mobile-summary">
              <div class="quadrant-card__crop">${this.escapeHTML(primary.crop)}</div>
              <div class="quadrant-card__meta">
                <span>Plantio: ${formatDateBR(primary.plantDate)} (${days}d)</span>
                <span>${primary.method === "sementeira" ? "Sementeira" : "Direto no canteiro"}</span>
              </div>
            </div>
          `;

        card.innerHTML = `
          <div class="quadrant-card__top">
            <span class="quadrant-card__coord">${coord}</span>
            <div class="quadrant-card__top-actions">
              ${isMulti
            ? `<span class="badge badge--canteiro">${items.length} cultivos</span>`
            : `<span class="badge badge--${primary.status} quadrant-card__mobile-badge">${STATUS_LABELS[primary.status] || primary.status}</span>`
          }
              <button
                type="button"
                class="quadrant-card__add-btn"
                data-add-crop
                title="Adicionar outro cultivo em ${coord}"
                aria-label="Adicionar outro cultivo em ${coord}"
              >+</button>
            </div>
          </div>
          ${mobileSummaryHTML}
          <div class="quadrant-card__crops-desktop">
            ${miniCardsHTML}
          </div>
        `;

        card.querySelectorAll("[data-crop-card]").forEach((el) => {
          const openItem = (ev) => {
            ev.stopPropagation();
            const idx = Number(el.getAttribute("data-record-index"));
            const chosen = items[idx] || primary;
            this.onSelectQuadrant?.(coord, chosen);
          };
          el.addEventListener("click", openItem);
          el.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              openItem(ev);
            }
          });
        });

        card.querySelector("[data-add-crop]")?.addEventListener("click", (ev) => {
          ev.stopPropagation();
          this.onSelectQuadrant?.(coord, null);
        });
      }

      this.gridEl.appendChild(card);
    }

    this.renderSeedlingGroups(activeList);
  }

  renderSeedlingGroups(activeRecords) {
    if (!this.seedlingListEl) return;

    const seedlings = (Array.isArray(activeRecords) ? activeRecords : []).filter(
      (r) =>
        !r.archived &&
        (r.status === "sementeira" || ((!r.quadrant || r.quadrant === "SEM") && r.status !== "canteiro"))
    );

    this.seedlingListEl.innerHTML = "";

    if (!seedlings.length) {
      this.seedlingListEl.innerHTML = `<p class="seedling-section__subtitle">Nenhuma muda na sementeira no momento.</p>`;
      return;
    }

    const groups = groupSimilarRecords(seedlings);

    const openSingle = (rec) => {
      if (typeof this.onSelectRecord === "function") {
        this.onSelectRecord(rec);
      } else {
        this.onSelectQuadrant?.(rec.quadrant || "SEM", rec);
      }
    };

    const triggerDuplicate = (rec) => {
      if (typeof this.onDuplicateRecord === "function") {
        this.onDuplicateRecord(rec);
        return;
      }

      const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...cloneData } = rec || {};
      this.onSelectQuadrant?.(rec.quadrant || "SEM", null, {
        ...cloneData,
        status: "sementeira",
        method: "sementeira",
        quantity: 1
      });
    };

    for (const group of groups) {
      const { sample, items } = group;
      const box = document.createElement("article");
      box.className = "seedling-batch";

      if (items.length === 1) {
        const days = calculateDaysElapsed(sample.plantDate);
        box.innerHTML = `
          <div class="seedling-batch__header">
            <div>
              <strong>${this.escapeHTML(sample.crop)}</strong>
              <span class="badge badge--sementeira">1 muda</span>
              <div class="quadrant-card__meta">Plantio: ${formatDateBR(sample.plantDate)} (${days}d)</div>
            </div>
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              <button class="btn btn--secondary btn--sm" type="button" data-action="manage">Gerenciar</button>
              <button class="btn btn--ghost btn--sm" type="button" data-action="duplicate">Duplicar</button>
            </div>
          </div>
        `;

        box.querySelector('[data-action="manage"]')?.addEventListener("click", () => openSingle(sample));
        box.querySelector('[data-action="duplicate"]')?.addEventListener("click", () => triggerDuplicate(sample));

        this.seedlingListEl.appendChild(box);
        continue;
      }

      const days = calculateDaysElapsed(sample.plantDate);
      box.innerHTML = `
        <div class="seedling-batch__header">
          <div>
            <strong>${this.escapeHTML(sample.crop)}</strong>
            <span class="badge badge--sementeira">${items.length} mudas</span>
            <div class="quadrant-card__meta">Plantio: ${formatDateBR(sample.plantDate)} (${days}d)</div>
          </div>
          <button class="btn btn--primary btn--sm" type="button" data-action="first">Transplantar / Editar 1ª</button>
        </div>
        <details class="seedling-batch__details">
          <summary>Ver todas as ${items.length} unidades</summary>
          <div class="seedling-batch__list"></div>
        </details>
      `;

      box.querySelector('[data-action="first"]')?.addEventListener("click", () => openSingle(items[0]));

      const listContainer = box.querySelector(".seedling-batch__list");
      items.forEach((rec, index) => {
        const rowBtn = document.createElement("button");
        rowBtn.type = "button";
        rowBtn.className = "btn btn--ghost btn--sm";
        rowBtn.textContent = `Muda #${index + 1}${rec.notes ? ` — ${rec.notes.slice(0, 30)}` : ""}`;
        rowBtn.addEventListener("click", () => openSingle(rec));
        listContainer?.appendChild(rowBtn);
      });

      this.seedlingListEl.appendChild(box);
    }
  }

  renderSummary(bed, records) {
    if (!this.summaryEl) return;

    const list = Array.isArray(records) ? records : [];
    const totalQuadrants = (Number(bed?.rows) || 3) * (Number(bed?.cols) || 3);
    const normalizeStatus = (raw) => String(raw || "").trim().toLowerCase();

    const activeOnly = list.filter((r) => !r.archived);
    const inBedRecords = activeOnly.filter(
      (r) => r.bedId === bed?.id && normalizeStatus(r.status) === "canteiro"
    );
    const occupiedQuadrantsCount = new Set(
      inBedRecords.map((r) => r.quadrant).filter((q) => q && q !== "SEM")
    ).size;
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
          <div class="summary-card__value summary-card__value--green">${inBedRecords.length}</div>
          <div class="summary-card__sub">${occupiedQuadrantsCount} de ${totalQuadrants} quadrantes</div>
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