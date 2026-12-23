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
        const activeBedId = saved.activeBedId || saved.beds[0].id;
        const normalizedRecords = Array.isArray(saved.records)
          ? saved.records.map((r) => this._normalizeRecord(r, { fallbackBedId: activeBedId }))
          : [];

        this.state = {
          beds: saved.beds,
          activeBedId,
          records: normalizedRecords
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
    this.state = {
      ...this.state,
      activeBedId: bedId
    };
    await this.persist();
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

    const currentBeds = Array.isArray(this.state.beds) ? this.state.beds : [];
    this.state = {
      ...this.state,
      beds: [...currentBeds, newBed],
      activeBedId: newBed.id
    };

    await this.persist();
  }

  async renameActiveBed(newName) {
    const cleanName = String(newName || "").trim();
    const bed = this.getActiveBed();
    if (!bed || !cleanName) return;

    this.state = {
      ...this.state,
      beds: this.state.beds.map((b) => (b.id === bed.id ? { ...b, name: cleanName } : b))
    };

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

    this.state = {
      ...this.state,
      beds: this.state.beds.map((b) =>
        b.id === bed.id ? { ...b, rows: cleanRows, cols: cleanCols } : b
      )
    };

    await this.persist();
  }

  getActiveBed() {
    if (!Array.isArray(this.state.beds) || this.state.beds.length === 0) {
      this.state = {
        ...this.state,
        beds: [{ id: "bed-1", name: "Canteiro Principal", rows: 3, cols: 3 }],
        activeBedId: "bed-1"
      };
    }
    return (
      this.state.beds.find((b) => b.id === this.state.activeBedId) ||
      this.state.beds[0]
    );
  }

  getActiveRecordsForBed(bedId) {
    return (this.state.records || []).filter((r) => r.bedId === bedId && !r.archived);
  }

  getActiveRecordsForQuadrant(bedId, quadrant) {
    if (!quadrant || quadrant === "SEM") return [];
    return (this.state.records || []).filter(
      (r) => r.bedId === bedId && r.quadrant === quadrant && !r.archived
    );
  }

  _normalizeRecord(raw = {}, { idOverride = null, fallbackBedId = null, createdAtOverride = null, batchIdOverride = null } = {}) {
    const activeBed =
      (typeof this.getActiveBed === "function" ? this.getActiveBed() : null) ||
      this.state?.beds?.[0] ||
      null;

    const status = String(raw.status || "canteiro").trim();
    const method = String(raw.method || (status === "sementeira" ? "sementeira" : "direto")).trim();
    const quadrant =
      status === "sementeira" && method === "sementeira"
        ? "SEM"
        : String(raw.quadrant || "SEM").trim() || "SEM";

    const isSeedlingRecord =
      status === "sementeira" || ((!quadrant || quadrant === "SEM") && status !== "canteiro");

    const bedId = isSeedlingRecord
      ? null
      : String(raw.bedId || fallbackBedId || activeBed?.id || "bed-1").trim();

    const isSeedlingMethod = method === "sementeira";
    const shouldArchive =
      typeof raw.archived === "boolean"
        ? raw.archived
        : status === "colhido" || status === "falhou";

    const existingRecord =
      !idOverride && raw.id && Array.isArray(this.state?.records)
        ? this.state.records.find((r) => r.id === raw.id) || null
        : null;

    const id =
      idOverride ||
      (raw.id ? String(raw.id).trim() : "") ||
      `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const nowISO = new Date().toISOString();

    return {
      id,
      batchId: batchIdOverride ?? raw.batchId ?? existingRecord?.batchId ?? null,
      bedId,
      quadrant,
      crop: String(raw.crop || "").trim(),
      status,
      method,
      plantDate: String(raw.plantDate || existingRecord?.plantDate || "").trim(),
      transplantDate: isSeedlingMethod ? String(raw.transplantDate || "").trim() : "",
      seedlingSize: isSeedlingMethod ? String(raw.seedlingSize || "").trim() : "",
      harvestDate: status === "colhido" ? String(raw.harvestDate || "").trim() : "",
      failureDate: status === "falhou" ? String(raw.failureDate || "").trim() : "",
      failureReason: status === "falhou" ? String(raw.failureReason || "").trim() : "",
      substrate: String(raw.substrate || "").trim(),
      notes: String(raw.notes || "").trim(),
      archived: shouldArchive,
      createdAt: createdAtOverride || existingRecord?.createdAt || raw.createdAt || nowISO,
      updatedAt: nowISO
    };
  }

  async deleteActiveBed(bedId) {
    const beds = Array.isArray(this.state?.beds) ? this.state.beds : [];
    const currentActive = this.getActiveBed();
    const targetId = bedId || currentActive?.id;
    if (!targetId) return;

    const filteredBeds = beds.filter((b) => b.id !== targetId);

    const remainingBeds =
      filteredBeds.length > 0
        ? filteredBeds
        : [
            {
              id: `bed-${Date.now()}`,
              name: "Canteiro Principal (1,2m²)",
              rows: 3,
              cols: 3
            }
          ];

    const nextActiveBedId =
      this.state.activeBedId === targetId
        ? remainingBeds[0].id
        : this.state.activeBedId;

    const isSeedling = (r) =>
      r.status === "sementeira" || (r.quadrant === "SEM" && r.status !== "canteiro");

    const remainingRecords = (Array.isArray(this.state?.records) ? this.state.records : []).filter(
      (r) => isSeedling(r) || r.bedId !== targetId
    );

    this.state = {
      ...this.state,
      beds: remainingBeds,
      activeBedId: nextActiveBedId,
      records: remainingRecords
    };

    await this.persist();
  }

  async saveRecord(recordData = {}) {
    const { quantity: _ignoredQty, applyToBatch: _ignoredBatch, ...cleanInput } = recordData || {};
    const normalized = this._normalizeRecord(cleanInput);

    const currentRecords = Array.isArray(this.state?.records) ? this.state.records : [];
    const exists = currentRecords.some((r) => r.id === normalized.id);

    const nextRecords = exists
      ? currentRecords.map((r) => (r.id === normalized.id ? normalized : r))
      : [normalized, ...currentRecords];

    this.state = {
      ...this.state,
      records: nextRecords
    };

    await this.persist();
    return normalized;
  }

  async saveManyRecords(baseData = {}, quantity = 1) {
    const count =
      Number.isFinite(Number(quantity)) && Number(quantity) > 1
        ? Math.min(Math.floor(Number(quantity)), 500)
        : 1;

    const { quantity: _ignoredQty, id: _ignoredId, applyToBatch: _ignoredBatch, ...cleanBase } = baseData || {};

    const activeBed =
      (typeof this.getActiveBed === "function" ? this.getActiveBed() : null) ||
      this.state?.beds?.[0] ||
      null;

    const baseTimestamp = Date.now();
    const sharedCreatedAt = new Date(baseTimestamp).toISOString();
    const sharedBatchId = count > 1 ? `batch-${baseTimestamp}-${Math.random().toString(36).slice(2, 7)}` : null;

    if (count === 1) {
      return this.saveRecord({
        ...cleanBase,
        createdAt: sharedCreatedAt,
        batchId: null
      });
    }

    const createdRecords = [];

    for (let i = 0; i < count; i += 1) {
      const idOverride = `rec-${baseTimestamp}-${i}-${Math.random().toString(36).slice(2, 6)}`;
      createdRecords.push(
        this._normalizeRecord(cleanBase, {
          idOverride,
          fallbackBedId: activeBed?.id || "bed-1",
          createdAtOverride: sharedCreatedAt,
          batchIdOverride: sharedBatchId
        })
      );
    }

    const currentRecords = Array.isArray(this.state?.records) ? this.state.records : [];
    this.state = {
      ...this.state,
      records: [...createdRecords, ...currentRecords]
    };

    await this.persist();
    return createdRecords;
  }

  async updateManyRecords(ids = [], patchData = {}) {
    const targetIds = new Set(Array.isArray(ids) ? ids.filter(Boolean) : []);
    if (!targetIds.size) return [];

    const currentRecords = Array.isArray(this.state?.records) ? this.state.records : [];
    const activeBed = this.getActiveBed();
    const updated = [];

    const nextRecords = currentRecords.map((rec) => {
      if (!targetIds.has(rec.id)) return rec;

      const merged = this._normalizeRecord(
        {
          ...rec,
          ...patchData,
          id: rec.id,
          batchId: rec.batchId || patchData.batchId || null,
          createdAt: rec.createdAt
        },
        {
          idOverride: rec.id,
          fallbackBedId: rec.bedId || activeBed?.id || "bed-1",
          createdAtOverride: rec.createdAt,
          batchIdOverride: rec.batchId || patchData.batchId || null
        }
      );
      updated.push(merged);
      return merged;
    });

    this.state = {
      ...this.state,
      records: nextRecords
    };

    await this.persist();
    return updated;
  }

  async archiveRecord(recordId) {
    const exists = (this.state.records || []).some((r) => r.id === recordId);
    if (!exists) return;

    this.state = {
      ...this.state,
      records: this.state.records.map((r) =>
        r.id === recordId ? { ...r, archived: true, updatedAt: new Date().toISOString() } : r
      )
    };
    await this.persist();
  }

  async replaceAll(newData) {
    const nextBeds =
      Array.isArray(newData?.beds) && newData.beds.length ? newData.beds : this.state.beds;
    const nextActiveBedId = newData?.activeBedId || (nextBeds?.[0]?.id ?? "bed-1");
    const nextRecords = Array.isArray(newData?.records)
      ? newData.records.map((r) => this._normalizeRecord(r, { fallbackBedId: nextActiveBedId }))
      : [];

    this.state = {
      beds: nextBeds,
      activeBedId: nextActiveBedId,
      records: nextRecords
    };
    await this.persist();
  }
}