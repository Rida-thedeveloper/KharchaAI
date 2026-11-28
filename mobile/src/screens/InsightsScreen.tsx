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
      {/* Top Banner: Financial Intelligence in Deep Navy */}
      <View style={[styles.headerBanner, SHADOWS.card]}>
        <View style={styles.agentTag}>
          <Ionicons name="sparkles" size={12} color={COLORS.mutedGold} />
          <Text style={styles.agentTagText}>AI FINANCIAL AUDIT</Text>
        </View>
        <Text style={styles.bannerTitle}>Spending Intelligence & Auditing</Text>
        <Text style={styles.bannerUrdu}>گھریلو اخراجات کی تفصیلی رپورٹ اور بچت کے مشورے</Text>
        <Text style={styles.bannerSubtitle}>
          Real-time pattern analysis across your receipts, utility bills, and voice records.
        </Text>
      </View>

      {/* Month-over-Month Comparison Grid */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Month-over-Month Variance</Text>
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
                      isIncrease ? COLORS.danger : isFlat ? COLORS.charcoalMuted : COLORS.royalBlue
                    }
                  />
                  <Text
                    style={[
                      styles.changeText,
                      {
                        color: isIncrease
                          ? COLORS.danger
                          : isFlat
                          ? COLORS.charcoalMuted
                          : COLORS.royalBlue,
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
        <Text style={styles.sectionTitle}>Auditing Alerts & Savings</Text>
        <Text style={styles.sectionUrdu}>بچت اور اہم انتباہ</Text>
      </View>

      <View style={styles.insightsList}>
        {insights.map((ins) => {
          const isAlert = ins.type === 'alert';

          return (
            <View
              key={ins.id}
              style={[
                styles.insightCard,
                isAlert ? styles.insightAlertCard : styles.insightNormalCard,
                SHADOWS.card,
              ]}
            >
              <View style={styles.insHeaderRow}>
                <View
                  style={[
                    styles.insIconWrap,
                    isAlert ? styles.insAlertIcon : styles.insNormalIcon,
                  ]}
                >
                  <Ionicons
                    name={isAlert ? 'warning-outline' : 'sparkles-outline'}
                    size={17}
                    color={isAlert ? COLORS.danger : COLORS.royalBlue}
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
                  <Ionicons name="arrow-forward" size={13} color={COLORS.royalBlue} />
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
    paddingTop: SPACING.xs,
  },
  headerBanner: {
    backgroundColor: COLORS.deepNavy,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    borderWidth: 1,
    borderColor: 'rgba(220, 230, 245, 0.18)',
  },
  agentTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(213, 180, 91, 0.18)',
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: RADIUS.xs,
    gap: 4,
    marginBottom: SPACING.xs,
  },
  agentTagText: {
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.mutedGold,
    letterSpacing: 0.5,
  },
  bannerTitle: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textInverse,
    marginTop: 2,
  },
  bannerUrdu: {
    fontSize: 12,
    color: COLORS.iceBlue,
    marginTop: 2,
  },
  bannerSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.iceBlue,
    marginTop: SPACING.xs,
    lineHeight: 16,
    opacity: 0.85,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: SPACING.base,
    marginBottom: SPACING.sm,
    gap: SPACING.xs,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  sectionUrdu: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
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
    color: COLORS.charcoal,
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
    backgroundColor: COLORS.dangerLight,
  },
  changeDecrease: {
    backgroundColor: COLORS.iceBlue,
  },
  changeFlat: {
    backgroundColor: COLORS.surfaceSubtle,
  },
  changeText: {
    fontSize: 10.5,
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
    color: COLORS.charcoalLight,
  },
  currAmount: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.charcoal,
    marginTop: 1,
  },
  prevCol: {
    alignItems: 'flex-end',
  },
  prevAmount: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.charcoalMuted,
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
  insightNormalCard: {
    borderColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.surfaceCard,
  },
  insHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  insIconWrap: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.xs,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  insAlertIcon: {
    backgroundColor: COLORS.dangerLight,
  },
  insNormalIcon: {
    backgroundColor: COLORS.iceBlue,
  },
  insTitleCol: {
    flex: 1,
  },
  insTitle: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  insDate: {
    fontSize: 10,
    color: COLORS.charcoalLight,
  },
  impactBadge: {
    backgroundColor: COLORS.iceBlue,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.xs,
  },
  impactText: {
    fontSize: 10.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.royalBlue,
  },
  insDesc: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.charcoalMuted,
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
    color: COLORS.deepNavy,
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
    color: COLORS.royalBlue,
  },
});
