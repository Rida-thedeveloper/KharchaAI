import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { ANDROID_SAFE_INSETS, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { ND, PressableScale } from '../motion';
import { greeting, type AppLanguage } from '../utils/format';
import { FONT } from '../theme/fonts';

export type { AppLanguage };

interface HeaderProps {
  onOpenProfile?: () => void;
  onOpenAddExpense?: () => void;
  title?: string;
  subtitle?: string;
  displayName?: string;
  isHome?: boolean;
  profileInitials?: string;
  currentLanguage?: AppLanguage;
  onSelectLanguage?: (lang: AppLanguage) => void;
}

const LANGS: Array<[AppLanguage, string]> = [
  ['roman_urdu', 'Roman'],
  ['english', 'Eng'],
  ['urdu', 'اردو'],
];
const PILL_WIDTH = 50;

export const Header: React.FC<HeaderProps> = ({
  onOpenProfile,
  onOpenAddExpense,
  title = 'KharchaAI',
  subtitle,
  displayName,
  isHome = false,
  profileInitials = 'KA',
  currentLanguage = 'roman_urdu',
  onSelectLanguage,
}) => {
  const { colors, gradients, isDark, toggle } = useTheme();

  // Sliding language indicator
  const langIndex = Math.max(0, LANGS.findIndex(([code]) => code === currentLanguage));
  const slide = useRef(new Animated.Value(langIndex)).current;
  useEffect(() => {
    Animated.spring(slide, { toValue: langIndex, useNativeDriver: ND, speed: 18, bounciness: 8 }).start();
  }, [langIndex, slide]);

  // Sun/moon spin
  const spin = useRef(new Animated.Value(isDark ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(spin, { toValue: isDark ? 1 : 0, duration: 450, easing: Easing.out(Easing.back(1.6)), useNativeDriver: ND }).start();
  }, [isDark, spin]);

  // Title cross-fade when the tab changes
  const titleAnim = useRef(new Animated.Value(1)).current;
  const [shownTitle, setShownTitle] = useState({ title, subtitle, isHome });
  useEffect(() => {
    Animated.timing(titleAnim, { toValue: 0, duration: 110, useNativeDriver: ND }).start(() => {
      setShownTitle({ title, subtitle, isHome });
      Animated.spring(titleAnim, { toValue: 1, useNativeDriver: ND, speed: 20, bounciness: 6 }).start();
    });
  }, [title, subtitle, isHome, titleAnim]);

  const now = new Date();
  const URDU_DAYS = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];
  const URDU_MONTHS = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];
  const today = currentLanguage === 'urdu'
    ? `${URDU_DAYS[now.getDay()]}، ${now.getDate()} ${URDU_MONTHS[now.getMonth()]}`
    : currentLanguage === 'roman_urdu'
    ? now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
    : now.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.topRow}>
        <View style={[styles.datePill, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
          <Ionicons name="calendar-clear" size={11} color={colors.primaryText} />
          <Text style={[styles.dateText, { color: colors.textSecondary }]} numberOfLines={1}>{today}</Text>
        </View>

        {onSelectLanguage && (
          <View style={[styles.langTrack, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
            <Animated.View
              style={[
                styles.langIndicator,
                { transform: [{ translateX: slide.interpolate({ inputRange: [0, 1, 2], outputRange: [0, PILL_WIDTH, PILL_WIDTH * 2] }) }] },
              ]}
            >
              <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
            {LANGS.map(([code, label]) => (
              <PressableScale
                key={code}
                onPress={() => onSelectLanguage(code)}
                scaleTo={0.9}
                accessibilityRole="button"
                accessibilityState={{ selected: currentLanguage === code }}
                style={styles.langPill}
              >
                <Text style={[styles.langText, { color: currentLanguage === code ? '#FFFFFF' : colors.textSecondary }]}>{label}</Text>
              </PressableScale>
            ))}
          </View>
        )}
      </View>

      <View style={styles.mainRow}>
        <PressableScale onPress={onOpenProfile} accessibilityLabel="Open profile" style={styles.avatarWrap}>
          <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
            <Text style={styles.avatarText}>{profileInitials}</Text>
          </LinearGradient>
          <View style={[styles.onlineDot, { backgroundColor: colors.mint, borderColor: colors.background }]} />
        </PressableScale>

        <Animated.View
          style={[
            styles.titleCol,
            {
              opacity: titleAnim,
              transform: [{ translateY: titleAnim.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) }],
            },
          ]}
        >
          {shownTitle.isHome ? (
            <>
              <Text style={[styles.greeting, { color: colors.textSecondary }]} numberOfLines={1}>
                {greeting(currentLanguage)} 👋
              </Text>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {displayName ?? shownTitle.title}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {shownTitle.title}
              </Text>
              {shownTitle.subtitle ? (
                <Text style={[styles.greeting, { color: colors.textSecondary }]} numberOfLines={1}>
                  {shownTitle.subtitle}
                </Text>
              ) : null}
            </>
          )}
        </Animated.View>

        <PressableScale
          onPress={toggle}
          accessibilityRole="button"
          accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          style={[styles.iconButton, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
        >
          <Animated.View
            style={{
              transform: [
                { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
                { scale: spin.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.7, 1] }) },
              ],
            }}
          >
            <Ionicons name={isDark ? 'moon' : 'sunny'} size={18} color={isDark ? '#C9B8FF' : colors.saffron} />
          </Animated.View>
        </PressableScale>

        {onOpenAddExpense && (
          <PressableScale
            onPress={onOpenAddExpense}
            haptic="press"
            accessibilityRole="button"
            accessibilityLabel="Add expense"
            style={[styles.addButton, shadow(gradients.brand[0], 8, 0.4)]}
          >
            <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.addGradient}>
              <Ionicons name="add" size={22} color="#FFFFFF" />
            </LinearGradient>
          </PressableScale>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingTop: (Platform.OS === 'web' ? 14 : ANDROID_SAFE_INSETS.statusBarHeight) + SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
    zIndex: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  dateText: {
    fontSize: 11,
    fontFamily: FONT.bold,
  },
  langTrack: {
    flexDirection: 'row',
    borderRadius: RADIUS.full,
    borderWidth: 1,
    padding: 3,
    position: 'relative',
  },
  langIndicator: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: PILL_WIDTH,
    bottom: 3,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  langPill: {
    width: PILL_WIDTH,
    paddingVertical: 4,
    alignItems: 'center',
  },
  langText: {
    fontSize: 11,
    fontFamily: FONT.heavy,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  avatarWrap: {
    width: 46,
    height: 46,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: FONT.black,
    letterSpacing: 0.5,
  },
  onlineDot: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  greeting: {
    fontSize: 12,
    fontFamily: FONT.medium,
  },
  title: {
    fontSize: 19,
    fontFamily: FONT.black,
    letterSpacing: -0.4,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  addButton: {
    width: 42,
    height: 42,
    borderRadius: 15,
  },
  addGradient: {
    flex: 1,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
