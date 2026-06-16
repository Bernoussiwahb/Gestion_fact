// ============================================
// src/hooks/useAuth.js
// Gestion de l'authentification Firebase + rôles (avec fallback local)
// ============================================
import { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  doc,
  getDoc,
  setDoc,
} from '../services/firebase';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Écoute les changements d'état d'authentification
    const unsubscribe = onAuthStateChanged(null, async (firebaseUser) => {
      if (firebaseUser) {
        // Récupère le rôle depuis Firestore ou fallback local
        try {
          const userDoc = await getDoc(doc(null, 'users', firebaseUser.uid));
          const role = userDoc && userDoc.exists && userDoc.exists()
            ? userDoc.data().role
            : 'user';
          setUser(firebaseUser);
          setUserRole(role);
        } catch (error) {
          // Si on est en mode local, récupère le rôle depuis le localStorage
          const stored = localStorage.getItem('factureai_local_auth');
          if (stored) {
            const auth = JSON.parse(stored);
            setUserRole(auth.role || 'user');
          }
          setUser(firebaseUser);
        }
      } else {
        setUser(null);
        setUserRole(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  /**
   * Connexion avec email et mot de passe
   */
  const login = async (email, password) => {
    const result = await signInWithEmailAndPassword(null, email, password);
    return result;
  };

  /**
   * Déconnexion
   */
  const logout = () => signOut(null);

  /**
   * Création de compte (admin uniquement)
   */
  const register = async (email, password, nom, role = 'user') => {
    const result = await createUserWithEmailAndPassword(null, email, password);
    // Enregistre le profil dans Firestore ou fallback local
    try {
      await setDoc(doc(null, 'users', result.user.uid), {
        nom,
        email,
        role,
        created_at: new Date().toISOString(),
      });
    } catch (error) {
      console.warn('Impossible d\'enregistrer le profil:', error);
    }
    return result;
  };

  const value = {
    user,
    userRole,
    loading,
    login,
    logout,
    register,
    isAdmin: userRole === 'admin',
    isUser: userRole === 'user' || userRole === 'admin',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

/**
 * Hook pour utiliser l'authentification dans n'importe quel composant
 * Usage : const { user, login, logout, isAdmin } = useAuth();
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return context;
};

export default useAuth;
