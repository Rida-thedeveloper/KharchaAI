import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';

interface SettingsScreenProps {
  monthlyBudget: number;
  onUpdateBudget: (newBudget: number) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  monthlyBudget,
  onUpdateBudget,
}) => {
  const [budgetInput, setBudgetInput] = useState(monthlyBudget.toString());
  const [urduSubtitles, setUrduSubtitles] = useState(true);
  const [autoSlabAlerts, setAutoSlabAlerts] = useState(true);
  const [offlineSync, setOfflineSync] = useState(true);

  const handleSaveBudget = () => {
    const val = parseFloat(budgetInput.replace(/[^0-9]/g, ''));
    if (!isNaN(val) && val > 0) {
      onUpdateBudget(val);
    }
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Profile Card in Deep Navy */}
      <View style={[styles.profileCard, SHADOWS.card]}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitials}>PK</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>Pakistani Family Account</Text>
          <Text style={styles.profileUrdu}>گھریلو بجٹ کھاتہ</Text>
          <Text style={styles.profileSub}>Karachi, Sindh • DevFest Buildathon</Text>
        </View>
      </View>

      {/* Household Monthly Budget Configuration */}
      <View style={[styles.settingsSection, SHADOWS.subtle]}>
        <Text style={styles.sectionHeading}>Household Monthly Budget Ceiling</Text>
        <Text style={styles.sectionSubtitle}>
          Set your total household ceiling in PKR. KharchaAI alerts you when electricity slabs or grocery caps are approached.
        </Text>

        <View style={styles.budgetInputRow}>
          <Text style={styles.pkrBadge}>Rs.</Text>
          <TextInput
            style={styles.budgetTextInput}
            value={budgetInput}
            onChangeText={setBudgetInput}
            keyboardType="numeric"
            placeholder="65000"
          />
          <TouchableOpacity style={styles.saveBudgetBtn} onPress={handleSaveBudget} activeOpacity={0.8}>
            <Text style={styles.saveBudgetBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Preferences Switches */}
      <View style={[styles.settingsSection, SHADOWS.subtle]}>
        <Text style={styles.sectionHeading}>AI & Language Preferences</Text>

        <View style={styles.switchRow}>
          <View style={styles.switchLabelCol}>
            <Text style={styles.switchTitle}>Urdu & Roman Urdu Prompts</Text>
            <Text style={styles.switchSub}>Display dual Urdu labels across all receipts & voice</Text>
          </View>
          <Switch
            value={urduSubtitles}
            onValueChange={setUrduSubtitles}
            thumbColor={urduSubtitles ? COLORS.royalBlue : '#94A3B8'}
            trackColor={{ false: '#CBD5E1', true: COLORS.iceBlue }}
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.switchRow}>
          <View style={styles.switchLabelCol}>
            <Text style={styles.switchTitle}>300+ Unit Electricity Slab Alert</Text>
            <Text style={styles.switchSub}>Proactively warn before exceeding protected tariff</Text>
          </View>
          <Switch
            value={autoSlabAlerts}
            onValueChange={setAutoSlabAlerts}
            thumbColor={autoSlabAlerts ? COLORS.royalBlue : '#94A3B8'}
            trackColor={{ false: '#CBD5E1', true: COLORS.iceBlue }}
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.switchRow}>
          <View style={styles.switchLabelCol}>
            <Text style={styles.switchTitle}>Offline Voice Caching</Text>
            <Text style={styles.switchSub}>Cache recordings during load shedding/offline</Text>
          </View>
          <Switch
            value={offlineSync}
            onValueChange={setOfflineSync}
            thumbColor={offlineSync ? COLORS.royalBlue : '#94A3B8'}
            trackColor={{ false: '#CBD5E1', true: COLORS.iceBlue }}
          />
        </View>
      </View>

      {/* Cloud & Buildathon Technical Specs */}
      <View style={[styles.cloudInfoCard, SHADOWS.subtle]}>
        <View style={styles.cloudHeader}>
          <Ionicons name="cloud-done-outline" size={17} color={COLORS.royalBlue} />
          <Text style={styles.cloudTitle}>DevFest Pakistan 2026 Buildathon</Text>
        </View>
        <Text style={styles.cloudDetail}>• Active GCP Project: gen-lang-client-0154702453</Text>
        <Text style={styles.cloudDetail}>• Billing Account: Linked & Active</Text>
        <Text style={styles.cloudDetail}>• AI Engine: Vertex AI Gemini 1.5 Flash</Text>
        <Text style={styles.cloudDetail}>• Architecture: React Native + Expo + FastAPI Cloud Run</Text>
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.deepNavy,
    padding: SPACING.base,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: 'rgba(220, 230, 245, 0.18)',
    marginBottom: SPACING.md,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.royalBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  avatarInitials: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.title3,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textInverse,
  },
  profileUrdu: {
    fontSize: 11,
    color: COLORS.iceBlue,
    marginTop: 1,
  },
  profileSub: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.iceBlue,
    marginTop: 2,
    opacity: 0.8,
  },
  settingsSection: {
    backgroundColor: COLORS.surfaceCard,
    padding: SPACING.base,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    marginBottom: SPACING.md,
  },
  sectionHeading: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  sectionSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.charcoalMuted,
    marginTop: 2,
    marginBottom: SPACING.sm,
    lineHeight: 16,
  },
  budgetInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.xs,
  },
  pkrBadge: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.deepNavy,
    marginRight: SPACING.xs,
  },
  budgetTextInput: {
    flex: 1,
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
    paddingVertical: 8,
  },
  saveBudgetBtn: {
    backgroundColor: COLORS.royalBlue,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  saveBudgetBtnText: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.caption,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
  },
  switchLabelCol: {
    flex: 1,
    paddingRight: SPACING.md,
  },
  switchTitle: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.charcoal,
  },
  switchSub: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: COLORS.charcoalMuted,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.surfaceBorder,
    marginVertical: SPACING.xs,
  },
  cloudInfoCard: {
    backgroundColor: COLORS.iceBlueSubtle,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.iceBlue,
    marginBottom: SPACING.base,
  },
  cloudHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.xs,
  },
  cloudTitle: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.deepNavy,
  },
  cloudDetail: {
    fontSize: 11,
    color: COLORS.charcoalMuted,
    marginTop: 2,
  },
});
