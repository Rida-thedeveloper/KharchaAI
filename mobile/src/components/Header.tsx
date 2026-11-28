import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, TYPOGRAPHY, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface HeaderProps {
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  title?: string;
  subtitle?: string;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenNotifications,
  onOpenProfile,
  title = 'KharchaAI',
  subtitle = 'Har Kharchay Ka Smart Hisaab',
}) => {
  return (
    <View style={styles.safeContainer}>
      <View style={styles.headerRow}>
        <View style={styles.brandContainer}>
          <View style={styles.titleWithBadge}>
            <View style={styles.logoPill}>
              <Ionicons name="sparkles" size={14} color={COLORS.brandAccentGold} />
              <Text style={styles.logoPillText}>AI Agent</Text>
            </View>
            <Text style={styles.brandTitle}>{title}</Text>
          </View>
          <Text style={styles.brandSubtitle}>
            {subtitle} <Text style={styles.urduSub}>• ہر خرچے کا اسمارٹ حساب</Text>
          </Text>
        </View>

        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={onOpenNotifications}
            activeOpacity={0.7}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={20} color={COLORS.textPrimary} />
            <View style={styles.notificationDot} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.profileButton}
            onPress={onOpenProfile}
            activeOpacity={0.7}
            accessibilityLabel="Profile and settings"
          >
            <Text style={styles.profileInitials}>PK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  safeContainer: {
    paddingTop: ANDROID_SAFE_INSETS.statusBarHeight + SPACING.sm,
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.md,
    backgroundColor: COLORS.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandContainer: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  titleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  logoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.brandPrimaryDark,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: 12,
    marginRight: SPACING.xs,
    gap: 3,
  },
  logoPillText: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: COLORS.brandAccentGold,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.5,
  },
  brandTitle: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.brandPrimary,
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.textSecondary,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    marginTop: 2,
  },
  urduSub: {
    color: COLORS.brandPrimaryMedium,
    fontSize: 11,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceCard,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notificationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.brandAccentGold,
    position: 'absolute',
    top: 8,
    right: 8,
    borderWidth: 1.5,
    borderColor: COLORS.surfaceCard,
  },
  profileButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitials: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
});
