import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { FadeIn, PressableScale, PulseRings, TypingDots, Waveform, hapticError, hapticPress, useShake } from '../motion';
import { Chip, GradientButton, IconBadge, Sheet, Tag, TextField } from '../ui';
import { ApiError, apiClient } from '../services/apiClient';
import type { ExpenseCategory, VoiceExpenseParseResponse } from '../types/api';
import { FONT } from '../theme/fonts';
import { pick, type AppLanguage } from '../utils/format';

// expo-audio powers recording on Android / iOS. The browser build uses MediaRecorder.
let AudioModule: any;
let RecordingPresets: any;
let setAudioModeAsync: any;
let useAudioRecorderHook: any;
try {
  const expoAudio = require('expo-audio');
  AudioModule = expoAudio.AudioModule;
  RecordingPresets = expoAudio.RecordingPresets;
  setAudioModeAsync = expoAudio.setAudioModeAsync;
  useAudioRecorderHook = expoAudio.useAudioRecorder;
} catch {
  // expo-audio unavailable — the text box still works.
}
// Constant for the lifetime of the app, so the conditional hook call below is stable.
const NATIVE_RECORDING = Platform.OS !== 'web' && typeof useAudioRecorderHook === 'function' && !!RecordingPresets;
const MAX_SECONDS = 45;

export interface VoiceExpenseSaveInput {
  title: string;
  amount: number;
  category: ExpenseCategory;
  merchant: string | null;
}

interface VoiceModalProps {
  visible: boolean;
  onClose: () => void;
  onAddTransaction: (
    expense: VoiceExpenseSaveInput,
    options?: { silent?: boolean; batchCount?: number },
  ) => Promise<void>;
  language?: AppLanguage;
}

const CATEGORIES: ExpenseCategory[] = [
  'Groceries', 'Electricity', 'Gas', 'Water', 'Fuel & Transport',
  'Education', 'Healthcare', 'Home Maintenance', 'Entertainment', 'Other',
];

const SAMPLE_VOICE_PROMPTS_BY_LANG: Record<AppLanguage, string[]> = {
  roman_urdu: [
    'Mainay 500 ka petrol dalwaya',
    '2000 ki bijli ka bill bhara',
    '1200 ka rashan khareeda',
    'Chai aur samose 180 ke',
    '850 ki dawai li',
  ],
  english: [
    'Filled petrol for 500',
    'Paid electricity bill 2000',
    'Bought groceries for 1200',
    'Tea and snacks 180',
    'Bought medicine for 850',
  ],
  urdu: [
    'میں نے ۵۰۰ کا پٹرول ڈلوایا',
    '۲۰۰۰ کا بجلی کا بل بھرا',
    '۱۲۰۰ کا راشن خریدا',
    'چائے اور سموسے ۱۸۰ کے',
    '۸۵۰ کی دوا لی',
  ],
};

const safeMessage = (error: unknown) => {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Your sign-in session expired. Sign in again to use voice entry.';
    if (error.status === 429) return 'Voice processing is rate limited. Wait a little and try again.';
    if (error.status === 413) return 'That recording is too large. Keep it short and try again.';
    if (error.status === 404) return 'Voice processing endpoint not found. Ensure backend is running.';
    if (error.status === 400 || error.status === 422) return error.serverMessage ?? error.message;
    if (error.code === 'network') return 'Could not reach KharchaAI backend. Check your connection.';
    if ((error.status === 502 || error.status === 503) && error.serverMessage) return error.serverMessage;
    if (error.status === 502) return 'The speech service could not process this recording. Try a shorter, clearer recording.';
    if (error.status === 503) return 'Voice processing is unavailable right now. Check backend configuration.';
    return 'Voice processing failed. Try again.';
  }
  if (error instanceof Error) return error.message;
  return 'Voice processing failed. Please try again.';
};

const formatTimer = (seconds: number) => `0:${String(seconds).padStart(2, '0')}`;

