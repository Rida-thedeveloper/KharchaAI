import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, TYPOGRAPHY, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface HeaderProps {
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  onOpenAddExpense?: () => void;
  title?: string;
  subtitle?: string;
  showDetails?: boolean;
  profileInitials?: string;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenProfile,
}) => {
  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerRow}>
        {/* Left: Two horizontal rounded bars icon (matching reference screen 1 top left) */}
        <TouchableOpacity
          style={styles.iconButtonLeft}
          onPress={onOpenProfile}
          activeOpacity={0.7}
          accessibilityLabel="Menu"
        >
          <View style={styles.menuBar} />
          <View style={styles.menuBar} />
        </TouchableOpacity>

        {/* Right: Audio Headset / Scan + Profile / User Pill (matching reference screen 1 top right) */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.iconButtonRight}
            onPress={onOpenProfile}
            activeOpacity={0.75}
            accessibilityLabel="Profile"
          >
            <Ionicons name="person-outline" size={19} color={COLORS.charcoal} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: COLORS.background,
    paddingTop: ANDROID_SAFE_INSETS.statusBarHeight + SPACING.sm,
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButtonLeft: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAECEF',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  menuBar: {
    width: 16,
    height: 2.2,
    borderRadius: 2,
    backgroundColor: COLORS.charcoal,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconButtonRight: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EAECEF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});


