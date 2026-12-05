import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {
  getFunctions,
  httpsCallable,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-functions.js';

export const firebaseConfig = {
  apiKey: 'AIzaSyAtrgZaKNvsIdYpZ2m7xlCNTxp2oqozuaY',
  authDomain: 'daily-planner-project-a.firebaseapp.com',
  projectId: 'daily-planner-project-a',
  storageBucket: 'daily-planner-project-a.firebasestorage.app',
  messagingSenderId: '1094751083021',
  appId: '1:1094751083021:web:065bfad5da2a186549d344',
};

const appCheckSiteKey = '6LcPFy8uAAAAAIfh0RmK6iC8bnsXQ4URADLOka-Z';

export const firebaseApp = initializeApp(firebaseConfig);

if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

export const appCheck = appCheckSiteKey
  ? initializeAppCheck(firebaseApp, {
    provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  })
  : null;

export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export const functionsClient = getFunctions(firebaseApp, 'asia-east1');

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function userCollection(uid, name) {
  return collection(db, 'users', uid, name);
}

export function userDoc(uid, colName, docId) {
  return doc(db, 'users', uid, colName, docId);
}

export {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getRedirectResult,
  httpsCallable,
  onAuthStateChanged,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateDoc,
  writeBatch,
};
