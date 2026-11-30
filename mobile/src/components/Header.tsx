import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS, SPACING, TYPOGRAPHY, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface HeaderProps {
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  title?: string;
  subtitle?: string;
  showDetails?: boolean;
  profileInitials?: string;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenProfile,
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

        {/* Right: Profile Avatar only (Notification bell removed per user request) */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.avatar}
            onPress={onOpenProfile}
            activeOpacity={0.8}
            accessibilityLabel="Profile"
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
    width: 36,
    height: 36,
    borderRadius: 18,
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
  },
});



