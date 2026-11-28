import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

export type NavTab = 'home' | 'transactions' | 'grocery' | 'insights' | 'settings';

interface BottomNavProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenVoice: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenVoice,
}) => {
  return (
    <View style={styles.fixedWrapper}>
      <View style={[styles.navContainer, SHADOWS.floating]}>
        {/* Home Tab */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectTab('home')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={currentTab === 'home' ? 'home' : 'home-outline'}
            size={22}
            color={currentTab === 'home' ? COLORS.brandPrimary : COLORS.textTertiary}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'home' && styles.navLabelActive,
            ]}
          >
            Home
          </Text>
        </TouchableOpacity>

        {/* Transactions Tab */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectTab('transactions')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={currentTab === 'transactions' ? 'receipt' : 'receipt-outline'}
            size={22}
            color={currentTab === 'transactions' ? COLORS.brandPrimary : COLORS.textTertiary}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'transactions' && styles.navLabelActive,
            ]}
          >
            Kharchay
          </Text>
        </TouchableOpacity>

        {/* Center Floating AI Voice Mic FAB */}
        <View style={styles.fabAnchor}>
          <TouchableOpacity
            style={styles.centerFab}
            onPress={onOpenVoice}
            activeOpacity={0.85}
            accessibilityLabel="Urdu Voice Expense Entry"
          >
            <View style={styles.fabInnerRing}>
              <Ionicons name="mic" size={24} color={COLORS.textInverse} />
            </View>
          </TouchableOpacity>
          <Text style={styles.fabSubLabel}>Urdu Voice</Text>
        </View>

        {/* Smart Grocery Tab */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectTab('grocery')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={currentTab === 'grocery' ? 'cart' : 'cart-outline'}
            size={22}
            color={currentTab === 'grocery' ? COLORS.brandPrimary : COLORS.textTertiary}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'grocery' && styles.navLabelActive,
            ]}
          >
            Grocery
          </Text>
        </TouchableOpacity>

        {/* AI Insights Tab */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectTab('insights')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={currentTab === 'insights' ? 'bulb' : 'bulb-outline'}
            size={22}
            color={currentTab === 'insights' ? COLORS.brandPrimary : COLORS.textTertiary}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'insights' && styles.navLabelActive,
            ]}
          >
            Insights
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fixedWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.md,
    paddingBottom: Platform.OS === 'android' ? SPACING.sm : SPACING.base,
    backgroundColor: 'transparent',
  },
  navContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.xl,
    paddingVertical: 8,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    height: ANDROID_SAFE_INSETS.bottomNavHeight,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textTertiary,
    marginTop: 3,
  },
  navLabelActive: {
    color: COLORS.brandPrimary,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  fabAnchor: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    width: 64,
  },
  centerFab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.brandPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.surfaceCard,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.brandPrimary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 6,
      },
      android: {
        elevation: 6,
      },
      default: {},
    }),
  },
  fabInnerRing: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabSubLabel: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.brandPrimaryMedium,
    marginTop: 2,
  },
});
