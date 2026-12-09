const STORAGE_KEY = "horta_metro_quadrado_state_v1";

export class LocalStorageService {
  constructor(key = STORAGE_KEY) {
    this.key = key;
  }

  async load() {
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;

      return parsed;
    } catch (err) {
      console.warn("Erro ao ler dados do localStorage:", err);
      return null;
    }
  }

  async save(state) {
    try {
      const serialized = JSON.stringify(state);
      window.localStorage.setItem(this.key, serialized);
    } catch (err) {
      console.warn("Erro ao salvar dados no localStorage:", err);
      throw err;
    }
  }

  async clear() {
    try {
      window.localStorage.removeItem(this.key);
    } catch (err) {
      console.warn("Erro ao limpar dados do localStorage:", err);
    }
  }
}