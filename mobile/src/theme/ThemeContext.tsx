import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DARK_COLORS,
  DARK_GRADIENTS,
  LIGHT_COLORS,
  LIGHT_GRADIENTS,
  type ThemeColors,
  type ThemeGradients,
  type ThemeMode,
  type ThemePreference,
} from './palette';

const STORAGE_KEY = 'kharcha_theme_preference';

export interface AppTheme {
  mode: ThemeMode;
  isDark: boolean;
  preference: ThemePreference;
  colors: ThemeColors;
  gradients: ThemeGradients;
  setPreference: (preference: ThemePreference) => void;
  toggle: () => void;
}

const buildTheme = (mode: ThemeMode) => ({
  mode,
  isDark: mode === 'dark',
  colors: mode === 'dark' ? DARK_COLORS : LIGHT_COLORS,
  gradients: mode === 'dark' ? DARK_GRADIENTS : LIGHT_GRADIENTS,
});

const ThemeContext = createContext<AppTheme>({
  ...buildTheme('light'),
  preference: 'light',
  setPreference: () => undefined,
  toggle: () => undefined,
});

export const ThemeProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const systemScheme = useColorScheme();
  // Light-first to match the light lavender/white aesthetic in the user reference designs
  const [preference, setPreferenceState] = useState<ThemePreference>('light');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (stored === 'dark' || stored === 'light' || stored === 'system') setPreferenceState(stored);
      })
      .catch(() => undefined);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const mode: ThemeMode =
    preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;

  const value = useMemo<AppTheme>(
    () => ({
      ...buildTheme(mode),
      preference,
      setPreference,
      toggle: () => setPreference(mode === 'dark' ? 'light' : 'dark'),
    }),
    [mode, preference, setPreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);

/**
 * Memoised, theme-aware StyleSheet factory.
 * Usage: const styles = useThemedStyles(makeStyles);
 */
export function useThemedStyles<T>(factory: (theme: AppTheme) => T): T {
  const theme = useTheme();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => factory(theme), [theme.mode, factory]);
}
