import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../auth/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { Breathe, FadeIn, Float, ND, PressableScale, hapticError, useShake } from '../motion';
import { AmbientBackground, GradientButton, TextField } from '../ui';
import { FONT } from '../theme/fonts';

const FLOATERS: Array<{ emoji: string; top: string; left: string; size: number; delay: number }> = [
  { emoji: '🪙', top: '8%', left: '10%', size: 26, delay: 0 },
  { emoji: '🧾', top: '14%', left: '80%', size: 24, delay: 400 },
  { emoji: '🎙️', top: '36%', left: '6%', size: 20, delay: 800 },
  { emoji: '📊', top: '30%', left: '86%', size: 22, delay: 1200 },
];

export const AuthScreen: React.FC = () => {
  const { signIn, signUp, isLoading, configurationError, operationError, clearError } = useAuth();
  const { colors, gradients, isDark } = useTheme();
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const unavailable = Boolean(configurationError) || isLoading;
  const { shake, style: shakeStyle } = useShake();

  // Intro animated splash sequence
  // Stage 0: Roman Urdu ("Har Kharchay Ka Smart Hisaab")
  // Stage 1: English ("Smart Household Expense & Budget Auditor with AI")
  // Stage 2: Dismiss intro and show Auth UI
  const [introPhase, setIntroPhase] = useState<'roman' | 'english' | 'done'>('roman');
  const introFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Fade in Roman Urdu intro
    Animated.timing(introFade, {
      toValue: 1,
      duration: 600,
      useNativeDriver: ND,
    }).start();

    // After 2.5 seconds, transition to English intro
    const timer1 = setTimeout(() => {
      Animated.timing(introFade, {
        toValue: 0,
        duration: 350,
        useNativeDriver: ND,
      }).start(() => {
        setIntroPhase('english');
        Animated.timing(introFade, {
          toValue: 1,
          duration: 450,
          useNativeDriver: ND,
        }).start();
      });
    }, 2400);

    // After 5 seconds total, transition to Auth screen
    const timer2 = setTimeout(() => {
      Animated.timing(introFade, {
        toValue: 0,
        duration: 400,
        useNativeDriver: ND,
      }).start(() => {
        setIntroPhase('done');
      });
    }, 5000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [introFade]);

  const skipIntro = () => {
    Animated.timing(introFade, {
      toValue: 0,
      duration: 250,
      useNativeDriver: ND,
    }).start(() => {
      setIntroPhase('done');
    });
  };

  const slide = useRef(new Animated.Value(0)).current;
  const [segmentWidth, setSegmentWidth] = useState(0);
  useEffect(() => {
    Animated.spring(slide, { toValue: isCreatingAccount ? 1 : 0, useNativeDriver: ND, speed: 18, bounciness: 8 }).start();
  }, [isCreatingAccount, slide]);

  const fail = (message: string) => {
    setFormError(message);
    hapticError();
    shake();
  };

  const handleSubmit = async () => {
    setFormError(null);
    clearError();
    if (!email.trim() || !password) {
      fail('Enter your email and password to continue.');
      return;
    }
    if (isCreatingAccount && password.length < 6) {
      fail('Choose a password with at least 6 characters.');
      return;
    }
    setIsSubmitting(true);
    try {
      if (isCreatingAccount) await signUp(email, password);
      else await signIn(email, password);
    } catch (error) {
      fail(error instanceof Error ? error.message : 'Authentication failed. Try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = (create: boolean) => {
    setIsCreatingAccount(create);
    setFormError(null);
    clearError();
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AmbientBackground />
      {FLOATERS.map((floater) => (
        <View key={floater.emoji} pointerEvents="none" style={[styles.floater, { top: floater.top as any, left: floater.left as any }]}>
          <FadeIn delay={floater.delay} from="scale">
            <Float distance={10} duration={3000 + floater.delay}>
              <Text style={{ fontFamily: FONT.regular, fontSize: floater.size, opacity: 0.85 }}>{floater.emoji}</Text>
            </Float>
          </FadeIn>
        </View>
      ))}

      {introPhase !== 'done' ? (
        <View style={[styles.introOverlay, { backgroundColor: isDark ? 'rgba(9, 10, 19, 0.96)' : 'rgba(243, 242, 251, 0.98)' }]}>
          <Animated.View style={[styles.introContent, { opacity: introFade }]}>
            <Breathe min={0.96} max={1.05}>
              <View style={[styles.logoShadow, shadow(gradients.hero[0], 28, 0.65)]}>
                <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.logo, { width: 104, height: 104, borderRadius: 36 }]}>
                  <Text style={[styles.logoText, { fontSize: 52 }]}>K</Text>
                </LinearGradient>
              </View>
            </Breathe>

            <Text style={[styles.brandName, { color: colors.text, fontSize: 36, marginTop: SPACING.xl }]}>
              Kharcha<Text style={{ color: colors.primaryText }}>AI</Text>
            </Text>

            {introPhase === 'roman' ? (
              <View style={styles.introTextBox}>
                <Text style={[styles.introTagline, { color: colors.text }]}>Har Kharchay Ka Smart Hisaab</Text>
                <Text style={[styles.introSubtagline, { color: colors.textSecondary }]}>
                  Aapke ghar ke roz marrah ke akhrajaat aur budget ka hoshiyar auditor.
                </Text>
              </View>
            ) : (
              <View style={styles.introTextBox}>
                <Text style={[styles.introTagline, { color: colors.text }]}>Smart Household Auditor</Text>
                <Text style={[styles.introSubtagline, { color: colors.textSecondary }]}>
                  Track expenses, audit family budgets & save smartly with AI.
                </Text>
              </View>
            )}

            <PressableScale onPress={skipIntro} style={[styles.skipBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}>
              <Text style={[styles.skipText, { color: colors.primaryText }]}>Aagay Barhein →</Text>
            </PressableScale>
          </Animated.View>
        </View>
      ) : null}

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <FadeIn from="scale" duration={600} style={styles.brand}>
            <Breathe min={0.97} max={1.04}>
              <View style={[styles.logoShadow, shadow(gradients.hero[0], 20, 0.6)]}>
                <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
                  <Text style={styles.logoText}>K</Text>
                </LinearGradient>
              </View>
            </Breathe>
            <Text style={[styles.brandName, { color: colors.text }]}>
              Kharcha<Text style={{ color: colors.primaryText }}>AI</Text>
            </Text>
            <Text style={[styles.tagline, { color: colors.textSecondary }]}>Har kharchay ka smart hisaab ✨</Text>
          </FadeIn>

          <FadeIn delay={150} style={styles.features}>
            {[
              { icon: 'mic' as const, label: 'Bol kar', color: colors.mint },
              { icon: 'scan' as const, label: 'Scan', color: colors.primaryText },
              { icon: 'sparkles' as const, label: 'AI Audit', color: colors.saffron },
            ].map((feature) => (
              <View key={feature.label} style={[styles.feature, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name={feature.icon} size={13} color={feature.color} />
                <Text style={[styles.featureText, { color: colors.text }]}>{feature.label}</Text>
              </View>
            ))}
          </FadeIn>

          <FadeIn delay={250}>
            <Animated.View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
                shadow('#000', 18, isDark ? 0.45 : 0.1),
                shakeStyle,
              ]}
            >
              <View
                style={[styles.segment, { backgroundColor: colors.surfaceAlt }]}
                onLayout={(event) => setSegmentWidth((event.nativeEvent.layout.width - 8) / 2)}
              >
                {segmentWidth > 0 && (
                  <Animated.View
                    style={[
                      styles.segmentIndicator,
                      {
                        width: segmentWidth,
                        transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [0, segmentWidth] }) }],
                      },
                    ]}
                  >
                    <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                  </Animated.View>
                )}
                {[false, true].map((create) => (
                  <PressableScale key={String(create)} onPress={() => switchMode(create)} style={styles.segmentTab} accessibilityRole="tab" accessibilityState={{ selected: isCreatingAccount === create }}>
                    <Text style={[styles.segmentText, { color: isCreatingAccount === create ? '#FFFFFF' : colors.textSecondary }]}>
                      {create ? 'Naya account' : 'Sign in'}
                    </Text>
                  </PressableScale>
                ))}
              </View>

              <Text style={[styles.heading, { color: colors.text }]}>{isCreatingAccount ? 'Khush aamdeed! ✨' : 'Wapas aagaye! 👋'}</Text>
              <Text style={[styles.subheading, { color: colors.textSecondary }]}>
                {isCreatingAccount ? 'Apne ghar ka hisab shuru karein — 30 second mein.' : 'Apne ghar ke records tak mehfooz pohanch.'}
              </Text>

              {configurationError ? (
                <View style={[styles.notice, { backgroundColor: colors.saffronSoft, borderColor: `${colors.saffron}55` }]}>
                  <Text style={[styles.noticeTitle, { color: colors.saffron }]}>Authentication setup is needed</Text>
                  <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
                    Add the public Firebase app values listed in mobile/.env.example, then enable Email/Password sign-in in your Firebase project.
                  </Text>
                </View>
              ) : null}

              {isLoading ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Checking sign-in…</Text>
                </View>
              ) : null}

              <TextField
                label="Email"
                icon="mail"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                editable={!isSubmitting}
                keyboardType="email-address"
                onChangeText={(value) => {
                  setEmail(value);
                  setFormError(null);
                  clearError();
                }}
                placeholder="you@example.com"
                textContentType="emailAddress"
                value={email}
                returnKeyType="next"
              />

              <View>
                <TextField
                  label="Password"
                  icon="lock-closed"
                  autoCapitalize="none"
                  autoComplete={isCreatingAccount ? 'new-password' : 'password'}
                  editable={!isSubmitting}
                  onChangeText={(value) => {
                    setPassword(value);
                    setFormError(null);
                    clearError();
                  }}
                  onSubmitEditing={handleSubmit}
                  placeholder={isCreatingAccount ? 'Kam az kam 6 characters' : 'Apna password'}
                  secureTextEntry={!showPassword}
                  textContentType={isCreatingAccount ? 'newPassword' : 'password'}
                  value={password}
                  returnKeyType="go"
                  style={{ paddingRight: 36 }}
                />
                <PressableScale
                  onPress={() => setShowPassword((value) => !value)}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  hitSlop={10}
                  style={styles.eye}
                >
                  <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={18} color={colors.textTertiary} />
                </PressableScale>
              </View>

              {formError || operationError ? (
                <View accessibilityRole="alert" style={[styles.error, { backgroundColor: colors.coralSoft }]}>
                  <Ionicons name="alert-circle" size={15} color={colors.coral} />
                  <Text style={[styles.errorText, { color: colors.coral }]}>{formError ?? operationError}</Text>
                </View>
              ) : null}

              <GradientButton
                label={isCreatingAccount ? 'Account banayein' : 'Sign in'}
                icon={isCreatingAccount ? 'rocket' : 'arrow-forward-circle'}
                onPress={() => void handleSubmit()}
                loading={isSubmitting}
                disabled={unavailable}
                size="lg"
                style={{ marginTop: SPACING.sm }}
              />
            </Animated.View>
          </FadeIn>

          <FadeIn delay={400} style={styles.privacy}>
            <Ionicons name="shield-checkmark" size={13} color={colors.mint} />
            <Text style={[styles.privacyText, { color: colors.textTertiary }]}>Aapka data sirf aapke verified account se juda hai.</Text>
          </FadeIn>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  floater: { position: 'absolute' },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.xl,
    paddingTop: SPACING.xxl + SPACING.lg,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  brand: { alignItems: 'center' },
  logoShadow: {
    borderRadius: 30,
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  logoText: {
    color: '#FFFFFF',
    fontSize: 44,
    fontFamily: FONT.black,
    letterSpacing: -2,
  },
  brandName: {
    fontSize: 34,
    fontFamily: FONT.black,
    letterSpacing: -1.2,
    marginTop: SPACING.lg,
  },
  tagline: { fontSize: 14.5, fontFamily: FONT.semibold, marginTop: 4 },
  features: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  featureText: { fontSize: 12, fontFamily: FONT.heavy },
  card: {
    borderRadius: RADIUS.xxl,
    borderWidth: 1,
    padding: SPACING.lg,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: RADIUS.full,
    padding: 4,
    marginBottom: SPACING.lg,
  },
  segmentIndicator: {
    position: 'absolute',
    top: 4,
    left: 4,
    bottom: 4,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  segmentTab: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  segmentText: { fontSize: 13, fontFamily: FONT.heavy },
  heading: { fontSize: 22, fontFamily: FONT.black, letterSpacing: -0.5 },
  subheading: { fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: SPACING.lg, fontFamily: FONT.medium },
  notice: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.base,
  },
  noticeTitle: { fontSize: 13, fontFamily: FONT.heavy },
  noticeText: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginTop: 4 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: SPACING.md },
  loadingText: { fontFamily: FONT.regular, fontSize: 13 },
  eye: { position: 'absolute', right: 14, top: 39 },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.sm,
  },
  errorText: { flex: 1, fontSize: 12.5, fontFamily: FONT.semibold },
  privacy: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: SPACING.lg,
  },
  privacyText: { fontSize: 12, fontFamily: FONT.semibold },
  introOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,

  },
  introContent: {
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 360,
    width: '100%',
  },
  introTextBox: {
    marginTop: SPACING.lg,
    alignItems: 'center',
    minHeight: 88,
  },
  introTagline: {
    fontSize: 20,
    fontFamily: FONT.bold,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  introSubtagline: {
    fontSize: 14,
    fontFamily: FONT.medium,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 21,
  },
  skipBtn: {
    marginTop: SPACING.xxl,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  skipText: {
    fontSize: 13,
    fontFamily: FONT.bold,
  },
});
