export const STATUS_LABELS = {
  sementeira: "Em Sementeira",
  canteiro: "No Canteiro",
  colhido: "Colhido",
  falhou: "Falhou"
};

export const FAILURE_REASONS = {
  nao_germinou: "Semente não germinou",
  pragas: "Ataque de pragas",
  fungos: "Doença fúngica / apodrecimento",
  clima: "Estresse climático",
  transplante: "Não resistiu ao transplante",
  outro: "Outro motivo"
};

export function generateCoordinates(rows = 4, cols = 4) {
  const coords = [];
  for (let r = 0; r < rows; r++) {
    const rowLetter = String.fromCharCode(65 + r);
    for (let c = 1; c <= cols; c++) {
      coords.push(`${rowLetter}${c}`);
    }
  }
  return coords;
}

export function calculateDaysElapsed(isoDate) {
  if (!isoDate) return 0;
  const start = new Date(`${isoDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = today - start;
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function formatDateBR(isoDate) {
  if (!isoDate) return "—";
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

export function getTodayISO() {
  return new Date().toISOString().slice(0, 10);
}

function getHourBucket(record) {
  const rawDate = record?.createdAt || record?.updatedAt;
  if (rawDate) {
    const parsed = new Date(rawDate);
    if (!Number.isNaN(parsed.getTime())) {
      const yyyy = parsed.getFullYear();
      const mm = String(parsed.getMonth() + 1).padStart(2, "0");
      const dd = String(parsed.getDate()).padStart(2, "0");
      const hh = String(parsed.getHours()).padStart(2, "0");
      return `${yyyy}-${mm}-${dd}T${hh}`;
    }
  }
  return `${record?.plantDate || ""}T00`;
}

export function getSeedlingBatchKey(record) {
  if (record?.batchId) {
    return `batch:${record.batchId}`;
  }
  const crop = (record?.crop || "").trim().toLowerCase();
  const method = record?.method || "sementeira";
  const plantDate = record?.plantDate || "";
  const hourBucket = getHourBucket(record);
  return [crop, method, plantDate, hourBucket].join("|");
}

export function getBatchRecords(records = [], targetRecord) {
  if (!targetRecord || !Array.isArray(records)) return [];
  if (targetRecord.batchId) {
    return records.filter((r) => !r.archived && r.batchId === targetRecord.batchId);
  }
  const targetKey = getSeedlingBatchKey(targetRecord);
  return records.filter((r) => !r.archived && getSeedlingBatchKey(r) === targetKey);
}

export function groupSimilarRecords(records = []) {
  const groupsMap = new Map();

  for (const record of records) {
    const status = record.status || "";
    const isSeedlingLike =
      status === "sementeira" || record.method === "sementeira";

    const outcomePart =
      status === "colhido"
        ? `colhido:${record.harvestDate || ""}`
        : status === "falhou"
          ? `falhou:${record.failureDate || ""}:${record.failureReason || ""}`
          : status === "canteiro"
            ? `canteiro:${record.transplantDate || ""}`
            : "sementeira";

    const key = isSeedlingLike
      ? `${getSeedlingBatchKey(record)}|${status}|${record.quadrant || "SEM"}|${outcomePart}`
      : [
          (record.crop || "").trim().toLowerCase(),
          status,
          record.quadrant || "SEM",
          record.method || "",
          record.plantDate || "",
          outcomePart
        ].join("|");

    if (!groupsMap.has(key)) {
      groupsMap.set(key, {
        key,
        sample: record,
        items: []
      });
    }
    groupsMap.get(key).items.push(record);
  }

  return Array.from(groupsMap.values());
}