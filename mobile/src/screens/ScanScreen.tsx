import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';
import { Transaction } from '../types';

interface ScanScreenProps {
  onAddTransaction: (tx: Partial<Transaction>) => void;
  onOpenVoice: () => void;
}

export const ScanScreen: React.FC<ScanScreenProps> = ({
  onAddTransaction,
  onOpenVoice,
}) => {
  const [activeTab, setActiveTab] = useState<'receipt' | 'bill'>('receipt');
  const [isProcessing, setIsProcessing] = useState(false);
  const [scanResult, setScanResult] = useState<{
    type: 'receipt' | 'bill';
    merchant: string;
    date: string;
    totalAmount: number;
    category: string;
    items: { name: string; qty: string; price: number }[];
    units?: number;
    consumerNo?: string;
  } | null>(null);

  const simulateReceiptScan = () => {
    setIsProcessing(true);
    setScanResult(null);

    setTimeout(() => {
      setIsProcessing(false);
      setScanResult({
        type: 'receipt',
        merchant: 'Imtiaz Mega Store - Clifton Karachi',
        date: '28 Nov 2026',
        totalAmount: 7650,
        category: 'groceries',
        items: [
          { name: 'Habib Cooking Oil 5L', qty: '1 Can', price: 3250 },
          { name: 'Guard Basmati Rice 5kg', qty: '1 Bag', price: 2200 },
          { name: 'Tapal Danedar Tea 475g', qty: '1 Pkt', price: 780 },
          { name: 'National Salt & Spices', qty: '3 Items', price: 420 },
          { name: 'Surf Excel Quick Wash 1kg', qty: '1 Pkt', price: 650 },
          { name: 'Govt Sales Tax & GST', qty: 'Included', price: 350 },
        ],
      });
    }, 1800);
  };

  const simulateBillScan = () => {
    setIsProcessing(true);
    setScanResult(null);

    setTimeout(() => {
      setIsProcessing(false);
      setScanResult({
        type: 'bill',
        merchant: 'K-Electric Limited (Bill ID: KE-98213)',
        date: 'Due: 02 Dec 2026',
        totalAmount: 18450,
        category: 'electricity',
        units: 328,
        consumerNo: '040001289123',
        items: [
          { name: 'Electricity Units (328 Units)', qty: 'Slab 300+', price: 13120 },
          { name: 'Fuel Charges Adjustment (FCA)', qty: 'Regulated', price: 2180 },
          { name: 'Electricity Duty & TV Fee', qty: 'Fixed', price: 350 },
          { name: 'Sales Tax & Advance Tax', qty: 'FBR Tax', price: 2800 },
        ],
      });
    }, 1800);
  };

  const handleSaveToTransactions = () => {
    if (scanResult) {
      onAddTransaction({
        title: scanResult.type === 'receipt' ? 'Imtiaz Grocery Receipt' : 'K-Electric Utility Bill',
        amount: scanResult.totalAmount,
        category: scanResult.category as any,
        merchant: scanResult.merchant,
        source: scanResult.type === 'receipt' ? 'receipt' : 'bill',
        notes: `Parsed via Gemini Vertex AI OCR • ${scanResult.items.length} items verified`,
        date: 'Today',
      });
      setScanResult(null);
    }
  };

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Top Selector: Grocery Receipt vs Utility Bill */}
      <View style={styles.segmentContainer}>
        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'receipt' && styles.segmentBtnActive]}
          onPress={() => {
            setActiveTab('receipt');
            setScanResult(null);
          }}
          activeOpacity={0.8}
        >
          <Ionicons
            name="receipt-outline"
            size={16}
            color={activeTab === 'receipt' ? COLORS.brandPrimary : COLORS.textSecondary}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'receipt' && styles.segmentTextActive,
            ]}
          >
            Grocery Receipt
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.segmentBtn, activeTab === 'bill' && styles.segmentBtnActive]}
          onPress={() => {
            setActiveTab('bill');
            setScanResult(null);
          }}
          activeOpacity={0.8}
        >
          <Ionicons
            name="flash-outline"
            size={16}
            color={activeTab === 'bill' ? COLORS.brandPrimary : COLORS.textSecondary}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'bill' && styles.segmentTextActive,
            ]}
          >
            Utility Bill (PDF/Img)
          </Text>
        </TouchableOpacity>
      </View>

      {/* Camera / Document Viewfinder Frame */}
      <View style={[styles.viewfinderBox, SHADOWS.card]}>
        <View style={styles.cornerTL} />
        <View style={styles.cornerTR} />
        <View style={styles.cornerBL} />
        <View style={styles.cornerBR} />

        {isProcessing ? (
          <View style={styles.processingCenter}>
            <ActivityIndicator size="large" color={COLORS.brandPrimary} />
            <Text style={styles.processingText}>Vertex AI Gemini 1.5 Flash Parsing...</Text>
            <Text style={styles.processingUrdu}>رسید کا ڈیٹا نکالا جا رہا ہے</Text>
          </View>
        ) : (
          <View style={styles.viewfinderInner}>
            <View style={styles.scannerIconCircle}>
              <Ionicons
                name={activeTab === 'receipt' ? 'document-text-outline' : 'flash'}
                size={34}
                color={COLORS.brandPrimary}
              />
            </View>
            <Text style={styles.viewfinderTitle}>
              {activeTab === 'receipt'
                ? 'Align Grocery Receipt / Bill'
                : 'Upload or Snap K-Electric / Sui Gas Bill'}
            </Text>
            <Text style={styles.viewfinderSubtitle}>
              {activeTab === 'receipt'
                ? 'Our AI agent reads store names, itemized prices, GST & handwritten slips'
                : 'Reads Consumer No, billing units, due date & unpaid charges'}
            </Text>

            <TouchableOpacity
              style={styles.scanActionBtn}
              onPress={activeTab === 'receipt' ? simulateReceiptScan : simulateBillScan}
              activeOpacity={0.85}
            >
              <Ionicons name="camera" size={18} color={COLORS.textInverse} />
              <Text style={styles.scanActionText}>
                {activeTab === 'receipt' ? 'Scan Receipt Sample' : 'Parse Bill Sample'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Parsed Breakdown Card */}
      {scanResult && (
        <View style={[styles.resultCard, SHADOWS.card]}>
          <View style={styles.resultHeader}>
            <View style={styles.verifiedTag}>
              <Ionicons name="checkmark-circle" size={14} color={COLORS.success} />
              <Text style={styles.verifiedText}>Gemini AI Verified</Text>
            </View>
            <Text style={styles.resultDate}>{scanResult.date}</Text>
          </View>

          <Text style={styles.merchantName}>{scanResult.merchant}</Text>
          {scanResult.consumerNo && (
            <Text style={styles.consumerNumber}>Consumer No: {scanResult.consumerNo}</Text>
          )}

          <View style={styles.itemsDivider} />

          <Text style={styles.itemsHeader}>ITEMIZED BREAKDOWN</Text>
          {scanResult.items.map((item, idx) => (
            <View key={idx} style={styles.itemRow}>
              <View style={styles.itemLeft}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemQty}>{item.qty}</Text>
              </View>
              <Text style={styles.itemPrice}>Rs. {item.price.toLocaleString()}</Text>
            </View>
          ))}

          <View style={styles.itemsDivider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Detected Amount</Text>
            <Text style={styles.totalAmount}>Rs. {scanResult.totalAmount.toLocaleString()}</Text>
          </View>

          <TouchableOpacity
            style={styles.saveExpenseBtn}
            onPress={handleSaveToTransactions}
            activeOpacity={0.8}
          >
            <Ionicons name="save-outline" size={18} color={COLORS.textInverse} />
            <Text style={styles.saveExpenseText}>Save to Kharchay History</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Voice alternative prompt */}
      <View style={styles.voiceAlternativeBox}>
        <Ionicons name="mic-outline" size={20} color={COLORS.brandPrimary} />
        <View style={styles.voiceAltTextCol}>
          <Text style={styles.voiceAltTitle}>No printed receipt available?</Text>
          <Text style={styles.voiceAltSub}>
            Speak in Urdu/Roman Urdu: "500 ka doodh liya" to record instantly.
          </Text>
        </View>
        <TouchableOpacity style={styles.voiceAltBtn} onPress={onOpenVoice} activeOpacity={0.7}>
          <Text style={styles.voiceAltBtnText}>Speak</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
    paddingHorizontal: SPACING.base,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    padding: 4,
    marginBottom: SPACING.md,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.surfaceCard,
    ...SHADOWS.subtle,
  },
  segmentText: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.brandPrimary,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  viewfinderBox: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: SPACING.lg,
    minHeight: 230,
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  cornerTL: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 20,
    height: 20,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderColor: COLORS.brandPrimary,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 20,
    height: 20,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderColor: COLORS.brandPrimary,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    width: 20,
    height: 20,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderColor: COLORS.brandPrimary,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 20,
    height: 20,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderColor: COLORS.brandPrimary,
    borderBottomRightRadius: 6,
  },
  viewfinderInner: {
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  scannerIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  viewfinderTitle: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  viewfinderSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: SPACING.md,
    maxWidth: 280,
  },
  scanActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.brandPrimary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    gap: SPACING.xs,
  },
  scanActionText: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  processingCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xl,
  },
  processingText: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.brandPrimary,
    marginTop: SPACING.md,
  },
  processingUrdu: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  resultCard: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    marginTop: SPACING.base,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  resultHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.successLight,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    gap: 4,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.success,
  },
  resultDate: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: COLORS.textTertiary,
  },
  merchantName: {
    fontSize: TYPOGRAPHY.fontSizes.title3,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  consumerNumber: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemsDivider: {
    height: 1,
    backgroundColor: COLORS.surfaceBorder,
    marginVertical: SPACING.sm,
  },
  itemsHeader: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textTertiary,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  itemLeft: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  itemName: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textPrimary,
  },
  itemQty: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  itemPrice: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: SPACING.xs,
  },
  totalLabel: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.textPrimary,
  },
  totalAmount: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.brandPrimary,
  },
  saveExpenseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.brandPrimary,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    marginTop: SPACING.md,
    gap: SPACING.xs,
  },
  saveExpenseText: {
    color: COLORS.textInverse,
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  voiceAlternativeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3FF',
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#E0E7FF',
    marginTop: SPACING.base,
  },
  voiceAltTextCol: {
    flex: 1,
    marginHorizontal: SPACING.sm,
  },
  voiceAltTitle: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#4338CA',
  },
  voiceAltSub: {
    fontSize: 11,
    color: '#6366F1',
    marginTop: 1,
  },
  voiceAltBtn: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
  },
  voiceAltBtnText: {
    color: COLORS.textInverse,
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
});
