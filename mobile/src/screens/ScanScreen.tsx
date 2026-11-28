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
        notes: `Parsed via Vertex AI OCR • ${scanResult.items.length} items verified`,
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
      {/* Top Segmented Selector */}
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
            color={activeTab === 'receipt' ? COLORS.deepNavy : COLORS.charcoalMuted}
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
            color={activeTab === 'bill' ? COLORS.deepNavy : COLORS.charcoalMuted}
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

      {/* Viewfinder Frame with Deep Navy accents */}
      <View style={[styles.viewfinderBox, SHADOWS.card]}>
        <View style={styles.cornerTL} />
        <View style={styles.cornerTR} />
        <View style={styles.cornerBL} />
        <View style={styles.cornerBR} />

        {isProcessing ? (
          <View style={styles.processingCenter}>
            <ActivityIndicator size="large" color={COLORS.royalBlue} />
            <Text style={styles.processingText}>Vertex AI Gemini 1.5 Flash Extracting...</Text>
            <Text style={styles.processingUrdu}>رسید کا ڈیٹا نکالا جا رہا ہے</Text>
          </View>
        ) : (
          <View style={styles.viewfinderInner}>
            <View style={styles.scannerIconCircle}>
              <Ionicons
                name={activeTab === 'receipt' ? 'document-text-outline' : 'flash'}
                size={30}
                color={COLORS.royalBlue}
              />
            </View>
            <Text style={styles.viewfinderTitle}>
              {activeTab === 'receipt'
                ? 'Align Grocery Receipt / Slip'
                : 'Upload or Snap K-Electric / Sui Gas Bill'}
            </Text>
            <Text style={styles.viewfinderSubtitle}>
              {activeTab === 'receipt'
                ? 'Extracts merchant, items, quantities, GST, and totals via Vertex AI OCR'
                : 'Extracts Consumer No, units billed, due date, and taxes'}
            </Text>

            <TouchableOpacity
              style={styles.scanActionBtn}
              onPress={activeTab === 'receipt' ? simulateReceiptScan : simulateBillScan}
              activeOpacity={0.85}
            >
              <Ionicons name="camera" size={17} color={COLORS.textInverse} />
              <Text style={styles.scanActionText}>
                {activeTab === 'receipt' ? 'Scan Sample Receipt' : 'Parse Sample Bill'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Parsed Result Invoice Card */}
      {scanResult && (
        <View style={[styles.resultCard, SHADOWS.card]}>
          <View style={styles.resultHeader}>
            <View style={styles.verifiedTag}>
              <Ionicons name="checkmark-circle" size={13} color={COLORS.royalBlue} />
              <Text style={styles.verifiedText}>Vertex AI Verified</Text>
            </View>
            <Text style={styles.resultDate}>{scanResult.date}</Text>
          </View>

          <Text style={styles.merchantName}>{scanResult.merchant}</Text>
          {scanResult.consumerNo && (
            <Text style={styles.consumerNumber}>Consumer No: {scanResult.consumerNo}</Text>
          )}

          <View style={styles.itemsDivider} />

          <Text style={styles.itemsHeader}>PARSED BREAKDOWN</Text>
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
            <Text style={styles.totalLabel}>Total Detected Debit</Text>
            <Text style={styles.totalAmount}>Rs. {scanResult.totalAmount.toLocaleString()}</Text>
          </View>

          <TouchableOpacity
            style={styles.saveExpenseBtn}
            onPress={handleSaveToTransactions}
            activeOpacity={0.8}
          >
            <Ionicons name="save-outline" size={17} color={COLORS.textInverse} />
            <Text style={styles.saveExpenseText}>Authorize & Add to Statement</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Voice alternative prompt */}
      <View style={styles.voiceAlternativeBox}>
        <Ionicons name="mic-outline" size={19} color={COLORS.deepNavy} />
        <View style={styles.voiceAltTextCol}>
          <Text style={styles.voiceAltTitle}>No printed receipt available?</Text>
          <Text style={styles.voiceAltSub}>
            Speak naturally: "500 ka doodh liya" to record in Urdu or Roman Urdu.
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
    paddingTop: SPACING.xs,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADIUS.md,
    padding: 3,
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
    color: COLORS.charcoalMuted,
  },
  segmentTextActive: {
    color: COLORS.deepNavy,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  viewfinderBox: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: SPACING.lg,
    minHeight: 220,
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
    borderColor: COLORS.deepNavy,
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
    borderColor: COLORS.deepNavy,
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
    borderColor: COLORS.deepNavy,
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
    borderColor: COLORS.deepNavy,
    borderBottomRightRadius: 6,
  },
  viewfinderInner: {
    alignItems: 'center',
    paddingVertical: SPACING.xs,
  },
  scannerIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.iceBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  viewfinderTitle: {
    fontSize: TYPOGRAPHY.fontSizes.headline,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
    textAlign: 'center',
  },
  viewfinderSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.charcoalMuted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: SPACING.md,
    maxWidth: 280,
  },
  scanActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.royalBlue,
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
    color: COLORS.deepNavy,
    marginTop: SPACING.md,
  },
  processingUrdu: {
    fontSize: 12,
    color: COLORS.charcoalMuted,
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
    backgroundColor: COLORS.iceBlue,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.xs,
    gap: 4,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.deepNavy,
  },
  resultDate: {
    fontSize: TYPOGRAPHY.fontSizes.micro,
    color: COLORS.charcoalLight,
  },
  merchantName: {
    fontSize: TYPOGRAPHY.fontSizes.title3,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
    marginTop: 4,
  },
  consumerNumber: {
    fontSize: TYPOGRAPHY.fontSizes.micro + 1,
    color: COLORS.charcoalMuted,
    marginTop: 2,
  },
  itemsDivider: {
    height: 1,
    backgroundColor: COLORS.surfaceBorder,
    marginVertical: SPACING.sm,
  },
  itemsHeader: {
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoalLight,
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
    color: COLORS.charcoal,
  },
  itemQty: {
    fontSize: 11,
    color: COLORS.charcoalMuted,
  },
  itemPrice: {
    fontSize: TYPOGRAPHY.fontSizes.body,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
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
    color: COLORS.charcoal,
  },
  totalAmount: {
    fontSize: TYPOGRAPHY.fontSizes.title2,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.deepNavy,
  },
  saveExpenseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.royalBlue,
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
    backgroundColor: COLORS.surfaceCard,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    marginTop: SPACING.base,
  },
  voiceAltTextCol: {
    flex: 1,
    marginHorizontal: SPACING.sm,
  },
  voiceAltTitle: {
    fontSize: TYPOGRAPHY.fontSizes.callout,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.deepNavy,
  },
  voiceAltSub: {
    fontSize: 11,
    color: COLORS.charcoalMuted,
    marginTop: 1,
  },
  voiceAltBtn: {
    backgroundColor: COLORS.deepNavy,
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
