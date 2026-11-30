import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { PressableScale } from '../motion';
import { IconBadge } from '../ui';

interface ActionTileProps {
  title: string;
  urduSubtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  gradient?: [string, string, ...string[]];
  badge?: string;
  onPress: () => void;
}

export const ActionTile: React.FC<ActionTileProps> = ({ title, urduSubtitle, icon, gradient, badge, onPress }) => {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      haptic="press"
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <View style={styles.topRow}>
        <IconBadge icon={icon} gradient={gradient} size={42} />
        {badge ? (
          <View style={[styles.badge, { backgroundColor: colors.mintSoft }]}>
            <Text style={[styles.badgeText, { color: colors.mint }]}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      <Text style={[styles.subtitle, { color: colors.textTertiary }]} numberOfLines={1}>
        {urduSubtitle}
      </Text>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    minHeight: 118,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: 0.4,
  },
  title: {
    fontSize: 13.5,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginTop: 2,
  },
});
