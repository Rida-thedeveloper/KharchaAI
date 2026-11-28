import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';

interface ActionTileProps {
  title: string;
  urduSubtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  badge?: string;
  color?: string;
  onPress: () => void;
}

export const ActionTile: React.FC<ActionTileProps> = ({
  title,
  urduSubtitle,
  icon,
  badge,
  color = COLORS.brandPrimary,
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={[styles.tileContainer, SHADOWS.card]}
      onPress={onPress}
      activeOpacity={0.82}
    >
      <View style={styles.topRow}>
        <View style={[styles.iconWrapper, { backgroundColor: `${color}15` }]}>
          <Ionicons name={icon} size={22} color={color} />
        </View>
        {badge && (
          <View style={styles.badgePill}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        )}
      </View>

      <View style={styles.textContainer}>
        <Text style={styles.tileTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.tileUrdu} numberOfLines={1}>
          {urduSubtitle}
        </Text>
      </View>

      <View style={styles.bottomArrow}>
        <Ionicons name="arrow-forward" size={14} color={COLORS.textTertiary} />
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  tileContainer: {
    flex: 1,
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconWrapper: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePill: {
    backgroundColor: COLORS.brandAccentGoldLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.brandAccentGold,
  },
  textContainer: {
    marginTop: SPACING.xs,
  },
  tileTitle: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  tileUrdu: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.textSecondary,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    marginTop: 2,
  },
  bottomArrow: {
    alignSelf: 'flex-end',
    marginTop: -8,
  },
});
