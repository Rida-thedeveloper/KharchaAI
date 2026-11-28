import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AIInsight, SpendingComparison } from '../types';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface InsightsScreenProps {
  insights: AIInsight[];
  comparisons: SpendingComparison[];
}

export const InsightsScreen: React.FC<InsightsScreenProps> = ({
  insights,
  comparisons,
}) => {
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Top Banner: AI Financial Report */}
      <View style={[styles.headerBanner, SHADOWS.card]}>
        <View style={styles.agentTag}>
          <Ionicons name="sparkles" size={13} color={COLORS.brandAccentGold} />
          <Text style={styles.agentTagText}>Vertex AI Agent Insights</Text>
        </View>
        <Text style={styles.bannerTitle}>Household Spending Intelligence</Text>
        <Text style={styles.bannerUrdu}>گھریلو اخراجات کی تفصیلی رپورٹ اور بچت کے مشورے</Text>
        <Text style={styles.bannerSubtitle}>
          Real-time pattern analysis across your receipts, utility bills, and voice records.
        </Text>
      </View>

      {/* Monthly Comparison Summary */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Month-over-Month Comparison</Text>
        <Text style={styles.sectionUrdu}>ماہانہ تقابل (اکتوبر بمقابلہ نومبر)</Text>
      </View>

      <View style={styles.comparisonGrid}>
        {comparisons.map((item, idx) => {
          const isIncrease = item.percentageChange > 0;
          const isFlat = item.percentageChange === 0;

          return (
            <View key={idx} style={[styles.comparisonCard, SHADOWS.subtle]}>
              <View style={styles.compTopRow}>
                <Text style={styles.compCategory}>{item.categoryLabel}</Text>
                <View
                  style={[
                    styles.changePill,
                    isIncrease
                      ? styles.changeIncrease
                      : isFlat
                      ? styles.changeFlat
                      : styles.changeDecrease,
                  ]}
                >
                  <Ionicons
                    name={isIncrease ? 'trending-up' : isFlat ? 'remove' : 'trending-down'}
                    size={12}
                    color={
                      isIncrease ? COLORS.danger : isFlat ? COLORS.textSecondary : COLORS.success
                    }
                  />
                  <Text
                    style={[
                      styles.changeText,
                      {
                        color: isIncrease
                          ? COLORS.danger
                          : isFlat
                          ? COLORS.textSecondary
                          : COLORS.success,
                      },
                    ]}
                  >
                    {isIncrease ? `+${item.percentageChange}%` : `${item.percentageChange}%`}
                  </Text>
                </View>
              </View>

              <View style={styles.compNumbersRow}>
                <View>
                  <Text style={styles.monthLabel}>Nov 2026</Text>
                  <Text style={styles.currAmount}>Rs. {item.currentMonth.toLocaleString()}</Text>
                </View>

                <View style={styles.prevCol}>
                  <Text style={styles.monthLabel}>Oct 2026</Text>
                  <Text style={styles.prevAmount}>Rs. {item.previousMonth.toLocaleString()}</Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      {/* AI Proactive Alerts & Savings */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Agent Alerts & Saving Tips</Text>
        <Text style={styles.sectionUrdu}>بچت اور اہم انتباہ</Text>
      </View>

      <View style={styles.insightsList}>
        {insights.map((ins) => {
          const isAlert = ins.type === 'alert';
          const isSaving = ins.type === 'saving';

          return (
            <View
              key={ins.id}
              style={[
                styles.insightCard,
                isAlert ? styles.insightAlertCard : styles.insightSavingCard,
                SHADOWS.card,
              ]}
            >
              <View style={styles.insHeaderRow}>
                <View
                  style={[
                    styles.insIconWrap,
                    isAlert ? styles.insAlertIcon : styles.insSavingIcon,
                  ]}
                >
                  <Ionicons
                    name={isAlert ? 'warning-outline' : isSaving ? 'leaf-outline' : 'stats-chart'}
                    size={18}
                    color={isAlert ? COLORS.danger : COLORS.brandPrimary}
                  />
                </View>
                <View style={styles.insTitleCol}>
                  <Text style={styles.insTitle}>{ins.title}</Text>
                  <Text style={styles.insDate}>{ins.date}</Text>
                </View>
                {ins.impactAmount && (
                  <View style={styles.impactBadge}>
                    <Text style={styles.impactText}>
                      Save Rs. {ins.impactAmount.toLocaleString()}
                    </Text>
                  </View>
                )}
              </View>

              <Text style={styles.insDesc}>{ins.description}</Text>

              {ins.urduTranslation && (
                <View style={styles.urduCard}>
                  <Text style={styles.urduCardText}>{ins.urduTranslation}</Text>
                </View>
              )}

              {ins.actionText && (
                <TouchableOpacity style={styles.insActionBtn} activeOpacity={0.8}>
                  <Text style={styles.insActionText}>{ins.actionText}</Text>
                  <Ionicons name="arrow-forward" size={14} color={COLORS.brandPrimary} />
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    paddingHorizontal: SPACING.base,
  },
  headerBanner: {
    backgroundColor: COLORS.brandPrimaryDark,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: '#065F46',
  },
  agentTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(217, 119, 6, 0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    gap: 4,
    marginBottom: SPACING.xs,
  },
  agentTagText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.brandAccentGoldLight,
  },
  bannerTitle: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textInverse,
    marginTop: 2,
  },
  bannerUrdu: {
    fontSize: 12,
    color: '#A7F3D0',
    marginTop: 2,
  },
  bannerSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: '#D1FAE5',
    marginTop: SPACING.xs,
    lineHeight: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  sectionUrdu: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  comparisonGrid: {
    gap: SPACING.sm,
  },
  comparisonCard: {
    backgroundColor: COLORS.surfaceCard,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  compTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  compCategory: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    gap: 2,
  },
  changeIncrease: {
    backgroundColor: '#FEE2E2',
  },
  changeDecrease: {
    backgroundColor: '#DCFCE7',
  },
  changeFlat: {
    backgroundColor: COLORS.surfaceSubtle,
  },
  changeText: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  compNumbersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 4,
  },
  monthLabel: {
    fontSize: 10,
    color: COLORS.textTertiary,
  },
  currAmount: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  prevCol: {
    alignItems: 'flex-end',
  },
  prevAmount: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  insightsList: {
    gap: SPACING.md,
  },
  insightCard: {
    backgroundColor: COLORS.surfaceCard,
    padding: SPACING.base,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  insightAlertCard: {
    borderColor: '#FECACA',
    backgroundColor: '#FFFDFD',
  },
  insightSavingCard: {
    borderColor: '#A7F3D0',
    backgroundColor: '#FBFFFC',
  },
  insHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  insIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  insAlertIcon: {
    backgroundColor: '#FEE2E2',
  },
  insSavingIcon: {
    backgroundColor: '#DCFCE7',
  },
  insTitleCol: {
    flex: 1,
  },
  insTitle: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  insDate: {
    fontSize: 10,
    color: COLORS.textTertiary,
  },
  impactBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  impactText: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#92400E',
  },
  insDesc: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginVertical: SPACING.xs,
  },
  urduCard: {
    backgroundColor: COLORS.surfaceSubtle,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
    marginVertical: SPACING.xs,
  },
  urduCardText: {
    fontSize: 12,
    color: COLORS.brandPrimary,
    lineHeight: 18,
  },
  insActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: SPACING.xs,
    gap: 4,
  },
  insActionText: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.brandPrimary,
  },
});
