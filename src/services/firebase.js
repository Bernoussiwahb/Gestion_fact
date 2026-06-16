// ============================================
// src/services/firebase.js
// Fallback Firebase / mode local si les variables d'environnement sont manquantes.
// ============================================
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword as firebaseSignInWithEmailAndPassword, signOut as firebaseSignOut, onAuthStateChanged as firebaseOnAuthStateChanged, createUserWithEmailAndPassword as firebaseCreateUserWithEmailAndPassword } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc as firestoreDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc as firestoreGetDoc,
  query as firestoreQuery,
  where as firestoreWhere,
  orderBy as firestoreOrderBy,
  onSnapshot as firestoreOnSnapshot,
  serverTimestamp,
  setDoc as firestoreSetDoc,
} from 'firebase/firestore';
import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';

const BASE_URL = process.env.REACT_APP_JSON_SERVER_URL || 'http://localhost:3001';
const api = axios.create({ baseURL: BASE_URL });

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.REACT_APP_FIREBASE_DATABASE_URL,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};

const hasFirebaseConfig = Object.values(firebaseConfig).every(
  (value) => typeof value === 'string' && value.length > 0 && !value.includes('your_')
);

let app = null;
let auth = null;
let db = null;
let useFirebase = false;

if (hasFirebaseConfig) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    useFirebase = true;
  } catch (error) {
    console.warn('Firebase non disponible. Passage en mode local.', error);
    useFirebase = false;
  }
} else {
  console.warn('Configuration Firebase manquante ou invalide. Passage en mode local.');
}

const LOCAL_USERS_KEY = 'factureai_local_users';
const LOCAL_AUTH_KEY = 'factureai_local_auth';
const authListeners = new Set();

const DEFAULT_USERS = [
  {
    uid: 'admin-demo',
    email: 'admin@demo.ma',
    password: 'demo1234',
    role: 'admin',
    nom: 'Admin Demo',
  },
  {
    uid: 'user-demo',
    email: 'user@demo.ma',
    password: 'demo1234',
    role: 'user',
    nom: 'Comptable Demo',
  },
];

const getStoredUsers = () => {
  const stored = localStorage.getItem(LOCAL_USERS_KEY);
  if (!stored) return DEFAULT_USERS;
  try {
    return JSON.parse(stored);
  } catch (error) {
    return DEFAULT_USERS;
  }
};

const setStoredUsers = (users) => {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
};

const getStoredAuth = () => {
  const stored = localStorage.getItem(LOCAL_AUTH_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored);
  } catch (error) {
    return null;
  }
};

const setStoredAuth = (payload) => {
  localStorage.setItem(LOCAL_AUTH_KEY, JSON.stringify(payload));
};

const clearStoredAuth = () => {
  localStorage.removeItem(LOCAL_AUTH_KEY);
};

const notifyAuthListeners = (user) => {
  authListeners.forEach((callback) => callback(user));
};

const localSignIn = async (_, email, password) => {
  const users = getStoredUsers();
  const found = users.find((user) => user.email === email && user.password === password);
  if (!found) {
    const error = new Error('auth/invalid-credentials');
    error.code = 'auth/invalid-credentials';
    throw error;
  }
  const authUser = { uid: found.uid, email: found.email };
  setStoredAuth({ user: authUser, role: found.role });
  notifyAuthListeners(authUser);
  return { user: authUser };
};

const localSignOut = async () => {
  clearStoredAuth();
  notifyAuthListeners(null);
  return { user: null };
};

const localCreateUser = async (_, email, password) => {
  const users = getStoredUsers();
  if (users.some((user) => user.email === email)) {
    const error = new Error('auth/email-already-in-use');
    error.code = 'auth/email-already-in-use';
    throw error;
  }
  const newUser = {
    uid: uuidv4(),
    email,
    password,
    role: 'admin',
    nom: 'Utilisateur Demo',
  };
  const nextUsers = [...users, newUser];
  setStoredUsers(nextUsers);
  const authUser = { uid: newUser.uid, email: newUser.email };
  setStoredAuth({ user: authUser, role: newUser.role });
  notifyAuthListeners(authUser);
  return { user: authUser };
};

const localOnAuthStateChanged = (_, callback) => {
  const stored = getStoredAuth();
  callback(stored?.user || null);
  authListeners.add(callback);
  return () => authListeners.delete(callback);
};

const localDoc = (_, collectionName, id) => ({ collectionName, id });

const localGetDoc = async (docRef) => {
  if (docRef.collectionName === 'users') {
    const users = getStoredUsers();
    const found = users.find((user) => user.uid === docRef.id);
    return {
      exists: () => Boolean(found),
      data: () => (found ? { role: found.role } : null),
    };
  }
  return { exists: () => false, data: () => null };
};

