import { STATUS_LABELS, FAILURE_REASONS, formatDateBR } from "../services/horta.service.js";

export class HistoryView {
  constructor({ listEl, searchInput, statusSelect, onEditRecord }) {
    this.listEl = listEl;
    this.searchInput = searchInput;
    this.statusSelect = statusSelect;
    this.onEditRecord = onEditRecord;
    this.lastRecords = [];

    this.searchInput?.addEventListener("input", () => this.render(this.lastRecords));
    this.statusSelect?.addEventListener("change", () => this.render(this.lastRecords));
  }

  render(records = []) {
    this.lastRecords = Array.isArray(records) ? records : [];
    const term = (this.searchInput?.value || "").trim().toLowerCase();
    const statusFilter = this.statusSelect?.value || "all";

    const filtered = this.lastRecords
      .filter((r) => statusFilter === "all" || r.status === statusFilter)
      .filter((r) => {
        if (!term) return true;
        return (
          (r.crop || "").toLowerCase().includes(term) ||
          (r.quadrant || "").toLowerCase().includes(term) ||
          (r.notes && r.notes.toLowerCase().includes(term))
        );
      })
      .sort((a, b) => (b.plantDate || "").localeCompare(a.plantDate || ""));

    if (!this.listEl) return;

    if (!filtered.length) {
      this.listEl.innerHTML = `<p class="subtitle">Nenhum registro encontrado para os filtros atuais.</p>`;
      return;
    }

    this.listEl.innerHTML = "";
    for (const rec of filtered) {
      const item = document.createElement("article");
      item.className = "history-item";

      const extraDetails = [];
      if (rec.method === "sementeira" && rec.transplantDate) {
        extraDetails.push(`Transferido em ${formatDateBR(rec.transplantDate)}`);
      }
      if (rec.status === "colhido" && rec.harvestDate) {
        extraDetails.push(`Colhido em ${formatDateBR(rec.harvestDate)}`);
      }
      if (rec.status === "falhou") {
        const reason = FAILURE_REASONS[rec.failureReason] || "Motivo não especificado";
        extraDetails.push(`Falha (${formatDateBR(rec.failureDate)}): ${reason}`);
      }

      item.innerHTML = `
        <div>
          <div>
            <strong>${rec.quadrant} — ${this.escapeHTML(rec.crop)}</strong>
            <span class="badge badge--${rec.status}">${STATUS_LABELS[rec.status]}</span>
            ${rec.archived ? `<span class="badge badge--neutral">Ciclo Arquivado</span>` : ""}
          </div>
          <div class="quadrant-card__meta">
            Plantio: ${formatDateBR(rec.plantDate)} (${rec.method === "sementeira" ? "Sementeira" : "Direto"})
            ${extraDetails.length ? ` • ${extraDetails.join(" • ")}` : ""}
          </div>
          ${rec.notes ? `<p style="margin:0.4rem 0 0;font-size:0.875rem;white-space:pre-line;">${this.escapeHTML(rec.notes)}</p>` : ""}
        </div>
        <button class="btn btn--secondary" type="button">Editar</button>
      `;

      item.querySelector("button")?.addEventListener("click", () => this.onEditRecord?.(rec));
      this.listEl.appendChild(item);
    }
  }

  escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
  }
}