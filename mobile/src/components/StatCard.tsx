import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { AnimatedNumber, AnimatedProgressBar, PressableScale, ProgressRing, Skeleton } from '../motion';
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

  const mood: { icon: keyof typeof Ionicons.glyphMap; color: string; text: string } = !hasBudget
    ? { icon: 'add-circle', color: '#C7CCF9', text: pick(language, 'Mahana budget set karein', 'Set a monthly budget', 'ماہانہ بجٹ مقرر کریں') }
    : budgetStatus!.overall_status === 'exceeded'
    ? { icon: 'alert-circle', color: '#FF8A9B', text: pick(language, 'Budget se zyada', 'Over budget', 'بجٹ سے زیادہ') }
    : budgetStatus!.overall_status === 'near_limit'
    ? { icon: 'warning', color: '#F3C06B', text: pick(language, 'Hadd ke qareeb', 'Near limit', 'حد کے قریب') }
    : budgetStatus!.overall_status === 'pacing_fast'
    ? { icon: 'speedometer', color: '#F3C06B', text: pick(language, 'Kharcha tez raftaar se', 'Ahead of pace', 'خرچ کی رفتار تیز') }
    : { icon: 'checkmark-circle', color: '#6EDCB0', text: pick(language, 'Budget ke andar', 'On track', 'بجٹ کے اندر') };

  const statusMessage = budgetLoading
    ? null
    : budgetError
    ? pick(language, 'Budget data nahi mila', 'Budget unavailable', 'بجٹ دستیاب نہیں')
    : null;

  return (
    <View style={[styles.shell, shadow('#000', 14, 0.25)]}>
      <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, styles.cardBorder]}>
        {/* Decorative orbs */}
        <View style={[styles.orb, { width: 220, height: 220, top: -90, right: -70 }]} />

        <View style={styles.topRow}>
          <View style={styles.label}>
            <Ionicons name="wallet-outline" size={13} color="rgba(255,255,255,0.75)" />
            <Text style={styles.labelText}>{pick(language, 'Spent this month', 'Spent this month', 'اس ماہ کا خرچہ')}</Text>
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
              <Ionicons name={mood.icon} size={13} color={mood.color} />
              <Text style={styles.moodText}>{mood.text}</Text>
            </View>
          </View>

          <ProgressRing
            size={96}
            strokeWidth={8}
            progress={utilization / 100}
            colors={utilization > 100 ? ['#FF8A9B', '#EF5A6F'] : utilization > 80 ? ['#F3C06B', '#E9A23B'] : ['#8FE3C2', '#34C38F']}
            trackColor="rgba(255,255,255,0.12)"
          >
            {hasBudget ? (
              <>
                <AnimatedNumber
                  value={utilization}
                  format={(value) => `${Math.round(value)}%`}
                  style={[styles.ringValue, NUMERIC]}
                  duration={1200}
                />
                <Text style={styles.ringLabel}>{pick(language, 'used', 'used', 'استعمال')}</Text>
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
          colors={utilization > 100 ? ['#FF8A9B', '#EF5A6F'] : utilization > 80 ? ['#F3C06B', '#E9A23B'] : ['#8FE3C2', '#34C38F']}
          trackColor="rgba(255,255,255,0.18)"
          height={8}
          style={{ marginTop: SPACING.base }}
        />

        <View style={styles.statsRow}>
          <Stat
            icon="shield-checkmark"
            label={pick(language, 'Remaining', 'Remaining', 'باقی')}
            value={hasBudget ? (hidden ? '••••' : money(remaining)) : '—'}
          />
          <View style={styles.divider} />
          <Stat icon="hourglass" label={pick(language, 'Days left', 'Days left', 'دن باقی')} value={`${daysLeft}`} />
          <View style={styles.divider} />
          <Stat
            icon="today"
            label={pick(language, 'Daily allowance', 'Daily allowance', 'روزانہ حد')}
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
  cardBorder: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  orb: {
    position: 'absolute',
    borderRadius: 200,
    backgroundColor: 'rgba(255,255,255,0.04)',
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
    paddingVertical: 2,
  },
  labelText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    letterSpacing: 0.2,
  },
  eye: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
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
    fontSize: 32,
    fontWeight: TYPOGRAPHY.fontWeights.black,
    letterSpacing: -0.6,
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
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginTop: SPACING.md,
  },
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
    backgroundColor: 'rgba(255,255,255,0.06)',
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
