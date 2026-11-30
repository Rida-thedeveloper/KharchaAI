import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { AnimatedNumber, AnimatedProgressBar, Float, PressableScale, ProgressRing, Skeleton } from '../motion';
import { daysLeftInMonth, money, pick, type AppLanguage } from '../utils/format';
import type { BudgetStatus } from '../types/api';

interface StatCardProps {
  totalSpent: number | null;
  budgetStatus: BudgetStatus | null;
  budgetLoading: boolean;
  budgetError: string | null;
  language?: AppLanguage;
  onSetBudget?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  totalSpent,
  budgetStatus,
  budgetLoading,
  budgetError,
  language = 'roman_urdu',
  onSetBudget,
}) => {
  const { gradients } = useTheme();
  const [hidden, setHidden] = useState(false);

  const hasBudget =
    !!budgetStatus && budgetStatus.overall_status !== 'no_budget' && budgetStatus.overall_status !== 'zero_limit';
  const utilization = hasBudget ? Math.max(0, budgetStatus!.overall_utilization_percentage) : 0;
  const remaining = hasBudget ? Math.max(0, budgetStatus!.total_remaining_pkr) : 0;
  const daysLeft = Math.max(1, daysLeftInMonth());
  const perDay = hasBudget ? remaining / daysLeft : 0;

  const mood = !hasBudget
    ? { emoji: '🎯', text: pick(language, 'Budget set karein', 'Set a budget', 'بجٹ مقرر کریں') }
    : budgetStatus!.overall_status === 'exceeded'
    ? { emoji: '🔥', text: pick(language, 'Budget se bahar!', 'Over budget!', 'بجٹ سے زیادہ!') }
    : budgetStatus!.overall_status === 'near_limit'
    ? { emoji: '😬', text: pick(language, 'Thora dhyan se', 'Near the limit', 'احتیاط کریں') }
    : budgetStatus!.overall_status === 'pacing_fast'
    ? { emoji: '🏃', text: pick(language, 'Raftaar tez hai', 'Spending fast', 'رفتار تیز ہے') }
    : { emoji: '😎', text: pick(language, 'Sab control mein', 'All under control', 'سب قابو میں') };

  const statusMessage = budgetLoading
    ? null
    : budgetError
    ? pick(language, 'Budget data nahi mila', 'Budget unavailable', 'بجٹ دستیاب نہیں')
    : null;

  return (
    <View style={[styles.shell, shadow(gradients.hero[0], 18, 0.45)]}>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
        {/* Decorative orbs */}
        <View style={[styles.orb, { width: 220, height: 220, top: -90, right: -70 }]} />
        <View style={[styles.orb, { width: 140, height: 140, bottom: -60, left: -40 }]} />
        <Float style={styles.sparkle} distance={5}>
          <Ionicons name="sparkles" size={16} color="rgba(255,255,255,0.55)" />
        </Float>

        <View style={styles.topRow}>
          <View style={styles.label}>
            <Ionicons name="wallet" size={12} color="#FFFFFF" />
            <Text style={styles.labelText}>{pick(language, 'IS MAHINE KA KHARCHA', 'SPENT THIS MONTH', 'اس ماہ کا خرچہ')}</Text>
          </View>
          <PressableScale
            onPress={() => setHidden((value) => !value)}
            accessibilityLabel={hidden ? 'Show amounts' : 'Hide amounts'}
            style={styles.eye}
          >
            <Ionicons name={hidden ? 'eye-off' : 'eye'} size={16} color="#FFFFFF" />
          </PressableScale>
        </View>

        <View style={styles.mainRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            {totalSpent === null && budgetLoading ? (
              <Skeleton width={170} height={38} color="rgba(255,255,255,0.25)" />
            ) : hidden ? (
              <Text style={styles.amount}>Rs ••••••</Text>
            ) : (
              <AnimatedNumber value={totalSpent ?? 0} format={(value) => money(value)} style={styles.amount} />
            )}
            <Text style={styles.ofBudget} numberOfLines={1}>
              {hasBudget
                ? `${pick(language, 'Budget', 'of', 'بجٹ')} ${hidden ? 'Rs ••••' : money(budgetStatus!.total_budget_pkr)}`
                : statusMessage ?? pick(language, 'Abhi koi budget set nahi', 'No budget set yet', 'ابھی کوئی بجٹ نہیں')}
            </Text>
            <View style={styles.moodPill}>
              <Text style={styles.moodEmoji}>{mood.emoji}</Text>
              <Text style={styles.moodText}>{mood.text}</Text>
            </View>
          </View>

          <ProgressRing
            size={96}
            strokeWidth={10}
            progress={utilization / 100}
            colors={utilization > 90 ? ['#FFD3DC', '#FF5C7C'] : ['#FFFFFF', '#2EE6A6']}
            trackColor="rgba(255,255,255,0.18)"
          >
            {hasBudget ? (
              <>
                <AnimatedNumber
                  value={utilization}
                  format={(value) => `${Math.round(value)}%`}
                  style={[styles.ringValue, NUMERIC]}
                  duration={1200}
                />
                <Text style={styles.ringLabel}>{pick(language, 'istemal', 'used', 'استعمال')}</Text>
              </>
            ) : (
              <PressableScale onPress={onSetBudget} disabled={!onSetBudget} style={{ alignItems: 'center' }}>
                <Ionicons name="add-circle" size={26} color="#FFFFFF" />
                <Text style={styles.ringLabel}>{pick(language, 'budget', 'budget', 'بجٹ')}</Text>
              </PressableScale>
            )}
          </ProgressRing>
        </View>

        <AnimatedProgressBar
          progress={hasBudget ? utilization / 100 : 0}
          colors={utilization > 90 ? ['#FFB3C3', '#FF5C7C'] : ['#B8FFE6', '#2EE6A6']}
          trackColor="rgba(255,255,255,0.18)"
          height={8}
          style={{ marginTop: SPACING.base }}
        />

        <View style={styles.statsRow}>
          <Stat
            icon="shield-checkmark"
            label={pick(language, 'Baqi', 'Left', 'باقی')}
            value={hasBudget ? (hidden ? '••••' : money(remaining)) : '—'}
          />
          <View style={styles.divider} />
          <Stat icon="hourglass" label={pick(language, 'Din baqi', 'Days left', 'دن باقی')} value={`${daysLeft}`} />
          <View style={styles.divider} />
          <Stat
            icon="today"
            label={pick(language, 'Roz ka hadd', 'Per day', 'روزانہ حد')}
            value={hasBudget ? (hidden ? '••••' : money(perDay)) : '—'}
          />
        </View>
      </LinearGradient>
    </View>
  );
};

const Stat: React.FC<{ icon: keyof typeof Ionicons.glyphMap; label: string; value: string }> = ({ icon, label, value }) => (
  <View style={styles.stat}>
    <View style={styles.statLabelRow}>
      <Ionicons name={icon} size={11} color="rgba(255,255,255,0.75)" />
      <Text style={styles.statLabel}>{label}</Text>
    </View>
    <Text style={[styles.statValue, NUMERIC]} numberOfLines={1} adjustsFontSizeToFit>
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  shell: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.sm,
    borderRadius: RADIUS.xxl,
  },
  card: {
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    overflow: 'hidden',
  },
  orb: {
    position: 'absolute',
    borderRadius: 200,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  sparkle: {
    position: 'absolute',
    top: 56,
    right: 128,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  labelText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    letterSpacing: 0.8,
  },
  eye: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginTop: SPACING.base,
  },
  amount: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  ofBudget: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    marginTop: 2,
  },
  moodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(10,8,30,0.28)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginTop: SPACING.md,
  },
  moodEmoji: { fontSize: 13 },
  moodText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  ringValue: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: TYPOGRAPHY.fontWeights.black,
  },
  ringLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    marginTop: -1,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: SPACING.base,
    backgroundColor: 'rgba(10,8,30,0.22)',
    borderRadius: RADIUS.lg,
    paddingVertical: SPACING.md,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    marginTop: 3,
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
});
