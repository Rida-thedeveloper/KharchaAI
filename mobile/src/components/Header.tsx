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
  onOpenNotifications,
  onOpenProfile,
  onOpenAddExpense,
  title = 'KharchaAI',
  subtitle = 'Your AI-Powered Household Financial Agent',
  showDetails = true,
  profileInitials = 'AY',
}) => {
  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerRow}>
        {/* Left: Brand Badge & Title */}
        <TouchableOpacity
          style={styles.profileSection}
          onPress={onOpenProfile}
          activeOpacity={0.8}
        >
          <View style={styles.brandBadge}>
            <Text style={styles.brandBadgeText}>K</Text>
          </View>
          <View style={styles.titleContainer}>
            <View style={styles.brandTitleRow}>
              <Text style={styles.titleText}>{title}</Text>
              <View style={styles.privateAuditBadge}>
                <Text style={styles.privateAuditBadgeText}>PRIVATE AUDIT</Text>
              </View>
            </View>
            {showDetails && subtitle ? (
              <Text style={styles.subtitleText} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>

        {/* Right: Actions */}
        <View style={styles.actionsRow}>
          {onOpenAddExpense && (
            <TouchableOpacity
              style={styles.addExpensePill}
              onPress={onOpenAddExpense}
              activeOpacity={0.8}
              accessibilityLabel="Add manual expense"
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={styles.addExpensePillText}>Add</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.iconButton}
            onPress={onOpenNotifications}
            activeOpacity={0.75}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={20} color={COLORS.charcoal} />
            <View style={styles.badgeDot} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.avatar}
            onPress={onOpenProfile}
            activeOpacity={0.8}
          >
            <Text style={styles.avatarText}>{profileInitials}</Text>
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
    paddingBottom: SPACING.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: SPACING.sm,
  },
  brandBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  brandBadgeText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  privateAuditBadge: {
    backgroundColor: COLORS.mutedGoldLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(197, 168, 105, 0.4)',
  },
  privateAuditBadgeText: {
    fontSize: 9,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#8A7036',
    letterSpacing: 0.5,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.5,
  },
  titleContainer: {
    flex: 1,
  },
  titleText: {
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
    letterSpacing: -0.2,
  },
  subtitleText: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
    fontWeight: TYPOGRAPHY.fontWeights.regular,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.royalBlue,
    borderWidth: 1.5,
    borderColor: COLORS.background,
  },
  addExpensePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.royalBlue,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 18,
    gap: 3,
  },
  addExpensePillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
});