const localSetDoc = async (docRef, data) => {
  if (docRef.collectionName === 'users') {
    const users = getStoredUsers();
    const nextUsers = users.some((user) => user.uid === docRef.id)
      ? users.map((user) => (user.uid === docRef.id ? { ...user, ...data } : user))
      : [...users, { uid: docRef.id, ...data }];
    setStoredUsers(nextUsers);
  }
};

const localSubscribeToCollection = (collectionName, callback, orderField = 'created_at') => {
  const cancelSource = axios.CancelToken.source();
  const fetchData = async () => {
    try {
      const response = await api.get(`/${collectionName}`, { cancelToken: cancelSource.token });
      let data = Array.isArray(response.data) ? response.data : [];
      if (orderField) {
        data = [...data].sort((a, b) => {
          if (a[orderField] === b[orderField]) return 0;
          if (!a[orderField]) return 1;
          if (!b[orderField]) return -1;
          return a[orderField] < b[orderField] ? 1 : -1;
        });
      }
      callback(data);
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.warn('JSON server unavailable:', error.message);
        callback([]);
      }
    }
  };
  fetchData();
  return () => cancelSource.cancel('unsubscribe');
};

const localCreate = async (collectionName, data) => {
  const response = await api.post(`/${collectionName}`, {
    ...data,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
  return response.data.id;
};

const localUpdate = async (collectionName, id, data) => {
  await api.patch(`/${collectionName}/${id}`, {
    ...data,
    updated_at: new Date().toISOString(),
  });
};

const localRemove = async (collectionName, id) => {
  await api.delete(`/${collectionName}/${id}`);
};

const localGetById = async (collectionName, id) => {
  const response = await api.get(`/${collectionName}/${id}`);
  return response.data;
};

const localGetWhere = async (collectionName, field, operator, value) => {
  if (operator === '==') {
    const response = await api.get(`/${collectionName}?${field}=${encodeURIComponent(value)}`);
    return response.data;
  }
  const response = await api.get(`/${collectionName}`);
  return response.data;
};

export { auth, db, app };

export const signInWithEmailAndPassword = useFirebase
  ? firebaseSignInWithEmailAndPassword
  : localSignIn;

export const signOut = useFirebase ? firebaseSignOut : localSignOut;

export const onAuthStateChanged = useFirebase
  ? firebaseOnAuthStateChanged
  : localOnAuthStateChanged;

export const createUserWithEmailAndPassword = useFirebase
  ? firebaseCreateUserWithEmailAndPassword
  : localCreateUser;

export const doc = useFirebase ? firestoreDoc : localDoc;
export const getDoc = useFirebase ? firestoreGetDoc : localGetDoc;
export const setDoc = useFirebase ? firestoreSetDoc : localSetDoc;

export const subscribeToCollection = useFirebase
  ? (collectionName, callback, orderField = 'created_at') => {
      const q = firestoreQuery(
        collection(db, collectionName),
        firestoreOrderBy(orderField, 'desc')
      );
      return firestoreOnSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((docItem) => ({ id: docItem.id, ...docItem.data() }));
        callback(data);
      });
    }
  : localSubscribeToCollection;

export const create = useFirebase
  ? async (collectionName, data) => {
      const docRef = await addDoc(collection(db, collectionName), {
        ...data,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
      return docRef.id;
    }
  : localCreate;

export const update = useFirebase
  ? async (collectionName, id, data) => {
      const docRef = firestoreDoc(db, collectionName, id);
      await updateDoc(docRef, {
        ...data,
        updated_at: serverTimestamp(),
      });
    }
  : localUpdate;

export const remove = useFirebase
  ? async (collectionName, id) => {
      await deleteDoc(firestoreDoc(db, collectionName, id));
    }
  : localRemove;

export const getAll = useFirebase
  ? async (collectionName) => {
      const snapshot = await getDocs(collection(db, collectionName));
      return snapshot.docs.map((docItem) => ({ id: docItem.id, ...docItem.data() }));
    }
  : async (collectionName) => {
      const response = await api.get(`/${collectionName}`);
      return response.data;
    };

export const getById = useFirebase
  ? async (collectionName, id) => {
      const docRef = firestoreDoc(db, collectionName, id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) return { id: docSnap.id, ...docSnap.data() };
      return null;
    }
  : localGetById;

export const getWhere = useFirebase
  ? async (collectionName, field, operator, value) => {
      const q = firestoreQuery(
        collection(db, collectionName),
        firestoreWhere(field, operator, value)
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map((docItem) => ({ id: docItem.id, ...docItem.data() }));
    }
  : localGetWhere;

export default app;
