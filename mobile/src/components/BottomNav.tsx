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
            name={currentTab === 'home' ? 'grid' : 'grid-outline'}
            size={20}
            color={currentTab === 'home' ? COLORS.royalBlue : COLORS.charcoalLight}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'home' && styles.navLabelActive,
            ]}
          >
            Accounts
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
            size={20}
            color={currentTab === 'transactions' ? COLORS.royalBlue : COLORS.charcoalLight}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'transactions' && styles.navLabelActive,
            ]}
          >
            Statement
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
              <Ionicons name="mic" size={22} color={COLORS.textInverse} />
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
            size={20}
            color={currentTab === 'grocery' ? COLORS.royalBlue : COLORS.charcoalLight}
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
            name={currentTab === 'insights' ? 'analytics' : 'analytics-outline'}
            size={20}
            color={currentTab === 'insights' ? COLORS.royalBlue : COLORS.charcoalLight}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'insights' && styles.navLabelActive,
            ]}
          >
            Analytics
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
    paddingBottom: Platform.OS === 'android' ? SPACING.xs + 2 : SPACING.base,
    backgroundColor: 'transparent',
  },
  navContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.xl,
    paddingVertical: 7,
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
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.charcoalLight,
    marginTop: 3,
  },
  navLabelActive: {
    color: COLORS.royalBlue,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  fabAnchor: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    width: 64,
  },
  centerFab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.deepNavy,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: COLORS.surfaceCard,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.deepNavy,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.28,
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
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.royalBlue,
    marginTop: 2,
  },
});
