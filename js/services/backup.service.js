import { normalizeSeedCatalog } from "../data/seeds.catalog.js";

export class BackupService {
  exportToFile(state, filenamePrefix = "horta-backup") {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      beds: Array.isArray(state?.beds) ? state.beds : [],
      activeBedId: state?.activeBedId || state?.beds?.[0]?.id || "bed-1",
      records: Array.isArray(state?.records) ? state.records : [],
      seedCatalog: normalizeSeedCatalog(state?.seedCatalog)
    };

    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const dateStamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filenamePrefix}-${dateStamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
    return payload;
  }

  async parseFile(file) {
    if (!file) {
      throw new Error("Nenhum arquivo selecionado.");
    }

    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error("O arquivo selecionado não contém um JSON válido.");
    }

    if (!parsed || typeof parsed !== "object") {
      throw new Error("Estrutura de backup inválida.");
    }

    if (!Array.isArray(parsed.beds) || parsed.beds.length === 0) {
      throw new Error("O backup precisa conter ao menos um canteiro válido em 'beds'.");
    }

    const hasInvalidBed = parsed.beds.some(
      (b) => !b || typeof b !== "object" || !b.id || !b.name
    );
    if (hasInvalidBed) {
      throw new Error("Um ou mais canteiros no arquivo estão incompletos.");
    }

    if (!Array.isArray(parsed.records)) {
      throw new Error("O backup precisa conter a lista 'records'.");
    }

    const validBedIds = new Set(parsed.beds.map((b) => b.id));
    const activeBedId = validBedIds.has(parsed.activeBedId)
      ? parsed.activeBedId
      : parsed.beds[0].id;

    return {
      beds: parsed.beds,
      activeBedId,
      records: parsed.records,
      seedCatalog: normalizeSeedCatalog(parsed.seedCatalog)
    };
  }
}