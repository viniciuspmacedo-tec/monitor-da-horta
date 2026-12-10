import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

export const firebaseConfig = {
  apiKey: "AIzaSyCE1FvdNdIW-r7lognt0w7hcu8LUztajwI",
  authDomain: "spry-sequence-395623.firebaseapp.com",
  projectId: "spry-sequence-395623",
  storageBucket: "spry-sequence-395623.firebasestorage.app",
  messagingSenderId: "438033302333",
  appId: "1:438033302333:web:f3b6d3df6bd0912d8bbb54",
  measurementId: "G-5V9HX8K5KE"
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

export const firebaseApp = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;
