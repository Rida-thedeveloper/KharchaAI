import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, shadow } from '../theme/tokens';
import { Breathe, ND, PressableScale, PulseRings } from '../motion';
import type { AppLanguage } from '../utils/format';
import { FONT } from '../theme/fonts';
import { NavIcon, NavIconName } from './NavIcon';

export type NavTab = 'home' | 'transactions' | 'grocery' | 'insights' | 'settings';

interface BottomNavProps {
  /** null when the open screen isn't a tab (Bill Scan, Grocery Plan) — nothing is highlighted. */
  currentTab: NavTab | null;
  onSelectTab: (tab: NavTab) => void;
  onOpenAddExpense: () => void;
  language?: AppLanguage;
  hasNewBadge?: boolean;
}

const TABS: Array<{ tab: NavTab; iconName: NavIconName; label: Record<AppLanguage, string> }> = [
  { tab: 'home', iconName: 'home', label: { roman_urdu: 'Home', english: 'Home', urdu: 'ہوم' } },
  { tab: 'insights', iconName: 'insights', label: { roman_urdu: 'AI Hisab', english: 'Insights', urdu: 'جائزہ' } },
  { tab: 'transactions', iconName: 'transactions', label: { roman_urdu: 'Kharchay', english: 'History', urdu: 'ریکارڈ' } },
  { tab: 'settings', iconName: 'settings', label: { roman_urdu: 'Profile', english: 'Profile', urdu: 'پروفائل' } },
];

const NavItem: React.FC<{
  active: boolean;
  iconName: NavIconName;
  label: string;
  onPress: () => void;
  showDot?: boolean;
}> = ({ active, iconName, label, onPress, showDot = false }) => {
  const { colors } = useTheme();
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(progress, { toValue: active ? 1 : 0, useNativeDriver: ND, speed: 18, bounciness: 6 }).start();
  }, [active, progress]);

  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.9}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={styles.item}
    >
      <View style={styles.iconSlot}>
        {/* Pill indicator stretches in from the centre */}
        <Animated.View
          style={[
            styles.pill,
            {
              backgroundColor: colors.primarySoft,
              opacity: progress,
              transform: [{ scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
            },
          ]}
        />
        <NavIcon
          name={iconName}
          active={active}
          size={21}
          color={active ? colors.primaryText : colors.textSecondary}
        />
        {showDot ? (
          <View
            style={{
              position: 'absolute',
              top: 3,
              right: 12,
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: '#F59E0B',
            }}
          />
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          { color: active ? colors.primaryText : colors.textSecondary, fontFamily: active ? FONT.heavy : FONT.semibold },
        ]}
      >
        {label}
      </Text>
    </PressableScale>
  );
};

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onSelectTab, onOpenAddExpense, language = 'roman_urdu', hasNewBadge = false }) => {
  const { colors, gradients, isDark } = useTheme();

  const renderTab = (index: number) => {
    const item = TABS[index];
    return (
      <NavItem
        key={item.tab}
        active={currentTab === item.tab}
        iconName={item.iconName}
        label={item.label[language]}
        showDot={item.tab === 'settings' && hasNewBadge}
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
                  <NavIcon name="mic" size={27} color="#062A1E" />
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
    height: 70,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    paddingHorizontal: 6,
  },
  item: {
    flex: 1,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  iconSlot: {
    width: 56,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 15,
  },
  label: {
    fontFamily: FONT.regular,
    fontSize: 10.5,
    letterSpacing: 0.1,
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
