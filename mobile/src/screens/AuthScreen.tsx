import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from '../theme/tokens';
import { useAuth } from '../auth/AuthContext';

export const AuthScreen: React.FC = () => {
  const { signIn, signUp, isLoading, configurationError, operationError, clearError } = useAuth();
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const unavailable = Boolean(configurationError) || isLoading;

  const handleSubmit = async () => {
    setFormError(null);
    clearError();
    if (!email.trim() || !password) {
      setFormError('Enter your email and password to continue.');
      return;
    }
    if (isCreatingAccount && password.length < 6) {
      setFormError('Choose a password with at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isCreatingAccount) await signUp(email, password);
      else await signIn(email, password);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Authentication failed. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.brandMark}><Text style={styles.brandMarkText}>K</Text></View>
          <Text style={styles.brandName}>KharchaAI</Text>
          <Text style={styles.tagline}>Your household finances, clearly in hand.</Text>

          <View style={styles.card}>
            <Text style={styles.heading}>{isCreatingAccount ? 'Create your account' : 'Welcome back'}</Text>
            <Text style={styles.subheading}>Sign in to securely access your household records.</Text>

            {configurationError ? (
              <View style={styles.notice}>
                <Text style={styles.noticeTitle}>Authentication setup is needed</Text>
                <Text style={styles.noticeText}>
                  Add the public Firebase app values listed in mobile/.env.example, then enable Email/Password sign-in in your Firebase project.
                </Text>
              </View>
            ) : null}

            {isLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={COLORS.royalBlue} />
                <Text style={styles.loadingText}>Checking sign-in…</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Email address</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              editable={!isSubmitting}
              keyboardType="email-address"
              onChangeText={(value) => { setEmail(value); setFormError(null); clearError(); }}
              placeholder="you@example.com"
              placeholderTextColor={COLORS.charcoalLight}
              style={styles.input}
              textContentType="emailAddress"
              value={email}
              returnKeyType="next"
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              autoCapitalize="none"
              autoComplete={isCreatingAccount ? 'new-password' : 'password'}
              editable={!isSubmitting}
              onChangeText={(value) => { setPassword(value); setFormError(null); clearError(); }}
              onSubmitEditing={handleSubmit}
              placeholder="Enter your password"
              placeholderTextColor={COLORS.charcoalLight}
              secureTextEntry
              style={styles.input}
              textContentType={isCreatingAccount ? 'newPassword' : 'password'}
              value={password}
              returnKeyType="go"
            />

            {formError || operationError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>{formError ?? operationError}</Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={unavailable || isSubmitting}
              onPress={handleSubmit}
              style={({ pressed }) => [
                styles.primaryButton,
                (unavailable || isSubmitting) && styles.buttonDisabled,
                pressed && !unavailable && !isSubmitting && styles.buttonPressed,
              ]}
            >
              {isSubmitting ? <ActivityIndicator color={COLORS.textInverse} /> : (
                <Text style={styles.primaryButtonText}>{isCreatingAccount ? 'Create account' : 'Sign in'}</Text>
              )}
            </Pressable>

            <View style={styles.toggleRow}>
              <Text style={styles.togglePrompt}>{isCreatingAccount ? 'Already have an account?' : 'New to KharchaAI?'}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setIsCreatingAccount((current) => !current);
                  setFormError(null);
                  clearError();
                }}
              >
                <Text style={styles.toggleAction}>{isCreatingAccount ? 'Sign in' : 'Create account'}</Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.privacyNote}>Your financial records stay tied to your verified account.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // Soft lavender-white background (matches app theme — NOT solid purple)
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
  },
  // Purple K badge — purple accent on light background
  brandMark: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.royalBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  brandMarkText: { color: COLORS.textInverse, fontSize: 28, fontWeight: TYPOGRAPHY.fontWeights.heavy },
  // Dark brand name on light bg
  brandName: { color: COLORS.textPrimary, fontSize: TYPOGRAPHY.fontSizes.title1, fontWeight: TYPOGRAPHY.fontWeights.bold, textAlign: 'center' },
  tagline: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.body, textAlign: 'center', marginTop: SPACING.xs, marginBottom: SPACING.xl },
  // White card with lavender border
  card: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    // subtle shadow
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 3,
  },
  heading: { color: COLORS.royalBlue, fontSize: TYPOGRAPHY.fontSizes.title2, fontWeight: TYPOGRAPHY.fontWeights.bold },
  subheading: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.body, lineHeight: TYPOGRAPHY.lineHeights.body, marginTop: SPACING.xs, marginBottom: SPACING.lg },
  notice: { backgroundColor: COLORS.infoLight, borderRadius: RADIUS.sm, padding: SPACING.md, marginBottom: SPACING.base },
  noticeTitle: { color: COLORS.deepNavy, fontWeight: TYPOGRAPHY.fontWeights.bold, fontSize: TYPOGRAPHY.fontSizes.callout },
  noticeText: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.caption, lineHeight: TYPOGRAPHY.lineHeights.caption, marginTop: SPACING.xs },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.base },
  loadingText: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.caption },
  label: { color: COLORS.charcoal, fontSize: TYPOGRAPHY.fontSizes.callout, fontWeight: TYPOGRAPHY.fontWeights.semibold, marginBottom: SPACING.xs, marginTop: SPACING.sm },
  // Inputs: soft lavender-tinted bg with hairline purple border
  input: { backgroundColor: COLORS.surfaceSubtle, borderColor: COLORS.surfaceBorder, borderWidth: 1, borderRadius: RADIUS.sm, color: COLORS.textPrimary, minHeight: 48, paddingHorizontal: SPACING.md, fontSize: TYPOGRAPHY.fontSizes.body },
  errorText: { color: COLORS.danger, fontSize: TYPOGRAPHY.fontSizes.caption, lineHeight: TYPOGRAPHY.lineHeights.caption, marginTop: SPACING.md },
  primaryButton: { minHeight: 50, borderRadius: RADIUS.sm, backgroundColor: COLORS.royalBlue, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.lg },
  primaryButtonText: { color: COLORS.textInverse, fontWeight: TYPOGRAPHY.fontWeights.bold, fontSize: TYPOGRAPHY.fontSizes.body },
  buttonDisabled: { opacity: 0.5 },
  buttonPressed: { backgroundColor: COLORS.royalBlueHover },
  toggleRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.lg },
  togglePrompt: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.caption },
  toggleAction: { color: COLORS.royalBlue, fontSize: TYPOGRAPHY.fontSizes.caption, fontWeight: TYPOGRAPHY.fontWeights.bold },
  // Privacy note: dark muted text on light bg (not white-on-purple anymore)
  privacyNote: { color: COLORS.charcoalLight, fontSize: TYPOGRAPHY.fontSizes.caption, textAlign: 'center', marginTop: SPACING.lg },
});
