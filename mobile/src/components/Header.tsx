import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, ANDROID_SAFE_INSETS } from '../theme/tokens';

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
    <View style={styles.navyHeader}>
      <View style={styles.headerRow}>
        <View style={styles.brandContainer}>
          <View style={styles.badgeRow}>
            <View style={styles.aiBadge}>
              <View style={styles.aiDot} />
              <Text style={styles.aiBadgeText}>FINANCIAL AGENT</Text>
            </View>
            <View style={styles.bankTag}>
              <Text style={styles.bankTagText}>PKR ACTIVE</Text>
            </View>
          </View>

          <Text style={styles.brandTitle}>{title}</Text>
          <Text style={styles.brandSubtitle}>
            {subtitle} <Text style={styles.urduSub}>• ہر خرچے کا اسمارٹ حساب</Text>
          </Text>
        </View>

        <View style={styles.actionsContainer}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={onOpenNotifications}
            activeOpacity={0.75}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={19} color={COLORS.textInverse} />
            <View style={styles.notifDot} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.avatarBtn}
            onPress={onOpenProfile}
            activeOpacity={0.75}
            accessibilityLabel="Profile settings"
          >
            <Text style={styles.avatarText}>PK</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  navyHeader: {
    backgroundColor: COLORS.deepNavy,
    paddingTop: ANDROID_SAFE_INSETS.statusBarHeight + SPACING.sm,
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.base,
    borderBottomLeftRadius: RADIUS.lg,
    borderBottomRightRadius: RADIUS.lg,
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
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(220, 230, 245, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: RADIUS.xs,
    gap: 4,
  },
  aiDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.mutedGold,
  },
  aiBadgeText: {
    fontSize: TYPOGRAPHY.fontSizes.nano,
    color: COLORS.iceBlue,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.6,
  },
  bankTag: {
    backgroundColor: 'rgba(36, 87, 167, 0.35)',
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: RADIUS.xs,
  },
  bankTagText: {
    fontSize: TYPOGRAPHY.fontSizes.nano,
    color: '#CBD5E1',
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  brandTitle: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.textInverse,
    letterSpacing: -0.4,
  },
  brandSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.iceBlue,
    fontWeight: TYPOGRAPHY.fontWeights.regular,
    marginTop: 2,
    opacity: 0.88,
  },
  urduSub: {
    color: '#DCE6F5',
    fontSize: 11,
    opacity: 0.9,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    position: 'relative',
  },
  notifDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.mutedGold,
    position: 'absolute',
    top: 8,
    right: 8,
    borderWidth: 1.5,
    borderColor: COLORS.deepNavy,
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.royalBlue,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  avatarText: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
});
