import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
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
      {/* Top Banner */}
      <View style={[styles.headerBanner, SHADOWS.card]}>
        <Text style={styles.bannerTitle}>AI Insights</Text>
        <Text style={styles.bannerSubtitle}>
          Spending patterns and budget analysis
        </Text>
      </View>

      {/* Month-over-Month Comparison */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Monthly Comparison</Text>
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

              <View style={styles.compValuesRow}>
                <View>
                  <Text style={styles.compValLabel}>This Month</Text>
                  <Text style={styles.compValAmount}>Rs. {item.currentMonth.toLocaleString()}</Text>
                </View>
                <View style={styles.compValRight}>
                  <Text style={styles.compValLabel}>Previous</Text>
                  <Text style={styles.compValPrev}>Rs. {item.previousMonth.toLocaleString()}</Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      {/* Actionable Insights List */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Smart Alerts</Text>
      </View>

      <View style={styles.insightsList}>
        {insights.map((insight) => (
          <View key={insight.id} style={[styles.insightCard, SHADOWS.subtle]}>
            <View style={styles.insightTop}>
              <View style={styles.insightIconCircle}>
                <Ionicons
                  name={
                    insight.type === 'alert'
                      ? 'alert-circle'
                      : insight.type === 'saving'
                      ? 'bulb'
                      : 'information-circle'
                  }
                  size={18}
                  color={
                    insight.type === 'alert'
                      ? COLORS.danger
                      : insight.type === 'saving'
                      ? COLORS.mutedGold
                      : COLORS.royalBlue
                  }
                />
              </View>
              <View style={styles.insightHeaderText}>
                <Text style={styles.insightTitle}>{insight.title}</Text>
              </View>
            </View>

            <Text style={styles.insightDescription}>{insight.description}</Text>

            {insight.actionText && (
              <View style={styles.suggestionBox}>
                <Text style={styles.suggestionText}>
                  💡 {insight.actionText}
                </Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    backgroundColor: COLORS.background,
  },
  headerBanner: {
    backgroundColor: COLORS.deepNavy,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FFFFFF',
  },
  bannerSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.72)',
    marginTop: 2,
  },
  sectionHeader: {
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  comparisonGrid: {
    paddingHorizontal: SPACING.base,
    gap: SPACING.sm,
  },
  comparisonCard: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  compTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  compCategory: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.charcoal,
  },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    gap: 3,
  },
  changeIncrease: {
    backgroundColor: COLORS.dangerLight,
  },
  changeFlat: {
    backgroundColor: COLORS.surfaceSubtle,
  },
  changeDecrease: {
    backgroundColor: COLORS.iceBlue,
  },
  changeText: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  compValuesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  compValLabel: {
    fontSize: 11,
    color: COLORS.charcoalLight,
    marginBottom: 2,
  },
  compValAmount: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  compValRight: {
    alignItems: 'flex-end',
  },
  compValPrev: {
    fontSize: 13,
    color: COLORS.charcoalMuted,
  },
  insightsList: {
    paddingHorizontal: SPACING.base,
    gap: SPACING.sm,
  },
  insightCard: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  insightTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  insightIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightHeaderText: {
    flex: 1,
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  insightDescription: {
    fontSize: 12.5,
    color: COLORS.charcoalMuted,
    lineHeight: 18,
  },
  suggestionBox: {
    marginTop: SPACING.sm,
    padding: SPACING.sm,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.sm,
  },
  suggestionText: {
    fontSize: 12,
    color: COLORS.royalBlue,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
});
