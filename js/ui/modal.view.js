import { getTodayISO, formatDateBR, generateCoordinates } from "../services/horta.service.js";

export class ModalView {
  constructor({ dialogEl, formEl, getBedContext, onSave, onArchive }) {
    this.dialogEl = dialogEl;
    this.formEl = formEl;
    this.getBedContext = getBedContext;
    this.onSave = onSave;
    this.onArchive = onArchive;

    this.fields = {
      quadrant: formEl.querySelector("#field-quadrant"),
      recordId: formEl.querySelector("#field-record-id"),
      crop: formEl.querySelector("#field-crop"),
      status: formEl.querySelector("#field-status"),
      method: formEl.querySelector("#field-method"),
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
      transplant: formEl.querySelector("#group-transplant"),
      harvest: formEl.querySelector("#group-harvest"),
      failure: formEl.querySelector("#group-failure")
    };

    this.titleEl = formEl.querySelector("#modal-title");
    this.targetQuadrantOnOpen = null;
    this.isNewSeedlingFlow = false;

    this.bindEvents();
  }

  bindEvents() {
    this.fields.method.addEventListener("change", () => {
      if (this.fields.method.value === "direto" && this.fields.status.value === "sementeira") {
        this.fields.status.value = "canteiro";
      }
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

      if (
        status === "colhido" &&
        this.fields.harvestDate &&
        !this.fields.harvestDate.value
      ) {
        this.fields.harvestDate.value = today;
      }

      if (
        status === "falhou" &&
        this.fields.failureDate &&
        !this.fields.failureDate.value
      ) {
        this.fields.failureDate.value = today;
      }

      this.syncConditionalFields();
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
      await this.onSave(this.collectFormData());
      this.close();
    });
  }

  populateQuadrantOptions(currentQuadrant, currentRecordId) {
    const { activeBed, activeRecords } = this.getBedContext();
    const coords = generateCoordinates(activeBed.rows || 3, activeBed.cols || 3);
    const occupiedMap = new Map(
      activeRecords
        .filter((r) => r.quadrant && r.quadrant !== "SEM" && r.id !== currentRecordId)
        .map((r) => [r.quadrant, r.crop])
    );

    const options = [
      `<option value="SEM">Sementeira (aguardando quadrante)</option>`
    ];

    for (const coord of coords) {
      const occupant = occupiedMap.get(coord);
      const label = occupant ? `${coord} (ocupado: ${occupant})` : `${coord} (livre)`;
      options.push(`<option value="${coord}">${label}</option>`);
    }

    if (currentQuadrant && currentQuadrant !== "SEM" && !coords.includes(currentQuadrant)) {
      options.push(`<option value="${currentQuadrant}">${currentQuadrant}</option>`);
    }

    this.fields.quadrant.innerHTML = options.join("");
    this.fields.quadrant.value = currentQuadrant || "SEM";
  }

  open(quadrant, record = null, preset = {}) {
    this.formEl.reset();
    this.targetQuadrantOnOpen = quadrant || "SEM";
    this.fields.recordId.value = record?.id || "";

    const isNewSeedlingFlow =
      !record &&
      (preset?.status === "sementeira" || preset?.method === "sementeira" || quadrant === "SEM");

    this.isNewSeedlingFlow = isNewSeedlingFlow;

    const initialQuadrant = isNewSeedlingFlow
      ? "SEM"
      : record
        ? record.quadrant
        : quadrant || "SEM";

    this.populateQuadrantOptions(initialQuadrant, record?.id || null);

    this.titleEl.textContent = record
      ? `${record.quadrant === "SEM" ? "Sementeira" : `Quadrante ${record.quadrant}`} — Editar Registro`
      : isNewSeedlingFlow
        ? "Nova Sementeira"
        : quadrant && quadrant !== "SEM"
          ? `Quadrante ${quadrant} — Novo Plantio`
          : "Novo Registro";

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
      this.fields.status.value = "sementeira";
      this.fields.method.value = "sementeira";
      this.fields.quadrant.value = "SEM";
      this.fields.plantDate.value = getTodayISO();
      this.fields.transplantDate.value = "";
      this.fields.seedlingSize.value = "";
      this.fields.harvestDate.value = "";
      this.fields.failureDate.value = "";
      this.fields.failureReason.value = "";
    } else {
      this.fields.status.value = preset.status || "canteiro";
      this.fields.method.value = preset.method || "direto";
      this.fields.plantDate.value = getTodayISO();
      this.fields.transplantDate.value = "";
      this.fields.seedlingSize.value = "";
    }

    this.syncConditionalFields();
    this.dialogEl.showModal();
  }

  close() {
    this.dialogEl.close();
  }

  syncConditionalFields() {
    const status = this.fields.status?.value || "canteiro";
    const method = this.fields.method?.value || "direto";
    const today = getTodayISO();

    // Mantém Status, Tipo de Plantio e Quadrante visíveis para decidir destino livremente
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

    if (status === "sementeira" && method === "sementeira" && this.fields.quadrant) {
      this.fields.quadrant.value = "SEM";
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

    const data = {
      quadrant: chosenQuadrant,
      crop: this.fields.crop.value.trim(),
      status,
      method: this.fields.method.value,
      plantDate: this.fields.plantDate.value,
      transplantDate: isSeedlingMethod ? this.fields.transplantDate.value : "",
      seedlingSize: isSeedlingMethod ? this.fields.seedlingSize.value.trim() : "",
      harvestDate: status === "colhido" ? (this.fields.harvestDate.value || getTodayISO()) : "",
      failureDate: status === "falhou" ? (this.fields.failureDate.value || getTodayISO()) : "",
      failureReason: status === "falhou" ? this.fields.failureReason.value : "",
      substrate: this.fields.substrate.value.trim(),
      notes: this.fields.notes.value.trim(),
      archived: shouldArchive
    };

    if (this.fields.recordId.value) {
      data.id = this.fields.recordId.value;
    }

    return data;
  }
}