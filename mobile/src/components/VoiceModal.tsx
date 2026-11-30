import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';
import { ApiError, apiClient } from '../services/apiClient';
import type { ExpenseCategory, VoiceExpenseParseResponse, VoiceExpenseItem } from '../types/api';

// Native expo-audio imports for Android / iOS
let AudioModule: any;
let RecordingPresets: any;
let setAudioModeAsync: any;
let useAudioRecorder: any;
let useAudioRecorderState: any;

try {
  const expoAudio = require('expo-audio');
  AudioModule = expoAudio.AudioModule;
  RecordingPresets = expoAudio.RecordingPresets;
  setAudioModeAsync = expoAudio.setAudioModeAsync;
  useAudioRecorder = expoAudio.useAudioRecorder;
  useAudioRecorderState = expoAudio.useAudioRecorderState;
} catch {
  // Graceful fallback if expo-audio is absent on certain platforms
}

export interface VoiceExpenseSaveInput {
  title: string;
  amount: number;
  category: ExpenseCategory;
  merchant: string | null;
}

interface VoiceModalProps {
  visible: boolean;
  onClose: () => void;
  onAddTransaction: (expense: VoiceExpenseSaveInput) => Promise<void>;
}

const CATEGORIES: ExpenseCategory[] = [
  'Groceries',
  'Electricity',
  'Gas',
  'Water',
  'Fuel & Transport',
  'Education',
  'Healthcare',
  'Home Maintenance',
  'Entertainment',
  'Other',
];

const SAMPLE_VOICE_PROMPTS = [
  'Mainay 500 ka petrol dalwaya',
  '2000 ki bijli ka bill bhara',
  '1200 ka rashan khareeda',
  'Bought milk and eggs for 450',
  'Chai aur samose 180 ke liye',
];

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

