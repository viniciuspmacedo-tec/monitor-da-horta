import { getTodayISO, formatDateBR, generateCoordinates } from "../services/horta.service.js";

export class ModalView {
  constructor({ dialogEl, formEl, getBedContext, onSave, onArchive, onDuplicate }) {
    this.dialogEl = dialogEl;
    this.formEl = formEl;
    this.getBedContext = getBedContext;
    this.onSave = onSave;
    this.onArchive = onArchive;
    this.onDuplicate = onDuplicate;

    this.fields = {
      quadrant: formEl.querySelector("#field-quadrant"),
      recordId: formEl.querySelector("#field-record-id"),
      crop: formEl.querySelector("#field-crop"),
      seedSelect: formEl.querySelector("#field-seed-select"),
      seedList: formEl.querySelector("#seed-catalog-list"),
      status: formEl.querySelector("#field-status"),
      method: formEl.querySelector("#field-method"),
      quantity: formEl.querySelector("#field-quantity") || formEl.querySelector("#input-quantity"),
      plantDate: formEl.querySelector("#field-plant-date"),
      transplantDate: formEl.querySelector("#field-transplant-date"),
      seedlingSize: formEl.querySelector("#field-seedling-size"),
      harvestDate: formEl.querySelector("#field-harvest-date"),
      failureDate: formEl.querySelector("#field-failure-date"),
      failureReason: formEl.querySelector("#field-failure-reason"),
      substrate: formEl.querySelector("#field-substrate"),
      notes: formEl.querySelector("#field-notes")
    };

    this.groups = {
      quantity:
        formEl.querySelector("#group-quantity") ||
        formEl.querySelector("#quantity-group") ||
        this.fields.quantity?.closest(".form-group") ||
        null,
      transplant: formEl.querySelector("#group-transplant"),
      harvest: formEl.querySelector("#group-harvest"),
      failure: formEl.querySelector("#group-failure")
    };

    this.btnDuplicate = formEl.querySelector("#btn-duplicate-record");
    this.titleEl = formEl.querySelector("#modal-title");
    this.targetQuadrantOnOpen = null;
    this.isNewSeedlingFlow = false;
    this.currentBatchIds = [];
    this.currentSeedCatalog = [];

    this._ensureBatchToggle();
    this.bindEvents();
  }

  _ensureBatchToggle() {
    if (this.batchToggleWrap) return;

    const modalBody = this.formEl.querySelector(".modal__body");
    if (!modalBody) return;

    const wrap = document.createElement("label");
    wrap.className = "chooser-item";
    wrap.style.cursor = "pointer";
    wrap.hidden = true;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = "field-apply-to-batch";

    const text = document.createElement("span");
    text.id = "label-apply-to-batch";
    text.style.fontSize = "0.85rem";
    text.style.fontWeight = "600";

    wrap.appendChild(checkbox);
    wrap.appendChild(text);
    modalBody.prepend(wrap);

    this.batchToggleWrap = wrap;
    this.batchCheckbox = checkbox;
    this.batchLabel = text;
  }

