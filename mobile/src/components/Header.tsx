import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { COLORS, SPACING, TYPOGRAPHY, ANDROID_SAFE_INSETS } from '../theme/tokens';

export type AppLanguage = 'roman_urdu' | 'english' | 'urdu';

interface HeaderProps {
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  title?: string;
  subtitle?: string;
  showDetails?: boolean;
  profileInitials?: string;
  currentLanguage?: AppLanguage;
  onSelectLanguage?: (lang: AppLanguage) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenProfile,
  title = 'KharchaAI',
  subtitle,
  profileInitials = 'AY',
  currentLanguage = 'roman_urdu',
  onSelectLanguage,
}) => {
  // Format current date nicely like reference (e.g. "30 November 2026")
  const today = new Date();
  const dateFormatted = today.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const welcomeText =
    subtitle ||
    (currentLanguage === 'roman_urdu'
      ? 'Khush Aamdeed! / Welcome back'
      : currentLanguage === 'urdu'
      ? 'خوش آمدید'
      : 'Hi welcome back');

  return (
    <View style={styles.headerContainer}>
      <View style={styles.topRow}>
        {/* Date on top like reference image */}
        <Text style={styles.dateText}>{dateFormatted}</Text>

        {/* Language selector toggle pills on top right */}
        {onSelectLanguage && (
          <View style={styles.langToggleRow}>
            {(
              [
                ['roman_urdu', 'Roman'],
                ['english', 'Eng'],
                ['urdu', 'اردو'],
              ] as const
            ).map(([code, label]) => (
              <TouchableOpacity
                key={code}
                style={[
                  styles.langPill,
                  currentLanguage === code && styles.langPillActive,
                ]}
                onPress={() => onSelectLanguage(code)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.langPillText,
                    currentLanguage === code && styles.langPillTextActive,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      <View style={styles.headerRow}>
        {/* Left: App Title and Welcome back (Private Audit removed per user request) */}
        <TouchableOpacity
          style={styles.profileSection}
          onPress={onOpenProfile}
          activeOpacity={0.8}
        >
          <View style={styles.titleContainer}>
            <Text style={styles.titleText}>{title}</Text>
            <Text style={styles.subtitleText}>{welcomeText}</Text>
          </View>
        </TouchableOpacity>

        {/* Right: Clean Avatar Circle matching reference image */}
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.avatar}
            onPress={onOpenProfile}
            activeOpacity={0.8}
            accessibilityLabel="Profile"
          >
            <Text style={styles.avatarText}>{profileInitials}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: 'transparent',
    paddingTop: ANDROID_SAFE_INSETS.statusBarHeight + SPACING.sm,
    paddingHorizontal: SPACING.base,
    paddingBottom: SPACING.xs,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  dateText: {
    fontSize: 12,
    color: '#8E94A5',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  langToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#ECEAFB',
    borderRadius: 14,
    padding: 2,
    gap: 2,
  },
  langPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 12,
  },
  langPillActive: {
    backgroundColor: '#4339F2',
  },
  langPillText: {
    fontSize: 10,
    color: '#6B7080',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  langPillTextActive: {
    color: '#FFFFFF',
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: SPACING.sm,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FDE047', // Warm yellow like reference avatar
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#1A1A2E',
    fontSize: 13,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  titleContainer: {
    flex: 1,
  },
  titleText: {
    fontSize: 22,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: '#1A1A2E',
    letterSpacing: -0.4,
  },
  subtitleText: {
    fontSize: 13,
    color: '#8E94A5',
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
