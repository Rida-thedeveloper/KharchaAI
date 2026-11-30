import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { setIdTokenProvider } from '../services/apiClient';
import { initializeFirebaseAuth } from '../services/firebase';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  configurationError: string | null;
  operationError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getAuthMessage(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : '';
  const messages: Record<string, string> = {
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/user-not-found': 'No account was found for this email.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/email-already-in-use': 'An account already uses this email. Try signing in.',
    'auth/weak-password': 'Choose a stronger password (at least 6 characters).',
    'auth/missing-password': 'Enter your password.',
    'auth/too-many-requests': 'Too many attempts. Wait a little and try again.',
    'auth/network-request-failed': 'Could not connect to Firebase. Check your internet connection.',
    'auth/operation-not-allowed': 'Email and password sign-in is not enabled for this Firebase project.',
    'auth/configuration-not-found': 'Firebase Authentication is not configured for this project.',
  };
  return messages[code] ?? 'Authentication failed. Check your details and try again.';
}

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [auth, setAuth] = useState<Auth | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [configurationError, setConfigurationError] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    void initializeFirebaseAuth().then((result) => {
      if (!active) return;
      setAuth(result.auth);
      setConfigurationError(result.error);
      if (!result.auth) {
        setIsLoading(false);
        return;
      }

      unsubscribe = onAuthStateChanged(
        result.auth,
        (currentUser) => {
          if (!active) return;
          setUser(currentUser);
          if (currentUser) {
            setIdTokenProvider(async () => {
              const activeUser = result.auth?.currentUser;
              return activeUser ? activeUser.getIdToken() : null;
            });
          } else {
            setIdTokenProvider(undefined);
          }
          setIsLoading(false);
        },
        () => {
          if (!active) return;
          setIdTokenProvider(undefined);
          setUser(null);
          setOperationError('Could not restore the sign-in state. Please sign in again.');
          setIsLoading(false);
        },
      );
    }).catch(() => {
      if (!active) return;
      setConfigurationError('Firebase could not initialize. Check the Expo configuration.');
      setIsLoading(false);
    });

    return () => {
      active = false;
      unsubscribe?.();
      setIdTokenProvider(undefined);
    };
  }, []);

  const runAuthAction = useCallback(async (action: () => Promise<unknown>) => {
    setOperationError(null);
    if (!auth) {
      const message = configurationError ?? 'Firebase Authentication is not configured.';
      setOperationError(message);
      throw new Error(message);
    }
    try {
      await action();
    } catch (error) {
      const message = getAuthMessage(error);
      setOperationError(message);
      throw new Error(message);
    }
  }, [auth, configurationError]);

  const signIn = useCallback((email: string, password: string) =>
    runAuthAction(() => signInWithEmailAndPassword(auth!, email.trim(), password)), [auth, runAuthAction]);
  const signUp = useCallback((email: string, password: string) =>
    runAuthAction(() => createUserWithEmailAndPassword(auth!, email.trim(), password)), [auth, runAuthAction]);
  const signOut = useCallback(() => runAuthAction(() => firebaseSignOut(auth!)), [auth, runAuthAction]);
  const clearError = useCallback(() => setOperationError(null), []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isLoading,
    configurationError,
    operationError,
    signIn,
    signUp,
    signOut,
    clearError,
  }), [user, isLoading, configurationError, operationError, signIn, signUp, signOut, clearError]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