  _populateSeedCatalog(catalog = []) {
    this.currentSeedCatalog = Array.isArray(catalog) ? catalog : [];

    if (this.fields.seedList) {
      this.fields.seedList.innerHTML = this.currentSeedCatalog
        .map((seed) => {
          const safeName = String(seed.name || "").replace(/"/g, "&quot;");
          return `<option value="${safeName}"></option>`;
        })
        .join("");
    }

    if (this.fields.seedSelect) {
      const placeholder = this.currentSeedCatalog.length
        ? "Selecionar do banco de sementes (opcional)..."
        : "Banco de sementes vazio (digite abaixo)";

      const options = [`<option value="">${placeholder}</option>`];
      for (const seed of this.currentSeedCatalog) {
        const safeName = String(seed.name || "").replace(/"/g, "&quot;");
        options.push(`<option value="${safeName}">${seed.name}</option>`);
      }

      this.fields.seedSelect.innerHTML = options.join("");
      this.fields.seedSelect.value = "";
    }
  }

  _syncSeedSelectWithCrop() {
    if (!this.fields.seedSelect) return;
    const typed = String(this.fields.crop?.value || "").trim().toLowerCase();
    const match = this.currentSeedCatalog.find(
      (s) => String(s.name || "").trim().toLowerCase() === typed
    );
    this.fields.seedSelect.value = match ? match.name : "";
  }

  _applySeedDefaultMethod() {
    const typedName = String(this.fields.crop?.value || "").trim().toLowerCase();
    if (!typedName) return;

    const match = this.currentSeedCatalog.find(
      (s) => String(s.name || "").trim().toLowerCase() === typedName
    );
    if (!match || !match.defaultMethod) return;

    if (this.fields.method) {
      this.fields.method.value = match.defaultMethod;
      if (match.defaultMethod === "direto" && this.fields.status?.value === "sementeira") {
        this.fields.status.value = "canteiro";
      }
      this.syncConditionalFields();
    }
  }

  bindEvents() {
    this.fields.seedSelect?.addEventListener("change", () => {
      const chosen = this.fields.seedSelect.value;
      if (!chosen) return;
      this.fields.crop.value = chosen;
      this._applySeedDefaultMethod();
    });

    this.fields.crop?.addEventListener("input", () => {
      this._syncSeedSelectWithCrop();
    });

    this.fields.crop?.addEventListener("change", () => {
      this._syncSeedSelectWithCrop();
      this._applySeedDefaultMethod();
    });

    this.fields.method.addEventListener("change", () => {
      if (this.fields.method.value === "direto" && this.fields.status.value === "sementeira") {
        this.fields.status.value = "canteiro";
      }
      this.fields.quadrant?.setCustomValidity("");
      this.syncConditionalFields();
    });

    this.fields.status.addEventListener("change", () => {
      const status = this.fields.status.value;
      const today = getTodayISO();

      if (
        status === "canteiro" &&
        this.fields.method.value === "sementeira" &&
        this.fields.transplantDate &&
        !this.fields.transplantDate.value
      ) {
        this.fields.transplantDate.value = today;
      }

      if (status === "colhido" && this.fields.harvestDate && !this.fields.harvestDate.value) {
        this.fields.harvestDate.value = today;
      }

      if (status === "falhou" && this.fields.failureDate && !this.fields.failureDate.value) {
        this.fields.failureDate.value = today;
      }

      this.fields.quadrant?.setCustomValidity("");
      this.syncConditionalFields();
    });

    this.fields.quadrant?.addEventListener("change", () => {
      this.fields.quadrant?.setCustomValidity("");
    });

    this.btnDuplicate?.addEventListener("click", () => {
      const currentData = this.collectFormData();
      delete currentData.id;
      delete currentData.quantity;
      delete currentData.applyToBatch;
      delete currentData.batchIds;

      if (typeof this.onDuplicate === "function") {
        this.onDuplicate(currentData);
        return;
      }

      this.fields.recordId.value = "";
      this.currentBatchIds = [];
      if (this.batchToggleWrap) this.batchToggleWrap.hidden = true;
      if (this.groups.quantity) this.groups.quantity.hidden = false;
      if (this.fields.quantity) {
        this.fields.quantity.disabled = false;
        this.fields.quantity.value = "1";
        this.fields.quantity.focus();
      }
      if (this.btnDuplicate) this.btnDuplicate.hidden = true;
      const quad = this.fields.quadrant?.value || "SEM";
      this.titleEl.textContent =
        quad === "SEM" ? "Duplicar Sementeira" : `Quadrante ${quad} — Duplicar Registro`;
    });

    this.formEl.querySelector("#btn-close-modal")?.addEventListener("click", () => this.close());
    this.formEl.querySelector("#btn-cancel-modal")?.addEventListener("click", () => this.close());

    this.formEl.querySelector("#btn-stamp-date")?.addEventListener("click", () => {
      const stamp = `[${formatDateBR(getTodayISO())}] `;
      const current = this.fields.notes.value;
      this.fields.notes.value = current ? `${current}\n${stamp}` : stamp;
      this.fields.notes.focus();
    });

    this.formEl.addEventListener("submit", async (e) => {
      e.preventDefault();

      const status = this.fields.status?.value;
      const quadrant = this.fields.quadrant?.value;
      if (status === "canteiro" && (!quadrant || quadrant === "SEM")) {
        this.fields.quadrant?.setCustomValidity("Selecione um quadrante do canteiro (ex: A1).");
        this.fields.quadrant?.reportValidity();
        this.fields.quadrant?.focus();
        return;
      }
      this.fields.quadrant?.setCustomValidity("");

      await this.onSave(this.collectFormData());
      this.close();
    });
  }

  populateQuadrantOptions(currentQuadrant, currentRecordId) {
    const { activeBed, activeRecords } = this.getBedContext();
    const coords = generateCoordinates(activeBed.rows || 3, activeBed.cols || 3);

    const occupantsByCoord = new Map();
    for (const r of activeRecords) {
      if (r.archived || !r.quadrant || r.quadrant === "SEM" || r.status === "sementeira") {
        continue;
      }
      if (currentRecordId && r.id === currentRecordId) continue;

      const cropName = String(r.crop || "").trim();
      if (!cropName) continue;

      const cropCounts = occupantsByCoord.get(r.quadrant) || new Map();
      cropCounts.set(cropName, (cropCounts.get(cropName) || 0) + 1);
      occupantsByCoord.set(r.quadrant, cropCounts);
    }

    const options = [`<option value="SEM">Sementeira (aguardando quadrante)</option>`];

    for (const coord of coords) {
      const cropCounts = occupantsByCoord.get(coord);
      if (!cropCounts || cropCounts.size === 0) {
        options.push(`<option value="${coord}">${coord} (livre)</option>`);
        continue;
      }

      let totalCount = 0;
      const uniqueLabels = [];
      for (const [cropName, count] of cropCounts.entries()) {
        totalCount += count;
        uniqueLabels.push(count > 1 ? `${cropName} (${count}x)` : cropName);
      }

      options.push(
        `<option value="${coord}">${coord} (${totalCount}x: ${uniqueLabels.join(", ")})</option>`
      );
    }

    if (currentQuadrant && currentQuadrant !== "SEM" && !coords.includes(currentQuadrant)) {
      options.push(`<option value="${currentQuadrant}">${currentQuadrant}</option>`);
    }

    this.fields.quadrant.innerHTML = options.join("");
    this.fields.quadrant.value = currentQuadrant || "SEM";
  }

  open(quadrant, record = null, preset = {}) {
    this.formEl.reset();
    this.fields.quadrant?.setCustomValidity("");
    this.targetQuadrantOnOpen = quadrant || "SEM";
    const isEditing = Boolean(record?.id);
    const seed = preset || {};
    this.fields.recordId.value = isEditing ? record.id : "";

    const ctx = typeof this.getBedContext === "function" ? this.getBedContext() : {};
    this._populateSeedCatalog(ctx?.seedCatalog || []);

    const batchRecords = Array.isArray(ctx?.batchRecords) ? ctx.batchRecords : [];
    this.currentBatchIds =
      isEditing && batchRecords.length > 1 ? batchRecords.map((r) => r.id) : [];

    if (this.batchToggleWrap && this.batchCheckbox && this.batchLabel) {
      if (this.currentBatchIds.length > 1) {
        this.batchToggleWrap.hidden = false;
        this.batchCheckbox.checked = true;
        this.batchLabel.textContent = `Editar em lote: aplicar alterações às ${this.currentBatchIds.length} mudas deste plantio (mesma planta, dia e hora)`;
      } else {
        this.batchToggleWrap.hidden = true;
        this.batchCheckbox.checked = false;
      }
    }

    const isNewSeedlingFlow =
      !isEditing &&
      (seed.status === "sementeira" || seed.method === "sementeira" || quadrant === "SEM");

    this.isNewSeedlingFlow = isNewSeedlingFlow;

    const initialQuadrant = isNewSeedlingFlow
      ? "SEM"
      : record
        ? record.quadrant
        : seed.quadrant || quadrant || "SEM";

    this.populateQuadrantOptions(initialQuadrant, isEditing ? record.id : null);

    const isDuplicating = !isEditing && Boolean(seed.crop);

    this.titleEl.textContent = isEditing
      ? `${record.quadrant === "SEM" ? "Sementeira" : `Quadrante ${record.quadrant}`} — Editar Registro`
      : isDuplicating
        ? isNewSeedlingFlow
          ? "Duplicar Sementeira"
          : `Quadrante ${initialQuadrant} — Duplicar Registro`
        : isNewSeedlingFlow
          ? "Nova Sementeira"
          : quadrant && quadrant !== "SEM"
            ? `Quadrante ${quadrant} — Novo Plantio`
            : "Novo Registro";

    if (this.groups.quantity) {
      this.groups.quantity.hidden = isEditing;
    }
    if (this.fields.quantity) {
      this.fields.quantity.disabled = isEditing;
      const presetQty = Number(seed.quantity);
      this.fields.quantity.value =
        !isEditing && Number.isFinite(presetQty) && presetQty >= 1
          ? String(Math.floor(presetQty))
          : "1";
    }

    if (this.btnDuplicate) {
      this.btnDuplicate.hidden = !isEditing;
    }

    if (record) {
      this.fields.crop.value = record.crop || "";
      this.fields.status.value = record.status || "canteiro";
      this.fields.method.value = record.method || "direto";
      this.fields.plantDate.value = record.plantDate || getTodayISO();
      this.fields.transplantDate.value = record.transplantDate || "";
      this.fields.seedlingSize.value = record.seedlingSize || "";
      this.fields.harvestDate.value = record.harvestDate || "";
      this.fields.failureDate.value = record.failureDate || "";
      this.fields.failureReason.value = record.failureReason || "";
      this.fields.substrate.value = record.substrate || "";
      this.fields.notes.value = record.notes || "";
    } else if (isNewSeedlingFlow) {
      this.fields.crop.value = seed.crop || "";
      this.fields.status.value = seed.status || "sementeira";
      this.fields.method.value = seed.method || "sementeira";
      this.fields.quadrant.value = "SEM";
      this.fields.plantDate.value = seed.plantDate || getTodayISO();
      this.fields.transplantDate.value = seed.transplantDate || "";
      this.fields.seedlingSize.value = seed.seedlingSize || "";
      this.fields.harvestDate.value = "";
      this.fields.failureDate.value = "";
      this.fields.failureReason.value = "";
      this.fields.substrate.value = seed.substrate || "";
      this.fields.notes.value = seed.notes || "";
    } else {
      this.fields.crop.value = seed.crop || "";
      this.fields.status.value = seed.status || "canteiro";
      this.fields.method.value = seed.method || "direto";
      this.fields.plantDate.value = seed.plantDate || getTodayISO();
      this.fields.transplantDate.value = seed.transplantDate || "";
      this.fields.seedlingSize.value = seed.seedlingSize || "";
      this.fields.substrate.value = seed.substrate || "";
      this.fields.notes.value = seed.notes || "";
    }

    this._syncSeedSelectWithCrop();
    this.syncConditionalFields();
    this.dialogEl.showModal();
  }

  close() {
    this.fields.quadrant?.setCustomValidity("");
    this.dialogEl.close();
  }

  syncConditionalFields() {
    const status = this.fields.status?.value || "canteiro";
    const method = this.fields.method?.value || "direto";
    const today = getTodayISO();

    [this.fields.status, this.fields.method, this.fields.quadrant].forEach((field) => {
      const group = field?.closest(".form-group");
      if (group) {
        group.hidden = false;
        group.classList.remove("is-unavailable");
      }
      if (field) {
        field.disabled = false;
      }
    });

    const semOption = this.fields.quadrant?.querySelector('option[value="SEM"]');

    if (status === "sementeira" && method === "sementeira" && this.fields.quadrant) {
      if (semOption) semOption.disabled = false;
      this.fields.quadrant.value = "SEM";
      this.fields.quadrant.required = false;
    } else if (status === "canteiro" && this.fields.quadrant) {
      if (semOption) semOption.disabled = true;
      this.fields.quadrant.required = true;
      if (this.fields.quadrant.value === "SEM") {
        const firstCoordOption = Array.from(this.fields.quadrant.options).find(
          (opt) => opt.value && opt.value !== "SEM" && !opt.disabled
        );
        this.fields.quadrant.value = firstCoordOption ? firstCoordOption.value : "";
      }
    } else {
      if (semOption) semOption.disabled = false;
      if (this.fields.quadrant) this.fields.quadrant.required = false;
    }

    const showTransplant = method === "sementeira" && status !== "sementeira";
    if (this.groups.transplant) {
      this.groups.transplant.hidden = !showTransplant;
      this.groups.transplant.classList.toggle("is-unavailable", !showTransplant);
    }
    [this.fields.transplantDate, this.fields.seedlingSize].forEach((field) => {
      if (!field) return;
      field.disabled = !showTransplant;
      field.closest(".form-group")?.classList.toggle("is-unavailable", !showTransplant);
      if (!showTransplant) {
        field.value = "";
      }
    });

    const showHarvest = status === "colhido";
    if (this.groups.harvest) {
      this.groups.harvest.hidden = !showHarvest;
      this.groups.harvest.classList.toggle("is-unavailable", !showHarvest);
    }
    if (this.fields.harvestDate) {
      this.fields.harvestDate.disabled = !showHarvest;
      if (showHarvest && !this.fields.harvestDate.value) {
        this.fields.harvestDate.value = today;
      }
    }

    const showFailure = status === "falhou";
    if (this.groups.failure) {
      this.groups.failure.hidden = !showFailure;
      this.groups.failure.classList.toggle("is-unavailable", !showFailure);
    }
    if (this.fields.failureDate) {
      this.fields.failureDate.disabled = !showFailure;
      if (showFailure && !this.fields.failureDate.value) {
        this.fields.failureDate.value = today;
      }
    }
    if (this.fields.failureReason) {
      this.fields.failureReason.disabled = !showFailure;
    }
  }

  collectFormData() {
    const isSeedlingMethod = this.fields.method.value === "sementeira";
    const chosenQuadrant = this.fields.quadrant.value || "SEM";
    const status = this.fields.status.value;
    const shouldArchive = status === "colhido" || status === "falhou";
    const isEditing = Boolean(this.fields.recordId.value);

    const rawQty = Number(this.fields.quantity?.value || 1);
    const quantity =
      !isEditing && Number.isFinite(rawQty) && rawQty >= 1 ? Math.floor(rawQty) : 1;

    const applyToBatch = Boolean(
      isEditing && this.currentBatchIds.length > 1 && this.batchCheckbox?.checked
    );

    const data = {
      quadrant: chosenQuadrant,
      crop: this.fields.crop.value.trim(),
      status,
      method: this.fields.method.value,
      plantDate: this.fields.plantDate.value,
      transplantDate: isSeedlingMethod ? this.fields.transplantDate.value : "",
      seedlingSize: isSeedlingMethod ? this.fields.seedlingSize.value.trim() : "",
      harvestDate: status === "colhido" ? this.fields.harvestDate.value || getTodayISO() : "",
      failureDate: status === "falhou" ? this.fields.failureDate.value || getTodayISO() : "",
      failureReason: status === "falhou" ? this.fields.failureReason.value : "",
      substrate: this.fields.substrate.value.trim(),
      notes: this.fields.notes.value.trim(),
      archived: shouldArchive,
      quantity,
      applyToBatch,
      batchIds: applyToBatch ? [...this.currentBatchIds] : []
    };

    if (isEditing) {
      data.id = this.fields.recordId.value;
    }

    return data;
  }
}