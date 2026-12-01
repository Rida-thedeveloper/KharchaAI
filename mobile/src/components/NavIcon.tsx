import React from 'react';
import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type NavIconName =
  | 'home'
  | 'insights'
  | 'statistic'
  | 'mic'
  | 'transactions'
  | 'history'
  | 'settings'
  | 'profile';

interface NavIconProps {
  name: NavIconName;
  active?: boolean;
  size?: number;
  color: string;
}

export const NavIcon: React.FC<NavIconProps> = ({ name, active = false, size = 22, color }) => {
  if (Platform.OS === 'web') {
    switch (name) {
      case 'home':
        return active ? (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5z" />
          </svg>
        ) : (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M12 5.5l6 5.4V19h-4v-5h-4v5H6v-8.1l6-5.4M12 3L2 12h3v8h6v-5h2v5h6v-8h3L12 3z" />
          </svg>
        );

      case 'insights':
      case 'statistic':
        return active ? (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4L12 2zm6.5 13.5l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2 1.2-2.8zM4.5 15.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1 1-2.2z" />
          </svg>
        ) : (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4L12 2zm0 3.7L10.8 9.2 7.3 10.4l3.5 1.2 1.2 3.5 1.2-3.5 3.5-1.2-3.5-1.2L12 5.7zm6.5 9.8l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2 1.2-2.8zm-14 0l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1 1-2.2z" />
          </svg>
        );

      case 'mic':
        return (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
          </svg>
        );

      case 'transactions':
      case 'history':
        return active ? (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M19 2l-1.5 1.5L16 2l-1.5 1.5L13 2l-1.5 1.5L10 2 8.5 3.5 7 2 5.5 3.5 4 2v20l1.5-1.5L7 22l1.5-1.5L10 22l1.5-1.5L13 22l1.5-1.5L16 22l1.5-1.5L19 22V2zm-3 15H8v-2h8v2zm0-4H8v-2h8v2zm0-4H8V7h8v2z" />
          </svg>
        ) : (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M19 2l-1.5 1.5L16 2l-1.5 1.5L13 2l-1.5 1.5L10 2 8.5 3.5 7 2 5.5 3.5 4 2v20l1.5-1.5L7 22l1.5-1.5L10 22l1.5-1.5L13 22l1.5-1.5L16 22l1.5-1.5L19 22V2zm-2 16.5l-.5-.5H7.5l-.5.5V5.5l.5.5h9l.5-.5v13zm-8-3.5h6v-1.8H9V15zm0-3.5h6v-1.8H9v1.8zm0-3.5h6V6.2H9V8z" />
          </svg>
        );

      case 'settings':
      case 'profile':
        return active ? (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
          </svg>
        ) : (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'block' }}>
            <path d="M12 4.4c1.6 0 2.8 1.2 2.8 2.8s-1.2 2.8-2.8 2.8-2.8-1.2-2.8-2.8 1.2-2.8 2.8-2.8M12 2C9.3 2 7.2 4.1 7.2 6.8S9.3 11.6 12 11.6s4.8-2.1 4.8-4.8S14.7 2 12 2zm0 12.4c-2.7 0-5.8 1.3-6.6 2.4h13.2c-.8-1.1-3.9-2.4-6.6-2.4M12 12.4c3.2 0 9.6 1.6 9.6 4.8v3.2H2.4v-3.2c0-3.2 6.4-4.8 9.6-4.8z" />
          </svg>
        );
    }
  }

  // Native fallback to Ionicons
  let ioniconName: keyof typeof Ionicons.glyphMap = 'home';
  if (name === 'home') {
    ioniconName = active ? 'home' : 'home-outline';
  } else if (name === 'insights' || name === 'statistic') {
    ioniconName = active ? 'sparkles' : 'sparkles-outline';
  } else if (name === 'mic') {
    ioniconName = 'mic';
  } else if (name === 'transactions' || name === 'history') {
    ioniconName = active ? 'receipt' : 'receipt-outline';
  } else if (name === 'settings' || name === 'profile') {
    ioniconName = active ? 'person' : 'person-outline';
  }

  return <Ionicons name={ioniconName} size={size} color={color} />;
};
