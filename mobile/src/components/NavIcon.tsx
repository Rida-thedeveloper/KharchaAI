import React from 'react';
import { Platform, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface NavIconProps {
  name: 'home' | 'statistic' | 'mic' | 'history' | 'profile';
  size?: number;
  color: string;
}

export const NavIcon: React.FC<NavIconProps> = ({ name, size = 20, color }) => {
  if (Platform.OS === 'web') {
    switch (name) {
      case 'home':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
            <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
          </svg>
        );
      case 'statistic':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
            <path d="M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z" />
          </svg>
        );
      case 'mic':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
          </svg>
        );
      case 'history':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
            <path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z" />
          </svg>
        );
      case 'profile':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
          </svg>
        );
    }
  }

  // Native fallback to Ionicons
  const ioniconName =
    name === 'home'
      ? 'home'
      : name === 'statistic'
      ? 'trending-up'
      : name === 'mic'
      ? 'mic'
      : name === 'history'
      ? 'time'
      : 'person';

  return <Ionicons name={ioniconName as any} size={size} color={color} />;
};
