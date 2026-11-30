import { getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import { Platform } from 'react-native';

export interface FirebaseAuthInitialization {
  auth: Auth | null;
  error: string | null;
}

type ReactNativeAuthModule = typeof import('firebase/auth') & {
  getReactNativePersistence: (storage: unknown) => import('firebase/auth').Persistence;
};

let initialization: Promise<FirebaseAuthInitialization> | undefined;

function readFirebaseConfig(): { config: FirebaseOptions | null; missing: string[] } {
  const useEmulators = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS?.trim().toLowerCase() === 'true';
  const emulatorProjectId = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_PROJECT_ID?.trim();
  const authEmulatorUrl = process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL?.trim();
  const config: FirebaseOptions = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim(),
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
    projectId: useEmulators ? emulatorProjectId : process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim(),
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
  };
  const required: Array<keyof FirebaseOptions> = ['apiKey', 'authDomain', 'projectId', 'appId'];
  const publicVariableNames: Record<string, string> = {
    apiKey: 'EXPO_PUBLIC_FIREBASE_API_KEY',
    authDomain: 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    projectId: 'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    appId: 'EXPO_PUBLIC_FIREBASE_APP_ID',
  };
  const missing: string[] = required
    .filter((key) => !config[key])
    .map((key) => publicVariableNames[key] ?? key);
  if (useEmulators && emulatorProjectId !== 'demo-kharchaai-local') {
    missing.push('EXPO_PUBLIC_FIREBASE_EMULATOR_PROJECT_ID (must be demo-kharchaai-local)');
  }
  if (useEmulators) {
    try {
      const endpoint = new URL(authEmulatorUrl ?? '');
      const localHosts = ['localhost', '127.0.0.1', '[::1]', '::1'];
      if (endpoint.protocol !== 'http:' || !localHosts.includes(endpoint.hostname) || endpoint.port !== '9099') {
        missing.push('EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL (must use local Auth Emulator at port 9099)');
      }
    } catch {
      missing.push('EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL (must use local Auth Emulator at port 9099)');
    }
  }
  return { config: missing.length === 0 ? config : null, missing };
}

async function initializeConfiguredAuth(): Promise<FirebaseAuthInitialization> {
  const { config, missing } = readFirebaseConfig();
  if (!config) {
    return {
      auth: null,
      error: `Firebase is not configured. Set the Expo variables for: ${missing.join(', ')}.`,
    };
  }

  try {
    const app = getApps().find((existingApp) => existingApp.name === '[DEFAULT]')
      ?? initializeApp(config);
    if (app.options.projectId !== config.projectId) {
      return {
        auth: null,
        error: 'Firebase was initialized for a different project. Fully restart the app to change emulator mode.',
      };
    }

    if (Platform.OS === 'web') {
      const { getAuth } = await import('firebase/auth');
      const auth = getAuth(app);
      if (process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS?.trim().toLowerCase() === 'true') {
        const { connectAuthEmulator } = await import('firebase/auth');
        connectAuthEmulator(auth, process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL!.trim());
      }
      return { auth, error: null };
    }

    const authSdk = await import('firebase/auth') as unknown as ReactNativeAuthModule;
    if (typeof authSdk.getReactNativePersistence !== 'function') {
      return {
        auth: null,
        error: 'Firebase native persistence is unavailable in this app build.',
      };
    }
    const asyncStorage = await import('@react-native-async-storage/async-storage');
    const auth = authSdk.initializeAuth(app, {
      persistence: authSdk.getReactNativePersistence(asyncStorage.default),
    });
    if (process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS?.trim().toLowerCase() === 'true') {
      const { connectAuthEmulator } = await import('firebase/auth');
      connectAuthEmulator(auth, process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL!.trim());
    }
    return { auth, error: null };
  } catch {
    return {
      auth: null,
      error: 'Firebase could not initialize. Check the public Expo configuration and installed app setup.',
    };
  }
}

/** Initialize Firebase once. Missing configuration is returned as state, not thrown at import time. */
export function initializeFirebaseAuth(): Promise<FirebaseAuthInitialization> {
  initialization ??= initializeConfiguredAuth();
  return initialization;
}