export const VoiceModal: React.FC<VoiceModalProps> = ({ visible, onClose, onAddTransaction }) => {
  const [state, setState] = useState<'idle' | 'recording' | 'processing' | 'saving'>('idle');
  const [draft, setDraft] = useState<VoiceExpenseParseResponse | null>(null);
  // Single-expense edit fields (for when only one expense is detected)
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Other');
  const [merchant, setMerchant] = useState('');
  // Multi-expense list (editable rows when multiple are detected)
  const [multiExpenses, setMultiExpenses] = useState<Array<{ title: string; amount: string; category: ExpenseCategory; merchant: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [voiceText, setVoiceText] = useState('');
  const [secondsRecorded, setSecondsRecorded] = useState(0);

  // Web MediaRecorder state
  const webMediaRecorderRef = useRef<any>(null);
  const webStreamRef = useRef<any>(null);
  const webAudioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);

  // Stop recording on modal dismiss
  useEffect(() => {
    if (!visible) {
      cleanupRecording();
      setState('idle');
      setSecondsRecorded(0);
    }
  }, [visible]);

  const cleanupRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (webMediaRecorderRef.current && webMediaRecorderRef.current.state === 'recording') {
      try {
        webMediaRecorderRef.current.stop();
      } catch {}
    }
    if (webStreamRef.current) {
      try {
        webStreamRef.current.getTracks().forEach((track: any) => track.stop());
      } catch {}
      webStreamRef.current = null;
    }
  };

  const startRecording = async () => {
    setError(null);
    setDraft(null);

    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError('Audio recording is not supported in this browser. Please use the voice note text field below.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        webStreamRef.current = stream;
        webAudioChunksRef.current = [];

        // Check supported mime type
        let mimeType = 'audio/webm';
        if (typeof MediaRecorder !== 'undefined') {
          if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
            mimeType = 'audio/webm;codecs=opus';
          } else if (MediaRecorder.isTypeSupported('audio/webm')) {
            mimeType = 'audio/webm';
          } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
            mimeType = 'audio/mp4';
          } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
            mimeType = 'audio/ogg;codecs=opus';
          } else if (MediaRecorder.isTypeSupported('audio/wav')) {
            mimeType = 'audio/wav';
          }
        }

        const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        webMediaRecorderRef.current = mediaRecorder;

        mediaRecorder.ondataavailable = (event: any) => {
          if (event.data && event.data.size > 0) {
            webAudioChunksRef.current.push(event.data);
          }
        };

        // Do not pass a timeslice to start() - Chrome creates a fully valid, well-formed
        // media file header only when data is emitted as a single complete blob on stop().
        mediaRecorder.start();
        setState('recording');
        setSecondsRecorded(0);

        timerIntervalRef.current = setInterval(() => {
          setSecondsRecorded((prev) => {
            if (prev >= 44) {
              void stopAndProcess();
              return 45;
            }
            return prev + 1;
          });
        }, 1000);
      } catch (err: any) {
        setState('idle');
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setError('Microphone permission was denied. Allow microphone access in your browser or type your voice note below.');
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setError('No microphone found on your device. You can type or paste your voice note below.');
        } else {
          setError('Could not access microphone: ' + (err.message || 'Unknown error') + '. You can type your voice note below.');
        }
      }
    } else {
      // Native iOS / Android fallback using expo-audio if available
      try {
        if (!AudioModule) throw new Error('Audio module not available');
        const permission = await AudioModule.requestRecordingPermissionsAsync();
        if (!permission.granted) {
          setError('Microphone permission denied. Enable microphone in device settings.');
          return;
        }
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        setState('recording');
      } catch (err: any) {
        setState('idle');
        setError(err.message || 'Could not start recording on mobile device.');
      }
    }
  };

  const stopAndProcess = async () => {
    setError(null);
    setState('processing');

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (Platform.OS === 'web') {
      const mediaRecorder = webMediaRecorderRef.current;
      if (!mediaRecorder) {
        setState('idle');
        setError('No active recording found.');
        return;
      }

      try {
        await new Promise<void>((resolve) => {
          mediaRecorder.ondataavailable = (event: any) => {
            if (event.data && event.data.size > 0) {
              webAudioChunksRef.current.push(event.data);
            }
          };
          mediaRecorder.onstop = () => resolve();
          try {
            mediaRecorder.stop();
          } catch {
            resolve();
          }
        });

        if (webStreamRef.current) {
          webStreamRef.current.getTracks().forEach((track: any) => track.stop());
          webStreamRef.current = null;
        }

        const audioBlob = new Blob(webAudioChunksRef.current, {
          type: mediaRecorder.mimeType || 'audio/webm',
        });

        if (audioBlob.size < 500) {
          throw new Error('Recording was too short or empty. Speak clearly for at least 2 seconds and tap stop.');
        }

        const formData = new FormData();
        const ext = mediaRecorder.mimeType && mediaRecorder.mimeType.includes('mp4') ? 'm4a' : 'webm';
        formData.append('file', audioBlob, `voice-entry.${ext}`);

        const parsed = await apiClient.upload<VoiceExpenseParseResponse>('expenses/voice/parse', formData);
        applyParsedResult(parsed);
      } catch (caught) {
        setError(safeMessage(caught));
      } finally {
        setState('idle');
      }
    } else {
      setState('idle');
    }
  };

  const handleProcessText = async (textToProcess?: string) => {
    const text = (textToProcess ?? voiceText).trim();
    if (!text) {
      setError('Please enter or speak a voice note (e.g. "Mainay 500 ka petrol dalwaya").');
      return;
    }

    setError(null);
    setState('processing');
    try {
      const parsed = await apiClient.post<VoiceExpenseParseResponse>('expenses/voice/parse-text', { text });
      applyParsedResult(parsed);
    } catch (caught) {
      setError(safeMessage(caught));
    } finally {
      setState('idle');
    }
  };

  const applyParsedResult = (parsed: VoiceExpenseParseResponse) => {
    setDraft(parsed);
    // If multiple expenses detected, populate multi-expense list
    const items = parsed.expenses && parsed.expenses.length > 0 ? parsed.expenses : [];
    if (items.length > 1) {
      setMultiExpenses(items.map((e) => ({
        title: e.title ?? '',
        amount: e.amount === null ? '' : String(e.amount),
        category: e.category,
        merchant: e.merchant ?? '',
      })));
      // Also populate first-item fields for display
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
    if (!parsed.amount || !parsed.title) {
      if (items.length === 0) {
        setError('AI recognized the words, but could not detect both an item and amount. Review or adjust the fields below.');
      }
    }
  };

  const saveExpense = async () => {
    setError(null);
    setState('saving');
    try {
      if (multiExpenses.length > 1) {
        // Save all detected expenses one by one
        let savedCount = 0;
        for (const exp of multiExpenses) {
          const parsedAmt = Number(exp.amount.replace(/,/g, '').trim());
          if (!exp.title.trim() || !Number.isFinite(parsedAmt) || parsedAmt <= 0) continue;
          await onAddTransaction({
            title: exp.title.trim(),
            amount: parsedAmt,
            category: exp.category,
            merchant: exp.merchant.trim() || null,
          });
          savedCount++;
        }
        if (savedCount === 0) {
          setError('Koi bhi valid expense save nahi ho saka. Title aur amount check karein.');
          setState('idle');
          return;
        }
      } else {
        // Single expense
        const parsedAmount = Number(amount.replace(/,/g, '').trim());
        if (!title.trim()) {
          setError('Enter what you spent money on.');
          setState('idle');
          return;
        }
        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || Math.round(parsedAmount * 100) !== parsedAmount * 100) {
          setError('Enter a valid amount with up to two decimal places.');
          setState('idle');
          return;
        }
        await onAddTransaction({
          title: title.trim(),
          amount: parsedAmount,
          category,
          merchant: merchant.trim() || null,
        });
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
      setError(safeMessage(caught));
      setState('idle');
    }
  };

  const close = () => {
    if (state === 'processing' || state === 'saving') return;
    cleanupRecording();
    setState('idle');
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, SHADOWS.floating]}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.modalTitle}>AI Voice Expense Entry</Text>
              <Text style={styles.modalUrduSub}>Urdu, Roman Urdu, ya English mein boliye</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close voice entry" onPress={close} style={styles.closeBtn}>
              <Ionicons name="close" size={18} color={COLORS.charcoal} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {/* Microphone Center Button */}
            <View style={styles.micCenterSection}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={state === 'recording' ? 'Stop recording' : 'Start recording'}
                style={[styles.micCircle, state === 'recording' && styles.micRecording]}
                disabled={state === 'processing' || state === 'saving'}
                onPress={() => (state === 'recording' ? void stopAndProcess() : void startRecording())}
              >
                {state === 'processing' ? (
                  <ActivityIndicator color={COLORS.textInverse} />
                ) : (
                  <Ionicons name={state === 'recording' ? 'stop' : 'mic-outline'} size={32} color={COLORS.textInverse} />
                )}
              </TouchableOpacity>
              <Text style={styles.statusLabel}>
                {state === 'recording'
                  ? `Recording Â· ${secondsRecorded}s / 45s (Tap to stop)`
                  : state === 'processing'
                  ? 'Transcribing & categorizing with AIâ€¦'
                  : state === 'saving'
                  ? 'Saving expenseâ€¦'
                  : 'Tap microphone to speak'}
              </Text>
            </View>

            {/* Direct Voice Note / Roman Urdu Input Option */}
            <View style={styles.inputContainer}>
              <Text style={styles.sectionLabel}>Ya voice note yahan likhein (Roman Urdu / English):</Text>
              <View style={styles.textInputRow}>
                <TextInput
                  value={voiceText}
                  onChangeText={setVoiceText}
                  placeholder='Jaise: "Mainay 500 ka petrol dalwaya"'
                  placeholderTextColor={COLORS.charcoalLight}
                  style={styles.voiceTextInput}
                  onSubmitEditing={() => void handleProcessText()}
                />
                <TouchableOpacity
                  style={[styles.extractButton, (!voiceText.trim() || state === 'processing') && styles.disabledButton]}
                  disabled={!voiceText.trim() || state === 'processing'}
                  onPress={() => void handleProcessText()}
                >
                  <Ionicons name="sparkles" size={16} color={COLORS.textInverse} />
                  <Text style={styles.extractButtonText}>Nikalo</Text>
                </TouchableOpacity>
              </View>

              {/* Quick Sample Chips */}
              <View style={styles.quickChipsRow}>
                {SAMPLE_VOICE_PROMPTS.map((sample, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.quickChip}
                    onPress={() => {
                      setVoiceText(sample);
                      void handleProcessText(sample);
                    }}
                  >
                    <Text style={styles.quickChipText}>{sample}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Transcription Box */}
            <View style={styles.speechBox}>
              <Text style={styles.speechKicker}>DETECTED TRANSCRIPT</Text>
              <Text style={styles.speechText}>
                {draft?.transcript || 'Aapki boli hui awaz ya voice note yahan nazar aye ga.'}
              </Text>
            </View>

            {/* AI Result Card */}
            {draft && (
              <View style={styles.resultBox}>
                <View style={styles.resultHeader}>
                  <Ionicons name="checkmark-circle-outline" size={18} color={COLORS.royalBlue} />
                  <Text style={styles.resultAgentTitle}>
                    {multiExpenses.length > 1
                      ? `AI Ne ${multiExpenses.length} Expenses Detect Kar Liye!`
                      : 'AI Ne Expense Detect Kar Liya!'}
                  </Text>
                  <Text style={styles.confidenceText}>{Math.round(draft.confidence * 100)}% Confidence</Text>
                </View>

                {draft.warnings.map((warning, index) => (
                  <Text key={`${index}-${warning}`} style={styles.warningText}>
                    {'\u26a0\ufe0f'} {warning}
                  </Text>
                ))}

                {multiExpenses.length > 1 ? (
                  multiExpenses.map((exp, idx) => (
                    <View key={idx} style={styles.multiExpenseRow}>
                      <Text style={styles.resLabel}>#{idx + 1} &nbsp; {exp.category}</Text>
                      <TextInput
                        value={exp.title}
                        onChangeText={(v) =>
                          setMultiExpenses((prev) => prev.map((e, i) => i === idx ? { ...e, title: v } : e))
                        }
                        style={styles.input}
                        placeholder="Cheez ka naam"
                      />
                      <TextInput
                        value={exp.amount}
                        onChangeText={(v) =>
                          setMultiExpenses((prev) => prev.map((e, i) => i === idx ? { ...e, amount: v } : e))
                        }
                        style={styles.input}
                        keyboardType="decimal-pad"
                        placeholder="Amount (PKR)"
                      />
                    </View>
                  ))
                ) : (
                  <>
                    <Text style={styles.resLabel}>Expense Title / Cheez Ka Naam</Text>
                    <TextInput
                      value={title}
                      onChangeText={setTitle}
                      style={styles.input}
                      placeholder="e.g. Petrol, Biryani, Bijli ka bill"
                    />

                    <Text style={styles.resLabel}>Amount (PKR)</Text>
                    <TextInput
                      value={amount}
                      onChangeText={setAmount}
                      style={styles.input}
                      keyboardType="decimal-pad"
                      placeholder="e.g. 500"
                    />

                    <Text style={[styles.resLabel, styles.categoryLabel]}>Category (Auto-Categorized)</Text>
                    <View style={styles.categoryWrap}>
                      {CATEGORIES.map((item) => (
                        <TouchableOpacity
                          key={item}
                          accessibilityRole="button"
                          onPress={() => setCategory(item)}
                          style={[styles.categoryChip, category === item && styles.categoryChipSelected]}
                        >
                          <Text style={[styles.categoryChipText, category === item && styles.categoryChipTextSelected]}>
                            {item}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <Text style={[styles.resLabel, styles.categoryLabel]}>Merchant / Dukan (Optional)</Text>
                    <TextInput
                      value={merchant}
                      onChangeText={setMerchant}
                      style={styles.input}
                      placeholder="e.g. Shell, D-Watson, Naheed"
                    />
                  </>
                )}

                <TouchableOpacity
                  style={[styles.confirmButton, state === 'saving' && styles.disabledButton]}
                  disabled={state === 'saving'}
                  onPress={() => void saveExpense()}
                >
                  {state === 'saving' ? (
                    <ActivityIndicator color={COLORS.textInverse} />
                  ) : (
                    <Ionicons name="checkmark-sharp" size={18} color={COLORS.textInverse} />
                  )}
                  <Text style={styles.confirmButtonText}>
                    {state === 'saving'
                      ? 'Saving Expenses...'
                      : multiExpenses.length > 1
                      ? `Save All ${multiExpenses.length} Expenses`
                      : 'Save Expense (PKR ' + (amount || '0') + ')'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {!!error && (
              <View accessibilityRole="alert" style={styles.errorBox}>
                <Ionicons name="alert-circle-outline" size={16} color={COLORS.danger} style={{ marginRight: 6 }} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.tipsSection}>
              <Text style={styles.tipsTitle}>Urdu / Roman Urdu Examples</Text>
              <Text style={styles.tipPhrase}>â€¢ "Mainay 500 ka petrol dalwaya"</Text>
              <Text style={styles.tipPhrase}>â€¢ "2000 ki bijli ka bill bhara"</Text>
              <Text style={styles.tipPhrase}>â€¢ "D-Watson se 850 ki dawai li"</Text>
              <Text style={styles.tipPhrase}>â€¢ "Sabzi mandi se 600 ke aam khareeday"</Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(26, 26, 46, 0.65)',
    justifyContent: Platform.OS === 'web' ? 'center' : 'flex-end',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 16 : 0,
  },
  multiExpenseRow: {
    borderWidth: 1,
    borderColor: '#ECEAFB',
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    backgroundColor: '#F9F8FE',
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: SPACING.base,
    paddingBottom: Platform.OS === 'android' ? SPACING.xl : SPACING.xxl,
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 10,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  modalTitle: { fontSize: TYPOGRAPHY.fontSizes.title3, fontWeight: TYPOGRAPHY.fontWeights.bold, color: COLORS.deepNavy },
  modalUrduSub: { fontSize: TYPOGRAPHY.fontSizes.caption, color: COLORS.charcoalMuted, marginTop: 2 },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.surfaceSubtle, alignItems: 'center', justifyContent: 'center' },
  content: { paddingBottom: SPACING.xl },
  micCenterSection: { alignItems: 'center', justifyContent: 'center', marginVertical: SPACING.sm, minHeight: 90 },
  micCircle: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.royalBlue, ...SHADOWS.card },
  micRecording: { backgroundColor: COLORS.danger },
  statusLabel: { marginTop: SPACING.sm, textAlign: 'center', fontSize: TYPOGRAPHY.fontSizes.callout, fontWeight: TYPOGRAPHY.fontWeights.semibold, color: COLORS.deepNavy },
  inputContainer: { marginVertical: SPACING.sm },
  sectionLabel: { fontSize: 11, fontWeight: TYPOGRAPHY.fontWeights.semibold, color: COLORS.charcoalMuted, marginBottom: 4 },
  textInputRow: { flexDirection: 'row', gap: SPACING.xs, alignItems: 'center' },
  voiceTextInput: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    color: COLORS.charcoal,
    backgroundColor: COLORS.surfaceCard,
    fontSize: TYPOGRAPHY.fontSizes.callout,
  },
  extractButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.royalBlue,
    paddingHorizontal: SPACING.md,
    height: 40,
    borderRadius: RADIUS.sm,
    justifyContent: 'center',
  },
  extractButtonText: { color: COLORS.textInverse, fontWeight: TYPOGRAPHY.fontWeights.bold, fontSize: 12 },
  quickChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: SPACING.xs },
  quickChip: {
    backgroundColor: COLORS.iceBlueSubtle,
    borderWidth: 1,
    borderColor: COLORS.iceBlue,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  quickChipText: { fontSize: 10, color: COLORS.royalBlue, fontWeight: TYPOGRAPHY.fontWeights.medium },
  speechBox: {
    backgroundColor: COLORS.surfaceSubtle,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    marginVertical: SPACING.xs,
  },
  speechKicker: { fontSize: 10, fontWeight: TYPOGRAPHY.fontWeights.bold, color: COLORS.charcoalLight, letterSpacing: 0.5, marginBottom: 4 },
  speechText: { fontSize: TYPOGRAPHY.fontSizes.body, color: COLORS.charcoal, lineHeight: 22 },
  resultBox: { backgroundColor: COLORS.iceBlueSubtle, borderWidth: 1, borderColor: COLORS.iceBlue, padding: SPACING.md, borderRadius: RADIUS.md, marginVertical: SPACING.xs },
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: SPACING.sm },
  resultAgentTitle: { fontSize: TYPOGRAPHY.fontSizes.micro + 1, fontWeight: TYPOGRAPHY.fontWeights.bold, color: COLORS.deepNavy, flex: 1 },
  confidenceText: { fontSize: 10, fontWeight: TYPOGRAPHY.fontWeights.semibold, color: COLORS.royalBlue },
  resLabel: { fontSize: 11, color: COLORS.charcoalMuted, marginTop: SPACING.xs },
  input: { minHeight: 40, borderWidth: 1, borderColor: COLORS.surfaceBorder, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.sm, color: COLORS.charcoal, backgroundColor: COLORS.surfaceCard },
  categoryLabel: { marginTop: SPACING.sm },
  categoryWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginTop: SPACING.xs },
  categoryChip: { borderWidth: 1, borderColor: COLORS.surfaceBorder, backgroundColor: COLORS.surfaceCard, paddingHorizontal: SPACING.sm, paddingVertical: 6, borderRadius: RADIUS.full },
  categoryChipSelected: { borderColor: COLORS.royalBlue, backgroundColor: COLORS.iceBlue },
  categoryChipText: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.micro },
  categoryChipTextSelected: { color: COLORS.deepNavy, fontWeight: TYPOGRAPHY.fontWeights.bold },
  warningText: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.micro, marginBottom: SPACING.xs },
  confirmButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.royalBlue, paddingVertical: 12, borderRadius: RADIUS.md, gap: SPACING.xs, marginTop: SPACING.md },
  confirmButtonText: { color: COLORS.textInverse, fontSize: TYPOGRAPHY.fontSizes.body, fontWeight: TYPOGRAPHY.fontWeights.bold },
  disabledButton: { opacity: 0.5 },
  errorBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.dangerLight, padding: SPACING.sm, borderRadius: RADIUS.sm, marginTop: SPACING.sm },
  errorText: { color: COLORS.danger, fontSize: TYPOGRAPHY.fontSizes.callout, flex: 1 },
  tipsSection: { marginTop: SPACING.sm, paddingTop: SPACING.sm, borderTopWidth: 1, borderTopColor: COLORS.surfaceBorder },
  tipsTitle: { fontSize: 11, fontWeight: TYPOGRAPHY.fontWeights.semibold, color: COLORS.charcoalMuted, marginBottom: 4 },
  tipPhrase: { fontSize: 11, color: COLORS.charcoalLight, marginVertical: 1 },
});
