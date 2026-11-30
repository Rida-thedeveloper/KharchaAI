import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';

export type NavTab = 'home' | 'transactions' | 'grocery' | 'insights' | 'settings';

interface BottomNavProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenAddExpense: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenAddExpense,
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
            size={22}
            color={currentTab === 'home' ? COLORS.royalBlue : COLORS.charcoalLight}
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
            color={currentTab === 'transactions' ? COLORS.royalBlue : COLORS.charcoalLight}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'transactions' && styles.navLabelActive,
            ]}
          >
            Transactions
          </Text>
        </TouchableOpacity>

        {/* Center Audio / Voice Expense Button */}
        <View style={styles.fabAnchor}>
          <TouchableOpacity
            style={styles.centerFab}
            onPress={onOpenAddExpense}
            activeOpacity={0.85}
            accessibilityLabel="Audio voice entry"
          >
            <View style={styles.fabInnerRing}>
              <Ionicons name="mic" size={26} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
          <Text style={styles.fabSubLabel}>Voice</Text>
        </View>

        {/* Insights tab */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectTab('insights')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={currentTab === 'insights' ? 'analytics' : 'analytics-outline'}
            size={22}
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

        {/* Profile / settings tab */}
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => onSelectTab('settings')}
          activeOpacity={0.7}
        >
          <Ionicons
            name={currentTab === 'settings' ? 'person' : 'person-outline'}
            size={22}
            color={currentTab === 'settings' ? COLORS.royalBlue : COLORS.charcoalLight}
          />
          <Text
            style={[
              styles.navLabel,
              currentTab === 'settings' && styles.navLabelActive,
            ]}
          >
            Profile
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
    paddingHorizontal: SPACING.base,
    paddingBottom: 14,
    backgroundColor: 'transparent',
  },
  navContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.xl,
    paddingVertical: 10,
    paddingHorizontal: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingVertical: 2,
  },
  navLabel: {
    fontSize: 11,
    color: COLORS.charcoalLight,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    marginTop: 3,
  },
  navLabelActive: {
    color: COLORS.royalBlue,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  fabAnchor: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -24,
    flex: 1,
  },
  centerFab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.royalBlue,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.royalBlue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  fabInnerRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabSubLabel: {
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.royalBlue,
    marginTop: 3,
  },
});

