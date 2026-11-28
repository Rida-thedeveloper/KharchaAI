import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Platform,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS } from '../theme/tokens';
import { Transaction } from '../types';

interface VoiceModalProps {
  visible: boolean;
  onClose: () => void;
  onAddTransaction: (tx: Partial<Transaction>) => void;
}

export const VoiceModal: React.FC<VoiceModalProps> = ({
  visible,
  onClose,
  onAddTransaction,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recognizedText, setRecognizedText] = useState('');
  const [pulseAnim] = useState(new Animated.Value(1));
  const [parsedResult, setParsedResult] = useState<{
    title: string;
    amount: number;
    category: string;
    merchant: string;
    confidence: string;
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setIsRecording(true);
      setRecognizedText('Listening to Urdu / Roman Urdu speech...');
      setParsedResult(null);

      // Start gentle pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.25,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();

      // Simulate realistic voice recognition after 2.2 seconds
      const timer = setTimeout(() => {
        setIsRecording(false);
        setRecognizedText('“آج امتیاز سپر مارکیٹ سے چار ہزار پانچ سو روپے کا راشن خریدا”\n(Aaj Imtiaz se 4,500 rupay ka rashan lia)');
        setParsedResult({
          title: 'Grocery Supplies (Imtiaz)',
          amount: 4500,
          category: 'groceries',
          merchant: 'Imtiaz Super Market',
          confidence: '98% (Vertex AI Urdu NLP)',
        });
      }, 2400);

      return () => clearTimeout(timer);
    }
  }, [visible]);

  const handleConfirm = () => {
    if (parsedResult) {
      onAddTransaction({
        title: parsedResult.title,
        amount: parsedResult.amount,
        category: 'groceries',
        source: 'voice',
        merchant: parsedResult.merchant,
        notes: `Urdu Voice Input: "${recognizedText.slice(0, 40)}..."`,
        date: 'Today, Just now',
      });
      onClose();
    }
  };

  const samplePhrases = [
    '“500 rupay ka doodh aur 200 ki roti li”',
    '“K-Electric ka bill 18,500 pay kiya”',
    '“Total Parco se 3000 ka petrol dalwaya”',
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.modalCard, SHADOWS.floating]}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.modalTitle}>Urdu & Roman Urdu Voice AI</Text>
              <Text style={styles.modalUrduSub}>بولیے اور خرچہ خودکار ریکارڈ کروائیں</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Mic Visualizer */}
          <View style={styles.micCenterSection}>
            <Animated.View
              style={[
                styles.pulseRing,
                {
                  transform: [{ scale: pulseAnim }],
                  opacity: isRecording ? 0.35 : 0.1,
                },
              ]}
            />
            <TouchableOpacity
              style={[
                styles.micCircle,
                isRecording ? styles.micRecording : styles.micIdle,
              ]}
              onPress={() => setIsRecording(!isRecording)}
              activeOpacity={0.8}
            >
              <Ionicons
                name={isRecording ? 'mic' : 'mic-outline'}
                size={38}
                color={COLORS.textInverse}
              />
            </TouchableOpacity>

            <Text style={styles.statusLabel}>
              {isRecording ? 'Gemini Live Listening...' : 'Speech Processed'}
            </Text>
          </View>

          {/* Transcribed Speech Box */}
          <View style={styles.speechBox}>
            <Text style={styles.speechKicker}>DETECTED SPEECH (اردو)</Text>
            <Text style={styles.speechText}>{recognizedText}</Text>
          </View>

          {/* Parsed Gemini Agent Result */}
          {parsedResult && (
            <View style={styles.resultBox}>
              <View style={styles.resultHeader}>
                <Ionicons name="sparkles" size={14} color={COLORS.brandPrimary} />
                <Text style={styles.resultAgentTitle}>KharchaAI Agent Extraction</Text>
                <Text style={styles.confidenceText}>{parsedResult.confidence}</Text>
              </View>

              <View style={styles.resultGrid}>
                <View style={styles.resultCol}>
                  <Text style={styles.resLabel}>Expense Item</Text>
                  <Text style={styles.resValue}>{parsedResult.title}</Text>
                </View>
                <View style={styles.resultCol}>
                  <Text style={styles.resLabel}>Detected Amount</Text>
                  <Text style={styles.resAmount}>Rs. {parsedResult.amount.toLocaleString()}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.confirmButton}
                onPress={handleConfirm}
                activeOpacity={0.8}
              >
                <Ionicons name="checkmark-sharp" size={18} color={COLORS.textInverse} />
                <Text style={styles.confirmButtonText}>Save to Kharchay (خرچہ محفوظ کریں)</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Sample Prompts */}
          <View style={styles.tipsSection}>
            <Text style={styles.tipsTitle}>Example prompts you can speak naturally:</Text>
            {samplePhrases.map((phrase, idx) => (
              <Text key={idx} style={styles.tipPhrase}>
                • {phrase}
              </Text>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surfaceCard,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.base,
    paddingBottom: Platform.OS === 'android' ? SPACING.xl : SPACING.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  modalTitle: {
    fontSize: TYPOGRAPHY.fontSizes.title3,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  modalUrduSub: {
    fontSize: TYPOGRAPHY.fontSizes.caption,
    color: COLORS.brandPrimaryMedium,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micCenterSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: SPACING.md,
    height: 120,
  },
  pulseRing: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.brandPrimaryLight,
  },
  micCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  micRecording: {
    backgroundColor: COLORS.brandPrimary,
  },
  micIdle: {
    backgroundColor: COLORS.brandPrimaryMedium,
  },
  statusLabel: {
    marginTop: SPACING.sm,
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.brandPrimary,
  },
  speechBox: {
    backgroundColor: COLORS.surfaceSubtle,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    marginBottom: SPACING.sm,
  },
  speechKicker: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textTertiary,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  speechText: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textPrimary,
    lineHeight: 22,
  },
  resultBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginVertical: SPACING.xs,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: SPACING.sm,
  },
  resultAgentTitle: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.brandPrimary,
    flex: 1,
  },
  confidenceText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.success,
  },
  resultGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  resultCol: {
    flex: 1,
  },
  resLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  resValue: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  resAmount: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.brandPrimary,
    marginTop: 2,
  },
  confirmButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.brandPrimary,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    gap: SPACING.xs,
  },
  confirmButtonText: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  tipsSection: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceBorder,
  },
  tipsTitle: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  tipPhrase: {
    fontSize: 11,
    color: COLORS.textTertiary,
    marginVertical: 1,
  },
});