export const VoiceModal: React.FC<VoiceModalProps> = ({ visible, onClose, onAddTransaction, language = 'roman_urdu' }) => {
  const { colors, gradients } = useTheme();
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);
  const [state, setState] = useState<'idle' | 'recording' | 'processing' | 'saving'>('idle');
  const [draft, setDraft] = useState<VoiceExpenseParseResponse | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Other');
  const [merchant, setMerchant] = useState('');
  const [multiExpenses, setMultiExpenses] = useState<Array<{ title: string; amount: string; category: ExpenseCategory; merchant: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [voiceText, setVoiceText] = useState('');
  const [secondsRecorded, setSecondsRecorded] = useState(0);
  const { shake, style: shakeStyle } = useShake();

  // Native recorder (Android / iOS)
  const nativeRecorder = NATIVE_RECORDING ? useAudioRecorderHook(RecordingPresets.HIGH_QUALITY) : null;

  // Web MediaRecorder state
  const webMediaRecorderRef = useRef<any>(null);
  const webStreamRef = useRef<any>(null);
  const webAudioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stoppingRef = useRef(false);

  const stopTimer = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  };

  const cleanupRecording = () => {
    stopTimer();
    if (webMediaRecorderRef.current && webMediaRecorderRef.current.state === 'recording') {
      try { webMediaRecorderRef.current.stop(); } catch { /* already stopped */ }
    }
    if (webStreamRef.current) {
      try { webStreamRef.current.getTracks().forEach((track: any) => track.stop()); } catch { /* ignore */ }
      webStreamRef.current = null;
    }
    if (nativeRecorder && state === 'recording') {
      nativeRecorder.stop().catch(() => undefined);
    }
  };

  useEffect(() => {
    if (!visible) {
      cleanupRecording();
      setState('idle');
      setSecondsRecorded(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Auto-stop at the limit.
  useEffect(() => {
    if (state === 'recording' && secondsRecorded >= MAX_SECONDS) void stopAndProcess();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsRecorded, state]);

  const startTimer = () => {
    setSecondsRecorded(0);
    stopTimer();
    timerIntervalRef.current = setInterval(() => setSecondsRecorded((prev) => Math.min(MAX_SECONDS, prev + 1)), 1000);
  };

  const fail = (message: string) => {
    setError(message);
    hapticError();
    shake();
  };

  const startRecording = async () => {
    setError(null);
    setDraft(null);
    stoppingRef.current = false;
    hapticPress();

    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        fail('Audio recording is not supported in this browser. Type your voice note below instead.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        webStreamRef.current = stream;
        webAudioChunksRef.current = [];

        let mimeType = 'audio/webm';
        if (typeof MediaRecorder !== 'undefined') {
          const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/wav'];
          mimeType = candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? mimeType;
        }
        const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        webMediaRecorderRef.current = mediaRecorder;
        mediaRecorder.ondataavailable = (event: any) => {
          if (event.data && event.data.size > 0) webAudioChunksRef.current.push(event.data);
        };
        // No timeslice: Chrome only writes a well-formed header when the blob is emitted on stop().
        mediaRecorder.start();
        setState('recording');
        startTimer();
      } catch (err: any) {
        setState('idle');
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          fail('Microphone permission was denied. Allow microphone access or type your voice note below.');
        } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
          fail('No microphone found. You can type or paste your voice note below.');
        } else {
          fail(`Could not access microphone: ${err?.message || 'Unknown error'}. Type your voice note below.`);
        }
      }
      return;
    }

    try {
      if (!nativeRecorder || !AudioModule) throw new Error('Recording is not available on this device. Type your voice note below.');
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        fail('Microphone permission denied. Enable the microphone in device settings.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await nativeRecorder.prepareToRecordAsync();
      nativeRecorder.record();
      setState('recording');
      startTimer();
    } catch (err: any) {
      setState('idle');
      fail(err?.message || 'Could not start recording on this device.');
    }
  };

  const stopAndProcess = async () => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    setError(null);
    setState('processing');
    stopTimer();
    hapticPress();

    try {
      const formData = new FormData();
      if (Platform.OS === 'web') {
        const mediaRecorder = webMediaRecorderRef.current;
        if (!mediaRecorder) throw new Error('No active recording found.');
        await new Promise<void>((resolve) => {
          mediaRecorder.ondataavailable = (event: any) => {
            if (event.data && event.data.size > 0) webAudioChunksRef.current.push(event.data);
          };
          mediaRecorder.onstop = () => resolve();
          try { mediaRecorder.stop(); } catch { resolve(); }
        });
        if (webStreamRef.current) {
          webStreamRef.current.getTracks().forEach((track: any) => track.stop());
          webStreamRef.current = null;
        }
        const audioBlob = new Blob(webAudioChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' });
        if (audioBlob.size < 500) throw new Error('Recording was too short. Speak for at least 2 seconds, then tap stop.');
        const ext = mediaRecorder.mimeType && mediaRecorder.mimeType.includes('mp4') ? 'm4a' : 'webm';
        formData.append('file', audioBlob, `voice-entry.${ext}`);
      } else {
        if (!nativeRecorder) throw new Error('No active recording found.');
        await nativeRecorder.stop();
        try { await setAudioModeAsync?.({ allowsRecording: false, playsInSilentMode: true }); } catch { /* non-fatal */ }
        const uri: string | null = nativeRecorder.uri;
        if (!uri) throw new Error('Recording could not be saved. Try again.');
        formData.append('file', { uri, name: 'voice-entry.m4a', type: 'audio/m4a' } as unknown as Blob);
      }

      const parsed = await apiClient.upload<VoiceExpenseParseResponse>('expenses/voice/parse', formData);
      applyParsedResult(parsed);
    } catch (caught) {
      fail(safeMessage(caught));
    } finally {
      setState('idle');
    }
  };

  const handleProcessText = async (textToProcess?: string) => {
    if (state === 'recording' || state === 'processing' || state === 'saving') return;
    const text = (textToProcess ?? voiceText).trim();
    if (!text) {
      fail('Please type a voice note (e.g. "Mainay 500 ka petrol dalwaya").');
      return;
    }
    setError(null);
    setState('processing');
    try {
      const parsed = await apiClient.post<VoiceExpenseParseResponse>('expenses/voice/parse-text', { text });
      applyParsedResult(parsed);
    } catch (caught) {
      fail(safeMessage(caught));
    } finally {
      setState('idle');
    }
  };

  const applyParsedResult = (parsed: VoiceExpenseParseResponse) => {
    setDraft(parsed);
    const items = parsed.expenses && parsed.expenses.length > 0 ? parsed.expenses : [];
    if (items.length > 1) {
      setMultiExpenses(items.map((e) => ({
        title: e.title ?? '',
        amount: e.amount === null ? '' : String(e.amount),
        category: e.category,
        merchant: e.merchant ?? '',
      })));
      setTitle(items[0].title ?? '');
      setAmount(items[0].amount === null ? '' : String(items[0].amount));
      setCategory(items[0].category);
      setMerchant(items[0].merchant ?? '');
    } else {
      setMultiExpenses([]);
      setTitle(parsed.title ?? '');
      setAmount(parsed.amount === null ? '' : String(parsed.amount));
      setCategory(parsed.category);
      setMerchant(parsed.merchant ?? '');
    }
    if ((!parsed.amount || !parsed.title) && items.length === 0) {
      setError('AI ne alfaaz sun liye, lekin cheez aur amount dono nahi mile. Neeche check kar lein.');
    }
  };

  const saveExpense = async () => {
    if (state === 'saving' || state === 'processing') return;
    setError(null);
    setState('saving');
    try {
      if (multiExpenses.length > 1) {
        const validItems = multiExpenses
          .map((exp, idx) => ({ exp, idx, parsedAmt: Number(exp.amount.replace(/,/g, '').trim()) }))
          .filter(({ exp, parsedAmt }) => Boolean(exp.title.trim()) && Number.isFinite(parsedAmt) && parsedAmt > 0);
        if (validItems.length === 0) {
          fail('Koi bhi valid expense save nahi ho saka. Title aur amount check karein.');
          setState('idle');
          return;
        }
        const savedIndices = new Set<number>();
        try {
          for (let i = 0; i < validItems.length; i++) {
            const { exp, idx, parsedAmt } = validItems[i];
            const isLast = i === validItems.length - 1;
            await onAddTransaction(
              {
                title: exp.title.trim(),
                amount: parsedAmt,
                category: exp.category,
                merchant: exp.merchant.trim() || null,
              },
              { silent: !isLast, batchCount: validItems.length },
            );
            savedIndices.add(idx);
          }
        } catch (batchErr) {
          if (savedIndices.size > 0) {
            setMultiExpenses((prev) => prev.filter((_, i) => !savedIndices.has(i)));
          }
          throw batchErr;
        }
      } else {
        const parsedAmount = Number(amount.replace(/,/g, '').trim());
        if (!title.trim()) {
          fail('Enter what you spent money on.');
          setState('idle');
          return;
        }
        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || Math.round(parsedAmount * 100) !== parsedAmount * 100) {
          fail('Enter a valid amount with up to two decimal places.');
          setState('idle');
          return;
        }
        await onAddTransaction({ title: title.trim(), amount: parsedAmount, category, merchant: merchant.trim() || null });
      }
      setDraft(null);
      setMultiExpenses([]);
      setTitle('');
      setAmount('');
      setMerchant('');
      setVoiceText('');
      setState('idle');
      onClose();
    } catch (caught) {
      fail(safeMessage(caught));
      setState('idle');
    }
  };

  const close = () => {
    if (state === 'processing' || state === 'saving') return;
    cleanupRecording();
    setState('idle');
    onClose();
  };

  const recording = state === 'recording';
  const processing = state === 'processing';
  const orbGradient = recording ? gradients.coral : processing ? gradients.brand : gradients.mint;
  const meta = getCategoryMeta(category);

  return (
    <Sheet
      visible={visible}
      onClose={close}
      dismissable={!processing && state !== 'saving'}
      title={L('Bol Kar Likhein', 'Voice Entry', 'بول کر لکھیں')}
      subtitle={L('Urdu, Roman Urdu ya English — AI samajh lega', 'Speak in Urdu, Roman Urdu or English', 'اردو، رومن اردو یا انگریزی — اے آئی سمجھ لے گا')}
      icon={<IconBadge icon="mic" gradient={gradients.mint} size={42} color="#062A1E" />}
    >
      {/* Mic orb */}
      <View style={styles.orbSection}>
        <View style={styles.orbWrap}>
          <PulseRings size={128} color={recording ? colors.coral : colors.mint} active={recording || processing} rings={3} />
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
            disabled={processing || state === 'saving'}
            haptic="none"
            scaleTo={0.9}
            onPress={() => (recording ? void stopAndProcess() : void startRecording())}
            style={[styles.orb, shadow(orbGradient[0], 18, 0.6)]}
          >
            <LinearGradient colors={orbGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.orbGradient}>
              {processing ? (
                <TypingDots color="#FFFFFF" size={9} />
              ) : (
                <Ionicons name={recording ? 'stop' : 'mic'} size={46} color={recording ? '#FFFFFF' : '#062A1E'} />
              )}
            </LinearGradient>
          </PressableScale>
        </View>

        <View style={styles.wave}>
          <Waveform colors={recording ? [colors.coral, colors.saffron] : [colors.mint, colors.primary]} active={recording} height={34} bars={22} />
        </View>

        <Text style={[styles.status, { color: colors.text }]}>
          {recording
            ? `${L('Sun raha hoon…', 'Listening…', 'سن رہا ہوں…')} ${formatTimer(secondsRecorded)} / ${formatTimer(MAX_SECONDS)}`
            : processing
            ? L('AI samajh raha hai…', 'AI is processing…', 'اے آئی سمجھ رہا ہے…')
            : state === 'saving'
            ? L('Save ho raha hai…', 'Saving…', 'محفوظ ہو رہا ہے…')
            : L('Mic dabayein aur boliye', 'Tap the mic and speak', 'مائیک دبائیں اور بولیں')}
        </Text>
        <Text style={[styles.statusSub, { color: colors.textTertiary }]}>
          {recording
            ? L('Rokne ke liye dobara tap karein', 'Tap again to stop', 'روکنے کے لیے دوبارہ دبائیں')
            : L('Jaise: "Mainay 500 ka petrol dalwaya"', 'e.g. "Filled petrol for 500"', 'مثلاً: "میں نے ۵۰۰ کا پٹرول ڈلوایا"')}
        </Text>
      </View>

      {/* Type instead */}
      <Text style={[styles.label, { color: colors.textSecondary }]}>{L('Ya likh kar batayein', 'Or type your expense', 'یا لکھ کر بتائیں')}</Text>
      <View style={styles.inputRow}>
        <TextField
          value={voiceText}
          onChangeText={setVoiceText}
          placeholder={L('Roman Urdu / English…', 'Type here…', 'یہاں لکھیں…')}
          icon="chatbubble-ellipses"
          editable={!processing && state !== 'saving'}
          onSubmitEditing={() => void handleProcessText()}
          containerStyle={{ flex: 1, marginBottom: 0 }}
        />
        <PressableScale
          haptic="press"
          disabled={!voiceText.trim() || processing}
          onPress={() => void handleProcessText()}
          accessibilityLabel="Extract expense"
          style={[styles.sendButton, shadow(gradients.brand[0], 8, 0.35)]}
        >
          <LinearGradient colors={gradients.brand} style={styles.sendGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Ionicons name="sparkles" size={18} color="#FFFFFF" />
          </LinearGradient>
        </PressableScale>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.samples}>
        {SAMPLE_VOICE_PROMPTS_BY_LANG[language].map((sample) => (
          <Chip
            key={sample}
            label={sample}
            icon="flash"
            disabled={processing}
            onPress={() => {
              setVoiceText(sample);
              void handleProcessText(sample);
            }}
          />
        ))}
      </ScrollView>

      {/* Transcript bubble */}
      {draft?.transcript ? (
        <FadeIn from="scale">
          <View style={[styles.bubble, { backgroundColor: colors.primarySoft, borderColor: `${colors.primary}40` }]}>
            <Ionicons name="chatbubble" size={14} color={colors.primaryText} />
            <Text style={[styles.bubbleText, { color: colors.text }]}>“{draft.transcript}”</Text>
          </View>
        </FadeIn>
      ) : null}

      {/* AI result */}
      {draft && (
        <FadeIn from="up" delay={120}>
          <View style={[styles.result, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.resultHeader}>
              <IconBadge icon="checkmark-done" gradient={gradients.mint} size={34} color="#062A1E" />
              <Text style={[styles.resultTitle, { color: colors.text }]}>
                {multiExpenses.length > 1
                  ? L(`AI ne ${multiExpenses.length} kharchay pakar liye!`, `AI detected ${multiExpenses.length} expenses!`, `اے آئی نے ${multiExpenses.length} اخراجات شناخت کر لیے!`)
                  : L('AI ne kharcha pakar liya!', 'Expense detected!', 'اے آئی نے خرچہ شناخت کر لیا!')}
              </Text>
              <Tag label={`${Math.round(draft.confidence * 100)}%`} color={colors.mint} icon="pulse" />
            </View>

            {draft.warnings.map((warning, index) => (
              <View key={`${index}-${warning}`} style={[styles.warning, { backgroundColor: colors.saffronSoft }]}>
                <Ionicons name="warning" size={13} color={colors.saffron} />
                <Text style={[styles.warningText, { color: colors.saffron }]}>{warning}</Text>
              </View>
            ))}

            {multiExpenses.length > 1 ? (
              multiExpenses.map((exp, idx) => {
                const m = getCategoryMeta(exp.category);
                return (
                  <View key={idx} style={[styles.multiRow, { borderColor: colors.border }]}>
                    <View style={styles.multiHead}>
                      <IconBadge icon={m.icon} gradient={m.gradient} size={26} />
                      <Text style={[styles.multiCat, { color: m.color }]}>#{idx + 1} · {L(m.roman, m.label, m.urdu)}</Text>
                    </View>
                    <View style={styles.row}>
                      <TextField
                        value={exp.title}
                        onChangeText={(v) => setMultiExpenses((prev) => prev.map((e, i) => (i === idx ? { ...e, title: v } : e)))}
                        placeholder={L('Cheez ka naam', 'Item name', 'چیز کا نام')}
                        containerStyle={{ flex: 1.4 }}
                      />
                      <TextField
                        value={exp.amount}
                        prefix="Rs"
                        onChangeText={(v) => setMultiExpenses((prev) => prev.map((e, i) => (i === idx ? { ...e, amount: v } : e)))}
                        keyboardType="decimal-pad"
                        placeholder="0"
                        containerStyle={{ flex: 1 }}
                      />
                    </View>
                  </View>
                );
              })
            ) : (
              <>
                <View style={styles.row}>
                  <TextField label={L('Cheez', 'Item', 'تفصیل')} icon="pricetag" value={title} onChangeText={setTitle} placeholder={L('Petrol, Biryani…', 'Petrol, Groceries…', 'پٹرول، راشن…')} containerStyle={{ flex: 1.3 }} />
                  <TextField label={L('Raqam', 'Amount', 'رقم')} prefix="Rs" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="500" containerStyle={{ flex: 1 }} />
                </View>
                <Text style={[styles.label, { color: colors.textSecondary }]}>{L('Category', 'Category', 'زمرہ')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.samples}>
                  {CATEGORIES.map((item) => {
                    const m = getCategoryMeta(item);
                    return <Chip key={item} label={L(m.roman, m.label, m.urdu)} icon={m.icon} color={m.color} selected={category === item} onPress={() => setCategory(item)} />;
                  })}
                </ScrollView>
                <TextField label={L('Dukan (optional)', 'Store (optional)', 'دکان (اختیاری)')} icon="storefront" value={merchant} onChangeText={setMerchant} placeholder={L('Shell, D-Watson, Naheed', 'Store name', 'دکان کا نام')} />
              </>
            )}

            <Animated.View style={shakeStyle}>
              <GradientButton
                label={
                  state === 'saving'
                    ? L('Save ho raha hai…', 'Saving…', 'محفوظ ہو رہا ہے…')
                    : multiExpenses.length > 1
                    ? L(`Sab ${multiExpenses.length} Save Karein`, `Save all ${multiExpenses.length}`, `تمام ${multiExpenses.length} محفوظ کریں`)
                    : `${L('Save', 'Save', 'محفوظ کریں')} · Rs ${amount || '0'}`
                }
                icon="checkmark-circle"
                gradient={multiExpenses.length > 1 ? gradients.brand : (meta.gradient as [string, string])}
                loading={state === 'saving'}
                onPress={() => void saveExpense()}
                size="lg"
              />
            </Animated.View>
          </View>
        </FadeIn>
      )}

      {!!error && (
        <Animated.View style={[styles.error, { backgroundColor: colors.coralSoft }, shakeStyle]} accessibilityRole="alert">
          <Ionicons name="alert-circle" size={16} color={colors.coral} />
          <Text style={[styles.errorText, { color: colors.coral }]}>{error}</Text>
        </Animated.View>
      )}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  orbSection: {
    alignItems: 'center',
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  orbWrap: {
    width: 128,
    height: 128,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orb: {
    width: 118,
    height: 118,
    borderRadius: 59,
  },
  orbGradient: {
    flex: 1,
    borderRadius: 59,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  wave: {
    marginTop: SPACING.lg,
  },
  status: {
    marginTop: SPACING.md,
    fontSize: 17,
    fontFamily: FONT.heavy,
    fontVariant: ['tabular-nums'],
  },
  statusSub: {
    marginTop: 3,
    fontSize: 12.5,
    fontFamily: FONT.semibold,
  },
  label: {
    fontSize: 12,
    fontFamily: FONT.bold,
    marginBottom: 8,
    marginLeft: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  sendButton: {
    width: 50,
    height: 50,
    borderRadius: 16,
  },
  sendGradient: {
    flex: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  samples: {
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
  },
  bubble: {
    flexDirection: 'row',
    gap: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    borderTopLeftRadius: 6,
    borderWidth: 1,
    marginBottom: SPACING.md,
  },
  bubbleText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
    fontFamily: FONT.semibold,
  },
  result: {
    borderWidth: 1,
    borderRadius: RADIUS.xl,
    padding: SPACING.base,
    marginBottom: SPACING.md,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  resultTitle: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONT.heavy,
  },
  warning: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    padding: 8,
    borderRadius: RADIUS.sm,
    marginBottom: SPACING.sm,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontFamily: FONT.semibold,
  },
  multiRow: {
    borderTopWidth: 1,
    paddingTop: SPACING.md,
    marginBottom: SPACING.xs,
  },
  multiHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.sm,
  },
  multiCat: {
    fontSize: 12,
    fontFamily: FONT.heavy,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: FONT.semibold,
  },
});
