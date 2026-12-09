import { db, isConfigured } from "../config/firebase.js";
import { doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const LOCAL_KEY = "horta_m2_data_v1";

export class StorageService {
  constructor() {
    this.userId = null;
  }

  setUserId(uid) {
    this.userId = uid;
  }

  async load() {
    if (isConfigured && this.userId && db) {
      try {
        const ref = doc(db, "hortas", this.userId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data();
          localStorage.setItem(LOCAL_KEY, JSON.stringify(data));
          return data;
        }
      } catch (err) {
        console.warn("Falha ao ler do Firestore, usando cache local:", err);
      }
    }

    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  async save(stateData) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(stateData));

    if (isConfigured && this.userId && db) {
      const ref = doc(db, "hortas", this.userId);
      await setDoc(ref, {
        ...stateData,
        updatedAt: new Date().toISOString()
      });
    }
  }

  exportJSON(stateData) {
    const blob = new Blob([JSON.stringify(stateData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup-horta-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  importJSON(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target.result);
          if (!Array.isArray(parsed.beds) || !Array.isArray(parsed.records)) {
            throw new Error("Formato de backup inválido.");
          }
          resolve(parsed);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error("Erro ao ler o arquivo."));
      reader.readAsText(file);
    });
  }
}