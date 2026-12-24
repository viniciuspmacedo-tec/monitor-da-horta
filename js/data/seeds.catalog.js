function toNullableInt(value) {
  if (value === "" || value === null || value === undefined) return null;
  const num = Number.parseInt(String(value), 10);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

export function normalizeSeedItem(raw = {}) {
  const name = String(typeof raw === "string" ? raw : raw?.name || "").trim();
  if (!name) return null;

  const method = raw?.defaultMethod === "direto" ? "direto" : "sementeira";
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return {
    id: String(raw?.id || `seed-${slug || "item"}-${Date.now().toString(36)}`).trim(),
    name,
    defaultMethod: method,
    germinationDaysMin: toNullableInt(raw?.germinationDaysMin),
    germinationDaysMax: toNullableInt(raw?.germinationDaysMax),
    transplantDaysMin: toNullableInt(raw?.transplantDaysMin),
    transplantDaysMax: toNullableInt(raw?.transplantDaysMax),
    cycleDaysMin: toNullableInt(raw?.cycleDaysMin),
    cycleDaysMax: toNullableInt(raw?.cycleDaysMax)
  };
}

export function normalizeSeedCatalog(rawList = []) {
  const map = new Map();
  const source = Array.isArray(rawList) ? rawList : [];

  for (const item of source) {
    const normalized = normalizeSeedItem(item);
    if (!normalized) continue;

    const key = normalized.name.toLowerCase();
    if (map.has(key)) continue;

    map.set(key, normalized);
  }

  return Array.from(map.values());
}