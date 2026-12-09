export class Store {
  constructor(storageService) {
    this.storage = storageService;
    this.listeners = new Set();
    this.state = {
      beds: [{ id: "bed-1", name: "Canteiro Principal (1,2m²)", rows: 3, cols: 3 }],
      activeBedId: "bed-1",
      records: []
    };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const listener of this.listeners) {
      try {
        listener(this.state);
      } catch (err) {
        console.error("Erro em listener da Store:", err);
      }
    }
  }

  async init() {
    try {
      const saved = this.storage ? await this.storage.load() : null;
      if (saved && Array.isArray(saved.beds) && saved.beds.length > 0) {
        this.state = {
          beds: saved.beds,
          activeBedId: saved.activeBedId || saved.beds[0].id,
          records: Array.isArray(saved.records) ? saved.records : []
        };
      }
    } catch (err) {
      console.warn("Falha ao carregar dados salvos, usando estado inicial:", err);
    }
    this.notify();
  }

  async persist() {
    try {
      if (this.storage) {
        await this.storage.save(this.state);
      }
    } catch (err) {
      console.warn("Falha ao persistir estado:", err);
    }
    this.notify();
  }

  async setActiveBed(bedId) {
    this.state.activeBedId = bedId;
    this.persist();
  }

  async addBed(name, rows = 3, cols = 3) {
    const cleanName = String(name || "").trim();
    if (!cleanName) return;

    const cleanRows = Math.min(8, Math.max(1, parseInt(rows, 10) || 3));
    const cleanCols = Math.min(8, Math.max(1, parseInt(cols, 10) || 3));

    const newBed = {
      id: `bed-${Date.now()}`,
      name: cleanName,
      rows: cleanRows,
      cols: cleanCols
    };

    this.state.beds = Array.isArray(this.state.beds) ? [...this.state.beds, newBed] : [newBed];
    this.state.activeBedId = newBed.id;

    await this.persist();
  }

  async renameActiveBed(newName) {
    const cleanName = String(newName || "").trim();
    const bed = this.getActiveBed();
    if (!bed || !cleanName) return;

    bed.name = cleanName;
    await this.persist();
  }

  async resizeActiveBed(rows, cols) {
    const parsedRows = parseInt(rows, 10);
    const parsedCols = parseInt(cols, 10);

    const cleanRows = Number.isNaN(parsedRows)
      ? 3
      : Math.min(8, Math.max(1, parsedRows));

    const cleanCols = Number.isNaN(parsedCols)
      ? 3
      : Math.min(8, Math.max(1, parsedCols));

    const bed = this.getActiveBed();
    if (!bed) return;

    bed.rows = cleanRows;
    bed.cols = cleanCols;

    await this.persist();
  }

  async deleteActiveBed(bedId = null) {
    const targetId = bedId || this.getActiveBed()?.id;
    if (!targetId || !Array.isArray(this.state.beds)) return;

    const remainingBeds = this.state.beds.filter((b) => b.id !== targetId);
    this.state.records = (this.state.records || []).filter((r) => r.bedId !== targetId);

    if (remainingBeds.length > 0) {
      this.state.beds = remainingBeds;
      if (this.state.activeBedId === targetId) {
        this.state.activeBedId = remainingBeds[0].id;
      }
    } else {
      const fallbackBed = {
        id: `bed-${Date.now()}`,
        name: "Canteiro 1",
        rows: 3,
        cols: 3
      };
      this.state.beds = [fallbackBed];
      this.state.activeBedId = fallbackBed.id;
    }

    await this.persist();
  }

  getActiveBed() {
    if (!Array.isArray(this.state.beds) || this.state.beds.length === 0) {
      this.state.beds = [{ id: "bed-1", name: "Canteiro Principal", rows: 3, cols: 3 }];
      this.state.activeBedId = "bed-1";
    }
    return (
      this.state.beds.find((b) => b.id === this.state.activeBedId) ||
      this.state.beds[0]
    );
  }

  getActiveRecordsForBed(bedId) {
    return (this.state.records || []).filter((r) => r.bedId === bedId && !r.archived);
  }

  async saveRecord(recordData) {
    const normalizedStatus = String(recordData.status || "").trim().toLowerCase();
    const shouldArchive = normalizedStatus === "colhido" || normalizedStatus === "falhou";

    const idx = this.state.records.findIndex((r) => r.id === recordData.id);
    if (idx >= 0) {
      this.state.records[idx] = {
        ...this.state.records[idx],
        ...recordData,
        archived: shouldArchive
      };
    } else {
      this.state.records.push({
        ...recordData,
        id: `rec-${Date.now()}`,
        bedId: this.getActiveBed().id,
        archived: shouldArchive
      });
    }
    await this.persist();
  }

  async archiveRecord(recordId) {
    const record = this.state.records.find((r) => r.id === recordId);
    if (record) {
      record.archived = true;
      await this.persist();
    }
  }

  async replaceAll(newData) {
    this.state = {
      beds: Array.isArray(newData.beds) && newData.beds.length ? newData.beds : this.state.beds,
      activeBedId: newData.activeBedId || (newData.beds?.[0]?.id ?? "bed-1"),
      records: Array.isArray(newData.records) ? newData.records : []
    };
    await this.persist();
  }
}