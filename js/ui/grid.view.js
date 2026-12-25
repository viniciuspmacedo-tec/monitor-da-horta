import {
  STATUS_LABELS,
  generateCoordinates,
  calculateDaysElapsed,
  formatDateBR,
  groupSimilarRecords,
  findSeedForRecord,
  getHarvestEstimate,
  getSeedlingWindowText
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
    this.seedCatalog = [];

    this.templates = {
      summaryCard: document.getElementById("tpl-summary-card"),
      quadrantEmpty: document.getElementById("tpl-quadrant-empty"),
      quadrantOccupied: document.getElementById("tpl-quadrant-occupied"),
      miniCard: document.getElementById("tpl-quadrant-mini-card"),
      seedlingEmpty: document.getElementById("tpl-seedling-empty"),
      seedlingSingle: document.getElementById("tpl-seedling-single"),
      seedlingBatch: document.getElementById("tpl-seedling-batch"),
      seedlingUnitBtn: document.getElementById("tpl-seedling-unit-btn")
    };
  }

  _cloneTemplate(templateEl) {
    return templateEl?.content?.firstElementChild?.cloneNode(true) || null;
  }

  render(bed, activeRecords, allRecords = null, seedCatalog = null) {
    if (!this.gridEl || !bed) return;

    if (Array.isArray(seedCatalog)) {
      this.seedCatalog = seedCatalog;
    }

    const summarySource = Array.isArray(allRecords) ? allRecords : activeRecords;
    this.renderSummary(bed, summarySource);

    const rows = Math.min(8, Math.max(1, parseInt(bed.rows, 10) || 3));
    const cols = Math.min(8, Math.max(1, parseInt(bed.cols, 10) || 3));
    const totalQuadrants = rows * cols;

    this.gridEl.style.setProperty("--grid-cols", String(cols));
    this.gridEl.dataset.cols = String(cols);
    this.gridEl.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;

    if (this.dimensionLabelEl) {
      this.dimensionLabelEl.textContent = `${rows}×${cols} (${totalQuadrants} quadrantes de 30×30 cm)`;
    }

    const coords = generateCoordinates(rows, cols);
    const activeList = Array.isArray(activeRecords) ? activeRecords : [];
    const byCoord = this._groupBedRecordsByCoord(activeList, bed.id);

    const fragment = document.createDocumentFragment();
    for (const coord of coords) {
      const items = byCoord.get(coord) || [];
      const card =
        items.length === 0
          ? this._buildEmptyQuadrantCard(coord)
          : this._buildOccupiedQuadrantCard(coord, items);
      if (card) fragment.appendChild(card);
    }

    this.gridEl.replaceChildren(fragment);
    this.renderSeedlingGroups(activeList);
  }

  _groupBedRecordsByCoord(records, bedId) {
    const byCoord = new Map();
    for (const rec of records) {
      if (
        rec.archived ||
        rec.bedId !== bedId ||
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
    return byCoord;
  }

  _buildEmptyQuadrantCard(coord) {
    const card = this._cloneTemplate(this.templates.quadrantEmpty);
    if (!card) return null;

    const coordEl = card.querySelector("[data-coord]");
    if (coordEl) coordEl.textContent = coord;

    card.addEventListener("click", () => this.onSelectQuadrant?.(coord, null));
    return card;
  }

  _buildOccupiedQuadrantCard(coord, items) {
    const card = this._cloneTemplate(this.templates.quadrantOccupied);
    if (!card) return null;

    const primary = items[0];
    const groups = groupSimilarRecords(items);
    const isMultiGroup = groups.length > 1;
    const isMultiRecord = items.length > 1;

    card.classList.add(`quadrant-card--${primary.status}`);
    if (isMultiGroup) card.classList.add("quadrant-card--multi");

    const coordEl = card.querySelector("[data-coord]");
    if (coordEl) coordEl.textContent = coord;

    const topBadgeEl = card.querySelector("[data-top-badge]");
    if (topBadgeEl) {
      if (isMultiRecord) {
        topBadgeEl.classList.add("badge--canteiro");
        topBadgeEl.textContent = `${items.length} ${items.length === 1 ? "muda" : "mudas"}`;
      } else {
        topBadgeEl.classList.add(`badge--${primary.status}`, "quadrant-card__mobile-badge");
        topBadgeEl.textContent = STATUS_LABELS[primary.status] || primary.status;
      }
    }

    const addBtn = card.querySelector("[data-add-crop]");
    if (addBtn) {
      const label = `Adicionar outro cultivo em ${coord}`;
      addBtn.title = label;
      addBtn.setAttribute("aria-label", label);
      addBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this.onSelectQuadrant?.(coord, null);
      });
    }

    const mobileCropEl = card.querySelector("[data-mobile-crop]");
    const mobileMetaPrimaryEl = card.querySelector("[data-mobile-meta-primary]");
    const mobileMetaSecondaryEl = card.querySelector("[data-mobile-meta-secondary]");

    if (isMultiGroup) {
      if (mobileCropEl) {
        mobileCropEl.textContent = groups
          .map((g) => (g.items.length > 1 ? `${g.sample.crop} (${g.items.length})` : g.sample.crop))
          .join(" • ");
      }
      if (mobileMetaPrimaryEl) {
        mobileMetaPrimaryEl.textContent = `${items.length} mudas em ${groups.length} grupos`;
      }
      if (mobileMetaSecondaryEl) mobileMetaSecondaryEl.hidden = true;
    } else {
      const refDate = primary.plantDate || primary.transplantDate;
      const days = calculateDaysElapsed(refDate);
      const seed = findSeedForRecord(this.seedCatalog, primary);
      const harvest = getHarvestEstimate(primary, seed, days);

      if (mobileCropEl) {
        mobileCropEl.textContent =
          items.length > 1 ? `${primary.crop} (${items.length})` : primary.crop;
      }
      if (mobileMetaPrimaryEl) {
        mobileMetaPrimaryEl.textContent = `Plantio: ${formatDateBR(primary.plantDate)} (${days}d)`;
      }
      if (mobileMetaSecondaryEl) {
        const methodLabel =
          primary.method === "sementeira" ? "Sementeira" : "Direto no canteiro";
        mobileMetaSecondaryEl.textContent = harvest
          ? `${methodLabel} • ${harvest.shortText}`
          : methodLabel;
      }
    }

    const desktopContainer = card.querySelector("[data-desktop-crops]");
    if (desktopContainer) {
      groups.forEach((group, idx) => {
        const miniEl = this._createMiniCard(coord, group, idx, primary);
        if (miniEl) desktopContainer.appendChild(miniEl);
      });
    }

    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-crop-card]") || e.target.closest("[data-add-crop]")) {
        return;
      }
      if (isMultiRecord && typeof this.onSelectQuadrantList === "function") {
        this.onSelectQuadrantList(coord, items);
      } else {
        this.onSelectQuadrant?.(coord, primary);
      }
    });

    return card;
  }

  _createMiniCard(coord, group, idx, fallbackRec) {
    const miniEl = this._cloneTemplate(this.templates.miniCard);
    if (!miniEl) return null;

    const groupItems = Array.isArray(group?.items) && group.items.length ? group.items : [fallbackRec];
    const rec = group?.sample || groupItems[0] || fallbackRec;
    const count = groupItems.length;

    const recRefDate = rec.plantDate || rec.transplantDate;
    const recDays = calculateDaysElapsed(recRefDate);
    const qtyLabel = `${count} ${count === 1 ? "muda" : "mudas"}`;

    const seed = findSeedForRecord(this.seedCatalog, rec);
    const harvest = getHarvestEstimate(rec, seed, recDays);

    miniEl.classList.add(`quadrant-mini-card--${rec.status}`);
    if (harvest?.state) {
      miniEl.classList.add(`quadrant-mini-card--${harvest.state}`);
    }
    miniEl.dataset.recordIndex = String(idx);
    miniEl.title = harvest
      ? `${rec.crop} — ${qtyLabel} (${recDays}d) • ${harvest.fullText}`
      : `${rec.crop} — ${qtyLabel} (${recDays}d)`;

    const nameEl = miniEl.querySelector("[data-crop-name]");
    const daysEl = miniEl.querySelector("[data-crop-days]");
    if (nameEl) nameEl.textContent = rec.crop;
    if (daysEl) {
      daysEl.textContent = harvest
        ? `${qtyLabel} • ${recDays}d • ${harvest.shortText}`
        : `${qtyLabel} • ${recDays}d`;
    }

    const openItem = (ev) => {
      ev.stopPropagation();
      if (count > 1 && typeof this.onSelectQuadrantList === "function") {
        this.onSelectQuadrantList(coord, groupItems);
      } else {
        this.onSelectQuadrant?.(coord, rec || fallbackRec);
      }
    };

    miniEl.addEventListener("click", openItem);
    miniEl.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        openItem(ev);
      }
    });

    return miniEl;
  }

  renderSeedlingGroups(activeRecords) {
    if (!this.seedlingListEl) return;

    const seedlings = (Array.isArray(activeRecords) ? activeRecords : []).filter(
      (r) =>
        !r.archived &&
        (r.status === "sementeira" || ((!r.quadrant || r.quadrant === "SEM") && r.status !== "canteiro"))
    );

    if (!seedlings.length) {
      const emptyEl = this._cloneTemplate(this.templates.seedlingEmpty);
      this.seedlingListEl.replaceChildren(emptyEl || "");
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

      const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, batchId: _batchId, ...cloneData } = rec || {};
      this.onSelectQuadrant?.(rec.quadrant || "SEM", null, {
        ...cloneData,
        status: "sementeira",
        method: "sementeira",
        quantity: 1
      });
    };

    const fragment = document.createDocumentFragment();

    for (const group of groups) {
      const { sample, items } = group;
      const days = calculateDaysElapsed(sample.plantDate);
      const cardEl =
        items.length === 1
          ? this._buildSingleSeedlingCard(sample, days, openSingle, triggerDuplicate)
          : this._buildBatchSeedlingCard(sample, items, days, openSingle);

      if (cardEl) fragment.appendChild(cardEl);
    }

    this.seedlingListEl.replaceChildren(fragment);
  }

  _formatSeedlingMeta(sample, days) {
    const base = `Plantio: ${formatDateBR(sample.plantDate)} (${days}d)`;
    const seed = findSeedForRecord(this.seedCatalog, sample);
    const windowText = getSeedlingWindowText(seed, days);
    const harvest = getHarvestEstimate(sample, seed, days);
    const extras = [windowText, harvest?.shortText].filter(Boolean);
    return extras.length ? `${base} • ${extras.join(" • ")}` : base;
  }

  _buildSingleSeedlingCard(sample, days, openSingle, triggerDuplicate) {
    const box = this._cloneTemplate(this.templates.seedlingSingle);
    if (!box) return null;

    const cropEl = box.querySelector("[data-seedling-crop]");
    const metaEl = box.querySelector("[data-seedling-meta]");
    if (cropEl) cropEl.textContent = sample.crop;
    if (metaEl) metaEl.textContent = this._formatSeedlingMeta(sample, days);

    box.querySelector('[data-action="manage"]')?.addEventListener("click", () => openSingle(sample));
    box.querySelector('[data-action="duplicate"]')?.addEventListener("click", () => triggerDuplicate(sample));
    return box;
  }

  _buildBatchSeedlingCard(sample, items, days, openSingle) {
    const box = this._cloneTemplate(this.templates.seedlingBatch);
    if (!box) return null;

    const cropEl = box.querySelector("[data-seedling-crop]");
    const countEl = box.querySelector("[data-seedling-count]");
    const metaEl = box.querySelector("[data-seedling-meta]");
    const summaryEl = box.querySelector("[data-seedling-summary]");
    const listContainer = box.querySelector("[data-seedling-items]");

    if (cropEl) cropEl.textContent = sample.crop;
    if (countEl) countEl.textContent = `${items.length} mudas`;
    if (metaEl) metaEl.textContent = this._formatSeedlingMeta(sample, days);
    if (summaryEl) summaryEl.textContent = `Ver todas as ${items.length} unidades`;

    box.querySelector('[data-action="first"]')?.addEventListener("click", () => openSingle(items[0]));

    if (listContainer) {
      items.forEach((rec, index) => {
        const rowBtn = this._cloneTemplate(this.templates.seedlingUnitBtn);
        if (!rowBtn) return;
        rowBtn.textContent = `Muda #${index + 1}${rec.notes ? ` — ${rec.notes.slice(0, 30)}` : ""}`;
        rowBtn.addEventListener("click", () => openSingle(rec));
        listContainer.appendChild(rowBtn);
      });
    }

    return box;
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

    const metrics = [
      {
        title: "No Canteiro",
        value: String(inBedRecords.length),
        sub: `${occupiedQuadrantsCount} de ${totalQuadrants} quadrantes`,
        tone: "green",
        icon: "layout-grid"
      },
      {
        title: "Em Sementeira",
        value: String(inSeedling),
        sub: "Aguardando transplante",
        tone: "amber",
        icon: "sprout"
      },
      {
        title: "Colheitas",
        value: String(harvested),
        sub: "Ciclos concluídos",
        tone: "green",
        icon: "shopping-basket"
      },
      {
        title: "Falhas / Perdas",
        value: String(failed),
        sub: "Aprendizados registrados",
        tone: "red",
        icon: "alert-triangle"
      }
    ];

    const fragment = document.createDocumentFragment();
    for (const metric of metrics) {
      const card = this._cloneTemplate(this.templates.summaryCard);
      if (!card) continue;

      const titleEl = card.querySelector("[data-summary-title]");
      const valueEl = card.querySelector("[data-summary-value]");
      const subEl = card.querySelector("[data-summary-sub]");
      const iconWrapEl = card.querySelector("[data-summary-icon-wrap]");
      const iconEl = card.querySelector("[data-summary-icon]");

      if (titleEl) titleEl.textContent = metric.title;
      if (valueEl) {
        valueEl.textContent = metric.value;
        valueEl.classList.add(`summary-card__value--${metric.tone}`);
      }
      if (subEl) subEl.textContent = metric.sub;
      if (iconWrapEl) iconWrapEl.classList.add(`summary-card__icon--${metric.tone}`);
      if (iconEl) iconEl.setAttribute("data-lucide", metric.icon);

      fragment.appendChild(card);
    }

    this.summaryEl.replaceChildren(fragment);
  }
}