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
  const [autoAlerts, setAutoAlerts] = useState(true);
  const [offlineMode, setOfflineMode] = useState(true);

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
      {/* Profile Card */}
      <View style={[styles.profileCard, SHADOWS.card]}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarInitials}>KA</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>KharchaAI Account</Text>
          <Text style={styles.profileSub}>Household Financial Agent</Text>
        </View>
      </View>

      {/* Monthly Budget Setting */}
      <View style={[styles.settingsSection, SHADOWS.subtle]}>
        <Text style={styles.sectionHeading}>Monthly Total Budget</Text>
        <Text style={styles.sectionSubtitle}>
          Set your total household spending ceiling in PKR.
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
        <Text style={styles.sectionHeading}>Preferences</Text>

        <View style={styles.switchRow}>
          <View style={styles.switchLabelCol}>
            <Text style={styles.switchTitle}>Smart Price Alerts</Text>
            <Text style={styles.switchDesc}>Get alerted when utility slabs or prices spike</Text>
          </View>
          <Switch
            value={autoAlerts}
            onValueChange={setAutoAlerts}
            trackColor={{ false: COLORS.surfaceBorder, true: COLORS.royalBlue }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.switchRow}>
          <View style={styles.switchLabelCol}>
            <Text style={styles.switchTitle}>Offline Receipt Cache</Text>
            <Text style={styles.switchDesc}>Store offline expenses locally</Text>
          </View>
          <Switch
            value={offlineMode}
            onValueChange={setOfflineMode}
            trackColor={{ false: COLORS.surfaceBorder, true: COLORS.royalBlue }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      {/* About Box */}
      <View style={[styles.aboutCard, SHADOWS.subtle]}>
        <Text style={styles.aboutTitle}>KharchaAI Mobile</Text>
        <Text style={styles.aboutVersion}>Version 1.1.0 • DevFest Pakistan 2026</Text>
        <Text style={styles.aboutTagline}>Har Kharchay Ka Smart Hisaab</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    backgroundColor: COLORS.background,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.deepNavy,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1.5,
    borderColor: 'rgba(220, 230, 245, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FFFFFF',
  },
  profileSub: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.72)',
    marginTop: 2,
  },
  settingsSection: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
    marginBottom: SPACING.md,
    lineHeight: 16,
  },
  budgetInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  pkrBadge: {
    fontSize: 15,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  budgetTextInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 9,
    fontSize: 16,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  saveBudgetBtn: {
    backgroundColor: COLORS.royalBlue,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
  },
  saveBudgetBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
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
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.charcoal,
  },
  switchDesc: {
    fontSize: 11.5,
    color: COLORS.charcoalLight,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.surfaceBorder,
    marginVertical: SPACING.sm,
  },
  aboutCard: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.md,
    padding: SPACING.base,
    marginHorizontal: SPACING.base,
    marginTop: SPACING.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  aboutTitle: {
    fontSize: 14,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  aboutVersion: {
    fontSize: 12,
    color: COLORS.charcoalLight,
    marginTop: 2,
  },
  aboutTagline: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.royalBlue,
    marginTop: 4,
  },
});
