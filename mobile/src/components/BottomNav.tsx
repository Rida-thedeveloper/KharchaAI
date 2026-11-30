import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';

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
      <View style={[styles.bottomBarContainer, SHADOWS.floating]}>
        {/* 1. Home Tab */}
        <TouchableOpacity
          style={[styles.navTab, currentTab === 'home' && styles.navTabActive]}
          onPress={() => onSelectTab('home')}
          activeOpacity={0.8}
          accessibilityLabel="Home"
        >
          <Ionicons
            name={currentTab === 'home' ? 'home' : 'home-outline'}
            size={18}
            color={currentTab === 'home' ? '#FFFFFF' : '#8E94A5'}
          />
          {currentTab === 'home' && (
            <Text style={styles.navLabelActive}>Home</Text>
          )}
        </TouchableOpacity>

        {/* 2. Analytics / Statistic Tab */}
        <TouchableOpacity
          style={[styles.navTab, currentTab === 'insights' && styles.navTabActive]}
          onPress={() => onSelectTab('insights')}
          activeOpacity={0.8}
          accessibilityLabel="Analytics"
        >
          <Ionicons
            name={currentTab === 'insights' ? 'trending-up' : 'trending-up-outline'}
            size={19}
            color={currentTab === 'insights' ? '#FFFFFF' : '#8E94A5'}
          />
          {currentTab === 'insights' && (
            <Text style={styles.navLabelActive}>Statistic</Text>
          )}
        </TouchableOpacity>

        {/* 3. Center Voice Audio Pill (Floating Purple Button with Mic icon per user request) */}
        <TouchableOpacity
          style={styles.centerMicButton}
          onPress={onOpenAddExpense}
          activeOpacity={0.85}
          accessibilityLabel="Voice Multi-Modal"
        >
          <Ionicons name="mic" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        {/* 4. Transactions / History Tab */}
        <TouchableOpacity
          style={[styles.navTab, currentTab === 'transactions' && styles.navTabActive]}
          onPress={() => onSelectTab('transactions')}
          activeOpacity={0.8}
          accessibilityLabel="Transactions"
        >
          <Ionicons
            name={currentTab === 'transactions' ? 'time' : 'time-outline'}
            size={20}
            color={currentTab === 'transactions' ? '#FFFFFF' : '#8E94A5'}
          />
          {currentTab === 'transactions' && (
            <Text style={styles.navLabelActive}>History</Text>
          )}
        </TouchableOpacity>

        {/* 5. Profile / Settings Tab */}
        <TouchableOpacity
          style={[styles.navTab, currentTab === 'settings' && styles.navTabActive]}
          onPress={() => onSelectTab('settings')}
          activeOpacity={0.8}
          accessibilityLabel="Profile"
        >
          <Ionicons
            name={currentTab === 'settings' ? 'person' : 'person-outline'}
            size={18}
            color={currentTab === 'settings' ? '#FFFFFF' : '#8E94A5'}
          />
          {currentTab === 'settings' && (
            <Text style={styles.navLabelActive}>Profile</Text>
          )}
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
    paddingBottom: 16,
  },
  bottomBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 36,
    paddingVertical: 6,
    paddingHorizontal: 10,
    width: '92%',
    maxWidth: 375,
    borderWidth: 1,
    borderColor: '#E8E5FB',
    shadowColor: '#7C4DFF',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
  navTab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
    minWidth: 40,
    paddingHorizontal: 8,
    borderRadius: 20,
    gap: 5,
  },
  navTabActive: {
    backgroundColor: '#7C4DFF',
    paddingHorizontal: 14,
  },
  navLabelActive: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  centerMicButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#7C4DFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    shadowColor: '#7C4DFF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
});
