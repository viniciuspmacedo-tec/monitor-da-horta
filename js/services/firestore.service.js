import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { normalizeSeedCatalog } from "../data/seeds.catalog.js";

export class FirestoreStorageService {
  constructor(firebaseApp, authService, fallbackStorage = null) {
    this.db = getFirestore(firebaseApp);
    this.authService = authService;
    this.fallbackStorage = fallbackStorage;
  }

  getStateDocRef() {
    const uid = this.authService?.getUid();
    if (!uid) return null;
    return doc(this.db, "users", uid, "horta", "state");
  }

  async load() {
    const ref = this.getStateDocRef();
    if (!ref) {
      return this.fallbackStorage ? await this.fallbackStorage.load() : null;
    }

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        const normalized = {
          beds: Array.isArray(data.beds) ? data.beds : [],
          activeBedId: data.activeBedId || data.beds?.[0]?.id || "bed-1",
          records: Array.isArray(data.records) ? data.records : [],
          seedCatalog: normalizeSeedCatalog(data.seedCatalog)
        };
        if (this.fallbackStorage) {
          await this.fallbackStorage.save(normalized);
        }
        return normalized;
      }

      const localData = this.fallbackStorage ? await this.fallbackStorage.load() : null;
      if (localData && Array.isArray(localData.beds) && localData.beds.length > 0) {
        await this.save(localData);
        return localData;
      }

      return null;
    } catch (err) {
      console.warn("Falha ao carregar do Firestore, usando cache local:", err);
      return this.fallbackStorage ? await this.fallbackStorage.load() : null;
    }
  }

  async save(state) {
    if (this.fallbackStorage) {
      await this.fallbackStorage.save(state);
    }

    const ref = this.getStateDocRef();
    if (!ref) return;

    const payload = {
      beds: Array.isArray(state.beds) ? state.beds : [],
      activeBedId: state.activeBedId || state.beds?.[0]?.id || "bed-1",
      records: Array.isArray(state.records) ? state.records : [],
      seedCatalog: normalizeSeedCatalog(state.seedCatalog),
      updatedAt: serverTimestamp()
    };

    await setDoc(ref, payload, { merge: false });
  }
}