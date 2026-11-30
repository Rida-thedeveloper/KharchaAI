import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../theme/tokens';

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
    <View style={styles.fixedWrapper} pointerEvents="box-none">
      <View style={[styles.darkPillContainer, SHADOWS.floating]}>
        {/* 1. Home Tab */}
        <TouchableOpacity
          style={[styles.navItem, currentTab === 'home' && styles.navItemActive]}
          onPress={() => onSelectTab('home')}
          activeOpacity={0.75}
          accessibilityLabel="Home"
        >
          <Ionicons
            name={currentTab === 'home' ? 'home' : 'home-outline'}
            size={20}
            color={currentTab === 'home' ? '#111315' : '#FFFFFF'}
          />
        </TouchableOpacity>

        {/* 2. Transactions / Wallet Tab */}
        <TouchableOpacity
          style={[styles.navItem, currentTab === 'transactions' && styles.navItemActive]}
          onPress={() => onSelectTab('transactions')}
          activeOpacity={0.75}
          accessibilityLabel="Transactions"
        >
          <Ionicons
            name={currentTab === 'transactions' ? 'card' : 'card-outline'}
            size={20}
            color={currentTab === 'transactions' ? '#111315' : '#FFFFFF'}
          />
        </TouchableOpacity>

        {/* 3. Center Voice Audio Pill (White pill with Mic icon) */}
        <TouchableOpacity
          style={styles.centerWhitePill}
          onPress={onOpenAddExpense}
          activeOpacity={0.85}
          accessibilityLabel="Voice Multi-Modal"
        >
          <Ionicons name="mic" size={24} color="#111315" />
        </TouchableOpacity>

        {/* 4. Analytics / Spend Analysis Tab */}
        <TouchableOpacity
          style={[styles.navItem, currentTab === 'insights' && styles.navItemActive]}
          onPress={() => onSelectTab('insights')}
          activeOpacity={0.75}
          accessibilityLabel="Analytics"
        >
          <Ionicons
            name={currentTab === 'insights' ? 'pie-chart' : 'pie-chart-outline'}
            size={20}
            color={currentTab === 'insights' ? '#111315' : '#FFFFFF'}
          />
        </TouchableOpacity>

        {/* 5. Profile Tab */}
        <TouchableOpacity
          style={[styles.navItem, currentTab === 'settings' && styles.navItemActive]}
          onPress={() => onSelectTab('settings')}
          activeOpacity={0.75}
          accessibilityLabel="Profile"
        >
          <Ionicons
            name={currentTab === 'settings' ? 'person' : 'person-outline'}
            size={20}
            color={currentTab === 'settings' ? '#111315' : '#FFFFFF'}
          />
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
    alignItems: 'center',
    paddingBottom: 22,
  },
  darkPillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111315',
    borderRadius: 36,
    paddingVertical: 6,
    paddingHorizontal: 8,
    width: '90%',
    maxWidth: 360,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  navItem: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navItemActive: {
    backgroundColor: '#FFFFFF',
  },
  centerWhitePill: {
    width: 66,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
  },
});


