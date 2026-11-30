import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { NavIcon } from './NavIcon';
import { TYPOGRAPHY, SHADOWS } from '../theme/tokens';

export type NavTab = 'home' | 'transactions' | 'grocery' | 'insights' | 'settings';

interface BottomNavProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenAddExpense: () => void;
  language?: 'roman_urdu' | 'english' | 'urdu';
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenAddExpense,
  language = 'roman_urdu',
}) => {
  const isUrdu = language === 'urdu';
  const isRoman = language === 'roman_urdu';

  const labels = {
    home: isUrdu ? 'ہوم' : isRoman ? 'Home' : 'Home',
    statistic: isUrdu ? 'اعداد' : isRoman ? 'Hisab' : 'Statistic',
    history: isUrdu ? 'ریکارڈ' : isRoman ? 'History' : 'History',
    profile: isUrdu ? 'پروفائل' : isRoman ? 'Profile' : 'Profile',
  };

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
          <NavIcon
            name="home"
            size={18}
            color={currentTab === 'home' ? '#FFFFFF' : '#8E94A5'}
          />
          {currentTab === 'home' && (
            <Text style={styles.navLabelActive}>{labels.home}</Text>
          )}
        </TouchableOpacity>

        {/* 2. Analytics / Statistic Tab */}
        <TouchableOpacity
          style={[styles.navTab, currentTab === 'insights' && styles.navTabActive]}
          onPress={() => onSelectTab('insights')}
          activeOpacity={0.8}
          accessibilityLabel="Analytics"
        >
          <NavIcon
            name="statistic"
            size={19}
            color={currentTab === 'insights' ? '#FFFFFF' : '#8E94A5'}
          />
          {currentTab === 'insights' && (
            <Text style={styles.navLabelActive}>{labels.statistic}</Text>
          )}
        </TouchableOpacity>

        {/* 3. Center Voice Audio Floating Button (Mic) */}
        <TouchableOpacity
          style={styles.centerMicButton}
          onPress={onOpenAddExpense}
          activeOpacity={0.85}
          accessibilityLabel="Voice Multi-Modal"
        >
          <NavIcon name="mic" size={24} color="#FFFFFF" />
        </TouchableOpacity>

        {/* 4. Transactions / History Tab */}
        <TouchableOpacity
          style={[styles.navTab, currentTab === 'transactions' && styles.navTabActive]}
          onPress={() => onSelectTab('transactions')}
          activeOpacity={0.8}
          accessibilityLabel="Transactions"
        >
          <NavIcon
            name="history"
            size={19}
            color={currentTab === 'transactions' ? '#FFFFFF' : '#8E94A5'}
          />
          {currentTab === 'transactions' && (
            <Text style={styles.navLabelActive}>{labels.history}</Text>
          )}
        </TouchableOpacity>

        {/* 5. Profile / Settings Tab */}
        <TouchableOpacity
          style={[styles.navTab, currentTab === 'settings' && styles.navTabActive]}
          onPress={() => onSelectTab('settings')}
          activeOpacity={0.8}
          accessibilityLabel="Profile"
        >
          <NavIcon
            name="profile"
            size={18}
            color={currentTab === 'settings' ? '#FFFFFF' : '#8E94A5'}
          />
          {currentTab === 'settings' && (
            <Text style={styles.navLabelActive}>{labels.profile}</Text>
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
    paddingHorizontal: 8,
    width: '92%',
    maxWidth: 375,
    borderWidth: 1,
    borderColor: '#ECEAFB',
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
  },
  navTab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 38,
    minWidth: 38,
    paddingHorizontal: 8,
    borderRadius: 19,
    gap: 5,
  },
  navTabActive: {
    backgroundColor: '#4339F2',
    paddingHorizontal: 12,
  },
  navLabelActive: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  centerMicButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#4339F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 2,
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
});
