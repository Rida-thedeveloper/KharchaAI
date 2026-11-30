import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, TYPOGRAPHY, shadow } from '../theme/tokens';
import { Breathe, ND, PressableScale, PulseRings } from '../motion';
import type { AppLanguage } from '../utils/format';

export type NavTab = 'home' | 'transactions' | 'grocery' | 'insights' | 'settings';

interface BottomNavProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenAddExpense: () => void;
  language?: AppLanguage;
}

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: Array<{ tab: NavTab; icon: IconName; activeIcon: IconName; label: Record<AppLanguage, string> }> = [
  { tab: 'home', icon: 'home-outline', activeIcon: 'home', label: { roman_urdu: 'Home', english: 'Home', urdu: 'ہوم' } },
  { tab: 'insights', icon: 'sparkles-outline', activeIcon: 'sparkles', label: { roman_urdu: 'AI Hisab', english: 'Insights', urdu: 'جائزہ' } },
  { tab: 'transactions', icon: 'receipt-outline', activeIcon: 'receipt', label: { roman_urdu: 'Kharchay', english: 'History', urdu: 'ریکارڈ' } },
  { tab: 'settings', icon: 'person-outline', activeIcon: 'person', label: { roman_urdu: 'Profile', english: 'Profile', urdu: 'پروفائل' } },
];

const NavItem: React.FC<{
  active: boolean;
  icon: IconName;
  activeIcon: IconName;
  label: string;
  onPress: () => void;
}> = ({ active, icon, activeIcon, label, onPress }) => {
  const { colors } = useTheme();
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(progress, { toValue: active ? 1 : 0, useNativeDriver: ND, speed: 16, bounciness: 10 }).start();
  }, [active, progress]);

  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.88}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={styles.item}
    >
      <Animated.View
        style={[
          styles.itemGlow,
          {
            backgroundColor: colors.primarySoft,
            opacity: progress,
            transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
          },
        ]}
      />
      <Animated.View
        style={{
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [5, -3] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
          ],
        }}
      >
        <Ionicons name={active ? activeIcon : icon} size={21} color={active ? colors.primaryText : colors.textSecondary} />
      </Animated.View>
      <Animated.Text
        numberOfLines={1}
        style={[
          styles.label,
          {
            color: colors.primaryText,
            opacity: progress,
            transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
          },
        ]}
      >
        {label}
      </Animated.Text>
    </PressableScale>
  );
};

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onSelectTab, onOpenAddExpense, language = 'roman_urdu' }) => {
  const { colors, gradients, isDark } = useTheme();

  const renderTab = (index: number) => {
    const item = TABS[index];
    return (
      <NavItem
        key={item.tab}
        active={currentTab === item.tab}
        icon={item.icon}
        activeIcon={item.activeIcon}
        label={item.label[language]}
        onPress={() => onSelectTab(item.tab)}
      />
    );
  };

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      {/* Fade content out behind the bar so it reads as a separate layer */}
      <LinearGradient
        pointerEvents="none"
        colors={[`${colors.background}00`, `${colors.background}E6`, colors.background]}
        locations={[0, 0.55, 1]}
        style={styles.scrim}
      />
      <View
        style={[
          styles.bar,
          { backgroundColor: colors.navBackground, borderColor: colors.navBorder },
          shadow(isDark ? '#000' : colors.shadow, 18, isDark ? 0.7 : 0.16),
        ]}
      >
        {renderTab(0)}
        {renderTab(1)}

        <View style={styles.micSlot}>
          <View style={styles.micLift}>
            <PulseRings size={62} color={colors.mint} rings={2} />
            <Breathe min={0.97} max={1.04}>
              <PressableScale
                onPress={onOpenAddExpense}
                haptic="press"
                scaleTo={0.88}
                accessibilityRole="button"
                accessibilityLabel="Speak an expense"
                style={[styles.mic, shadow(gradients.mint[0], 14, 0.55)]}
              >
                <LinearGradient colors={gradients.mint} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.micGradient}>
                  <Ionicons name="mic" size={27} color="#062A1E" />
                </LinearGradient>
              </PressableScale>
            </Breathe>
          </View>
        </View>

        {renderTab(2)}
        {renderTab(3)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: 14,
    paddingHorizontal: 14,
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 120,
  },
  bar: {
    width: '100%',
    maxWidth: 430,
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    paddingHorizontal: 6,
  },
  item: {
    flex: 1,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemGlow: {
    position: 'absolute',
    width: 58,
    height: 50,
    borderRadius: 18,
  },
  label: {
    position: 'absolute',
    bottom: 6,
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    letterSpacing: 0.2,
  },
  micSlot: {
    width: 76,
    alignItems: 'center',
  },
  micLift: {
    marginTop: -34,
    width: 62,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mic: {
    width: 62,
    height: 62,
    borderRadius: 31,
  },
  micGradient: {
    flex: 1,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.25)',
  },
});
