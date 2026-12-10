import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

export class AuthService {
  constructor(firebaseApp) {
    this.auth = getAuth(firebaseApp);
    this.currentUser = null;
  }

  onAuthChange(callback) {
    return onAuthStateChanged(this.auth, (user) => {
      this.currentUser = user || null;
      callback(this.currentUser);
    });
  }

  async login(email, password) {
    const credential = await signInWithEmailAndPassword(
      this.auth,
      String(email || "").trim(),
      String(password || "")
    );
    this.currentUser = credential.user;
    return credential.user;
  }

  async logout() {
    await signOut(this.auth);
    this.currentUser = null;
  }

  getUid() {
    return this.currentUser?.uid || null;
  }
}