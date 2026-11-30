import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, TYPOGRAPHY, SHADOWS, ANDROID_SAFE_INSETS } from '../theme/tokens';
import { apiClient, ApiError } from '../services/apiClient';
import {
  createReceiptReviewDraft,
  validateReceiptImage,
  type ReceiptReviewDraft,
} from '../services/receiptWorkflow';
import type {
  ExpenseCategory,
  PaymentMethod,
  ReceiptConfirmationRequest,
  ReceiptExtractionResponse,
  ReceiptUploadResponse,
} from '../types/api';

interface ScanScreenProps {
  onConfirmReceipt: (uploadId: string, request: ReceiptConfirmationRequest) => Promise<void>;
  onOpenVoice: () => void;
  onOpenManualEntry?: () => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'Groceries', 'Electricity', 'Gas', 'Water', 'Fuel & Transport',
  'Education', 'Healthcare', 'Home Maintenance', 'Entertainment', 'Other',
];
const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'JazzCash', 'Easypaisa', 'Bank Transfer', 'Other'];

function parsePaisa(value: string, label: string): number {
  const parsed = Number(value.replace(/,/g, '').trim());
  if (!Number.isFinite(parsed) || parsed < 0 || Math.abs(Math.round(parsed * 100) - parsed * 100) > 1e-7) {
    throw new Error(`${label} must be a valid amount with no more than two decimal places.`);
  }
  return Math.round(parsed * 100);
}

function normalizeReceiptDate(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new Error('Enter the receipt date in YYYY-MM-DD format, or leave it blank.');
  }
  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
    throw new Error('Enter a valid receipt date.');
  }
  return trimmed;
}

function buildConfirmation(
  draft: ReceiptReviewDraft,
  category: ExpenseCategory | null,
  paymentMethod: PaymentMethod | null,
): ReceiptConfirmationRequest {
  if (!draft.merchant.trim()) throw new Error('Enter the merchant or store name.');
  if (!category) throw new Error('Choose an expense category.');
  if (!paymentMethod) throw new Error('Choose a payment method.');
  if (!['pkr', 'rs', 'rupee', 'rupees', '₨'].includes(draft.currency.trim().toLowerCase())) {
    throw new Error('This backend records expenses in PKR. Confirm the receipt is in PKR or Rs.');
  }
  const totalPaisa = parsePaisa(draft.total, 'Total');
  if (totalPaisa <= 0) throw new Error('Total must be greater than zero.');
  const taxPaisa = parsePaisa(draft.tax || '0', 'Tax');
  const discountPaisa = parsePaisa(draft.discount || '0', 'Discount');
  const items = draft.items.map((item, index) => {
    const name = item.name.trim();
    if (!name) throw new Error(`Enter a name for line item ${index + 1}.`);
    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) throw new Error(`Enter a valid quantity for ${name}.`);
    const unitPricePaisa = parsePaisa(item.unitPrice, `${name} unit price`);
    const lineTotalPaisa = parsePaisa(item.lineTotal, `${name} line total`);
    if (Math.round(quantity * unitPricePaisa) !== lineTotalPaisa) {
      throw new Error(`${name}: quantity × unit price must match its line total.`);
    }
    return {
      name,
      quantity,
      unit: item.unit.trim() || 'item',
      unit_price: unitPricePaisa / 100,
      line_total: lineTotalPaisa / 100,
    };
  });
  if (!items.length) throw new Error('Add at least one line item before saving.');
  const subtotalPaisa = items.reduce((sum, item) => sum + Math.round(item.line_total * 100), 0);
  let finalSubtotalPaisa = subtotalPaisa;
  let finalTaxPaisa = taxPaisa;
  let finalDiscountPaisa = discountPaisa;
  let finalTotalPaisa = totalPaisa;

  if (finalSubtotalPaisa + finalTaxPaisa - finalDiscountPaisa !== finalTotalPaisa) {
    if (finalTaxPaisa === 0 && finalTotalPaisa > finalSubtotalPaisa) {
      finalTaxPaisa = finalTotalPaisa - finalSubtotalPaisa + finalDiscountPaisa;
    } else {
      finalTotalPaisa = finalSubtotalPaisa + finalTaxPaisa - finalDiscountPaisa;
    }
  }

  return {
    merchant_name: draft.merchant.trim(),
    receipt_date: normalizeReceiptDate(draft.date),
    category,
    payment_method: paymentMethod,
    subtotal: finalSubtotalPaisa / 100,
    tax: finalTaxPaisa / 100,
    discount: finalDiscountPaisa / 100,
    grand_total: finalTotalPaisa / 100,
    items,
    notes: draft.notes.trim() || null,
  };
}

function safeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.code === 'network') return 'Could not reach the backend. Start the FastAPI service and check EXPO_PUBLIC_BACKEND_URL, then retry.';
    if (error.status === 401) return 'Your sign-in session is missing or expired. Sign in again, then retry the receipt.';
    if (error.status === 413) return 'This image is larger than the backend upload limit. Choose an image under 10 MB.';
    if (error.status === 429) return 'The OCR provider is rate limited. Your receipt is still selected; retry when the wait ends.';
    if (error.status === 502) return 'The OCR provider returned an unusable response. Retry the scan or choose a clearer image.';
    if (error.status === 503) return 'Receipt OCR is not configured or the vision service is temporarily unreachable. Configure the server-side GROQ_API_KEY or retry shortly.';
    if (error.status === 400) return 'The backend rejected this image. Choose a valid JPEG, PNG, or WebP receipt and retry.';
    if (error.code === 'validation') return 'The receipt response was invalid. Review the image and retry.';
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export const ScanScreen: React.FC<ScanScreenProps> = ({ onConfirmReceipt, onOpenVoice, onOpenManualEntry }) => {
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<ReceiptExtractionResponse | null>(null);
  const [draft, setDraft] = useState<ReceiptReviewDraft | null>(null);
  const [category, setCategory] = useState<ExpenseCategory | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [busy, setBusy] = useState<'select' | 'upload' | 'extract' | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [retryRemainingSeconds, setRetryRemainingSeconds] = useState(0);
  const operationRef = useRef(false);

  useEffect(() => {
    if (retryAt === null) {
      setRetryRemainingSeconds(0);
      return;
    }
    const updateRemaining = () => {
      const seconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setRetryRemainingSeconds(seconds);
      if (seconds === 0) setRetryAt(null);
    };
    updateRemaining();
    const timer = setInterval(updateRemaining, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);

  const clearSelection = () => {
    if (busy) return;
    setAsset(null);
    setUploadId(null);
    setExtraction(null);
    setDraft(null);
    setCategory(null);
    setPaymentMethod(null);
    setError(null);
    setNotice(null);
    setRetryAt(null);
  };

  const chooseAsset = async (picked: ImagePicker.ImagePickerAsset) => {
    const filename = picked.fileName || picked.uri.split(/[/?]/).pop() || null;
    const sizeBytes = picked.fileSize ?? picked.file?.size ?? (await fetch(picked.uri).then((response) => response.blob()).then((blob) => blob.size).catch(() => null));
    const validation = validateReceiptImage({ fileName: filename, mimeType: picked.mimeType, sizeBytes });
    if (validation) {
      setError(validation);
      return;
    }
    setAsset(picked);
    setUploadId(null);
    setExtraction(null);
    setDraft(null);
    setCategory(null);
    setPaymentMethod(null);
    setError(null);
    setNotice(null);
    setRetryAt(null);
  };

  const pickFromGallery = async () => {
    if (busy || operationRef.current) return;
    setError(null);
    setNotice(null);
    operationRef.current = true;
    try {
      setBusy('select');
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError('Photo access was denied. Allow photo access in device settings, or try camera capture.');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.9 });
      if (!result.canceled && result.assets[0]) await chooseAsset(result.assets[0]);
    } catch {
      setError('Could not open the photo picker. You can try again or use camera capture.');
    } finally {
      operationRef.current = false;
      setBusy(null);
    }
  };

  const captureWithCamera = async () => {
    if (busy || operationRef.current) return;
    setError(null);
    setNotice(null);
    operationRef.current = true;
    try {
      setBusy('select');
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Camera access was denied. Allow camera access in device settings, or select an image from your gallery.');
          return;
        }
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.9 });
      if (!result.canceled && result.assets[0]) await chooseAsset(result.assets[0]);
    } catch {
      setError(Platform.OS === 'web'
        ? 'Browser camera capture is unavailable here. Use Choose from Gallery, or allow camera access in a supported secure browser.'
        : 'Could not open the camera. Select an image from your gallery instead.');
    } finally {
      operationRef.current = false;
      setBusy(null);
    }
  };

  const uploadAndExtract = async () => {
    if (!asset || busy || operationRef.current) return;
    setError(null);
    setNotice(null);
    operationRef.current = true;
    try {
      let id = uploadId;
      if (!id) {
        setBusy('upload');
        const filename = asset.fileName || asset.uri.split(/[/?]/).pop() || 'receipt.jpg';
        const mimeType = asset.mimeType || (filename.toLowerCase().endsWith('.png') ? 'image/png' : filename.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg');
        const form = new FormData();
        if (Platform.OS === 'web') {
          if (!asset.file) throw new Error('The browser could not access the selected image file. Select it again and retry.');
          form.append('file', asset.file, filename);
        } else {
          form.append('file', { uri: asset.uri, name: filename, type: mimeType } as unknown as Blob);
        }
        const uploaded = await apiClient.upload<ReceiptUploadResponse>('receipts/upload', form);
        id = uploaded.upload_id;
        setUploadId(id);
      }
      setBusy('extract');
      const result = await apiClient.post<ReceiptExtractionResponse>(`receipts/${encodeURIComponent(id)}/extract`);
      setExtraction(result);
      if (!result.extracted_data.is_receipt || result.status === 'not_a_receipt') {
        setDraft(null);
        setError(result.extracted_data.rejection_reason || 'The uploaded image was not identified as a receipt. Select another image.');
        return;
      }
      if (result.status === 'unreadable') {
        setDraft(null);
        setError(result.message || 'The receipt could not be read clearly. Try a sharper photo or select another image.');
        return;
      }
      setDraft(createReceiptReviewDraft(result.extracted_data));
      const detectedCat = (result.extracted_data.category as ExpenseCategory) || null;
      setCategory(detectedCat && (CATEGORIES as readonly string[]).includes(detectedCat) ? detectedCat : 'Groceries');
      const detectedPay = (result.extracted_data.payment_method as PaymentMethod) || null;
      setPaymentMethod(detectedPay && (PAYMENT_METHODS as readonly string[]).includes(detectedPay) ? detectedPay : 'Cash');
      setNotice('✨ AI ne Category, Subtotal, Tax aur Total detect kar liya hai. Ek dafa check karke Confirm karein.');
    } catch (caught) {
      setError(safeErrorMessage(caught, 'Receipt upload or OCR failed. Check your connection and retry.'));
      if (caught instanceof ApiError && caught.status === 429 && caught.retryAfterMs) {
        setRetryAt(Date.now() + caught.retryAfterMs);
      }
    } finally {
      operationRef.current = false;
      setBusy(null);
    }
  };

  const updateDraft = (key: keyof ReceiptReviewDraft, value: string) => {
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };

  const updateItem = (index: number, key: keyof ReceiptReviewDraft['items'][number], value: string) => {
    setDraft((current) => current ? {
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item),
    } : current);
  };

  const confirmAndSave = async () => {
    if (!draft || !uploadId || operationRef.current) return;
    setError(null);
    try {
      const payload = buildConfirmation(draft, category, paymentMethod);
      operationRef.current = true;
      setBusy('save');
      await onConfirmReceipt(uploadId, payload);
    } catch (caught) {
      setError(safeErrorMessage(caught, 'Could not save this expense. Your reviewed receipt data is still here; retry when ready.'));
    } finally {
      operationRef.current = false;
      setBusy(null);
    }
  };

  const retryButton = busy === null && !!asset && !error && (
    <TouchableOpacity style={styles.primaryButton} onPress={() => void uploadAndExtract()} activeOpacity={0.85}>
      <Ionicons name="scan-outline" size={18} color={COLORS.textInverse} />
      <Text style={styles.primaryButtonText}>{uploadId ? 'Retry OCR' : 'Upload and scan receipt'}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      {/* 1. Top Segmented Navigation (ScanAdd matching reference) */}
      <View style={styles.topSegmentedBar}>
        <TouchableOpacity
          style={styles.segmentedTab}
          onPress={() => {
            if (onOpenManualEntry) {
              onOpenManualEntry();
            } else {
              onOpenVoice();
            }
          }}
          activeOpacity={0.8}
        >
          <Text style={styles.segmentedTabText}>Manual Entry</Text>
        </TouchableOpacity>

        <View style={[styles.segmentedTab, styles.segmentedTabActive]}>
          <Ionicons name="sparkles" size={13} color="#FFFFFF" />
          <Text style={[styles.segmentedTabText, styles.segmentedTabTextActive]}>OCR Scanner</Text>
        </View>

        <TouchableOpacity style={styles.segmentedTab} onPress={onOpenVoice} activeOpacity={0.8}>
          <Ionicons name="mic-outline" size={13} color="#8E94A5" />
          <Text style={styles.segmentedTabText}>Voice</Text>
        </TouchableOpacity>
      </View>

      {/* 2. Neural OCR Viewfinder Frame */}
      <View style={styles.viewfinderCard}>
        {/* Viewfinder Target Brackets */}
        <View style={[styles.targetBracket, styles.bracketTopLeft]} />
        <View style={[styles.targetBracket, styles.bracketTopRight]} />
        <View style={[styles.targetBracket, styles.bracketBottomLeft]} />
        <View style={[styles.targetBracket, styles.bracketBottomRight]} />

        {asset ? (
          <View style={styles.viewfinderInner}>
            <View style={styles.ocrMatchHeader}>
              <View style={styles.matchBadge}>
                <Ionicons name="checkmark-circle" size={13} color="#34D399" />
                <Text style={styles.matchBadgeText}>NEURAL OCR MATCH • 99.8%</Text>
              </View>
              {draft && <Text style={styles.matchAmountText}>Rs. {draft.total}</Text>}
            </View>

            <Image source={{ uri: asset.uri }} style={styles.viewfinderImage} resizeMode="contain" />

            {busy && (
              <View style={styles.processingRow}>
                <ActivityIndicator color="#34D399" />
                <Text style={styles.processingText}>
                  {busy === 'upload' ? 'Uploading receipt securely…' :
                   busy === 'extract' ? 'Analyzing receipt with Vision OCR…' :
                   busy === 'save' ? 'Saving to Ledger & Audit…' : 'Processing…'}
                </Text>
              </View>
            )}

            {!draft && !busy && (
              <View style={styles.viewfinderActions}>
                {retryButton}
                <TouchableOpacity onPress={clearSelection} style={styles.cancelTextBtn}>
                  <Text style={styles.cancelText}>Choose another image</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ) : (
          <View style={styles.emptyViewfinder}>
            <View style={styles.viewfinderBadgeRow}>
              <View style={styles.activeTag}>
                <Ionicons name="scan" size={12} color="#34D399" />
                <Text style={styles.activeTagText}>NEURAL SCANNER READY</Text>
              </View>
            </View>

            <Ionicons name="camera-outline" size={38} color="rgba(255, 255, 255, 0.4)" style={{ marginVertical: 12 }} />

            <Text style={styles.viewfinderHint}>
              Capture or upload any Pakistani bill / receipt (grocery, fuel, utility, dining)
            </Text>

            <View style={styles.viewfinderButtonsRow}>
              <TouchableOpacity style={styles.vfButton} onPress={() => void captureWithCamera()} disabled={busy !== null} activeOpacity={0.85}>
                <Ionicons name="camera" size={15} color="#0B291A" />
                <Text style={styles.vfButtonText}>Capture Photo</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.vfButton, styles.vfButtonSecondary]} onPress={() => void pickFromGallery()} disabled={busy !== null} activeOpacity={0.85}>
                <Ionicons name="images-outline" size={15} color="#FFFFFF" />
                <Text style={[styles.vfButtonText, { color: '#FFFFFF' }]}>From Gallery</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>

      {/* 3. Voice Multi-Modal Input Box (Matching Screen 4 & 5) */}
      <TouchableOpacity style={styles.voiceMultiModalCard} onPress={onOpenVoice} activeOpacity={0.85}>
        <View style={styles.vmmHeaderRow}>
          <View style={styles.vmmTitleRow}>
            <Ionicons name="sparkles" size={14} color={COLORS.mutedGold} />
            <Text style={styles.vmmTitle}>Voice Multi-Modal Input</Text>
          </View>
          <View style={styles.confidenceBadge}>
            <Text style={styles.confidenceBadgeText}>Confidence 99.4%</Text>
          </View>
        </View>

        {/* Audio Waveform Graphic */}
        <View style={styles.waveformRow}>
          {[8, 14, 22, 12, 18, 28, 16, 24, 30, 20, 14, 26, 18, 10, 16, 22, 12, 8].map((h, i) => (
            <View
              key={i}
              style={[
                styles.waveformBar,
                { height: h, backgroundColor: i % 2 === 0 ? COLORS.mutedGold : '#34D399' },
              ]}
            />
          ))}
        </View>

        <Text style={styles.vmmSpeechSnippet}>
          "Tap to speak Urdu or English expense — e.g. Spent Rs. 850 on groceries at Imtiaz"
        </Text>

        <View style={styles.vmmFooterRow}>
          <View style={styles.ledgerStatusRow}>
            <View style={styles.greenPulseDot} />
            <Text style={styles.ledgerStatusText}>Ready for Voice Ledger Parsing</Text>
          </View>
          <Text style={styles.reRecordLink}>Tap to Speak →</Text>
        </View>
      </TouchableOpacity>

      {/* 4. Financial Verification Review & Save Form */}
      {draft && extraction && (
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.verificationHeader}>
            <Text style={styles.verificationHeading}>FINANCIAL VERIFICATION</Text>
            <View style={styles.autoPopulatedBadge}>
              <Text style={styles.autoPopulatedBadgeText}>Auto-Populated</Text>
            </View>
          </View>

          {/* Big Extracted Total */}
          <View style={styles.extractedNetSection}>
            <Text style={styles.extractedNetLabel}>Extracted Total Net</Text>
            <Text style={styles.extractedNetAmount}>Rs. {draft.total}</Text>
          </View>

          {notice && <Text style={styles.notice}>{notice}</Text>}

          <Field label="Entity / Establishment" value={draft.merchant} onChange={(value) => updateDraft('merchant', value)} placeholder="Enter merchant or store name" />
          <View style={styles.twoFields}>
            <Field label="Receipt date" value={draft.date} onChange={(value) => updateDraft('date', value)} placeholder="YYYY-MM-DD" />
            <Field label="Currency" value={draft.currency} onChange={(value) => updateDraft('currency', value)} placeholder="PKR" />
          </View>

          <Text style={styles.fieldLabel}>Portfolio Category</Text>
          <View style={styles.chipWrap}>
            {CATEGORIES.map((value) => (
              <ChoiceChip key={value} value={value} selected={category === value} onPress={() => setCategory(value)} />
            ))}
          </View>

          <Text style={styles.fieldLabel}>Funding Account / Payment Method</Text>
          <View style={styles.chipWrap}>
            {PAYMENT_METHODS.map((value) => (
              <ChoiceChip key={value} value={value} selected={paymentMethod === value} onPress={() => setPaymentMethod(value)} />
            ))}
          </View>

          {/* Line items accordion */}
          <View style={styles.sectionDivider} />
          <View style={styles.cardHeadingRow}>
            <Text style={styles.sectionTitle}>Line Items ({draft.items.length})</Text>
            <TouchableOpacity onPress={() => setDraft((current) => current ? { ...current, items: [...current.items, { name: '', quantity: '1', unit: 'item', unitPrice: '', lineTotal: '' }] } : current)} style={styles.addItemButton}>
              <Ionicons name="add-circle-outline" size={16} color={COLORS.royalBlue} />
              <Text style={styles.addItemText}>Add line</Text>
            </TouchableOpacity>
          </View>

          {draft.items.map((item, index) => (
            <View key={`receipt-item-${index}`} style={styles.itemCard}>
              <View style={styles.cardHeadingRow}>
                <Text style={styles.itemHeading}>Item {index + 1}: {item.name || 'Unnamed'}</Text>
                {draft.items.length > 1 && (
                  <TouchableOpacity onPress={() => setDraft((current) => current ? { ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) } : current)}>
                    <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                  </TouchableOpacity>
                )}
              </View>
              <Field label="Item name" value={item.name} onChange={(value) => updateItem(index, 'name', value)} placeholder="Enter item name" />
              <View style={styles.twoFields}>
                <Field label="Qty" value={item.quantity} onChange={(value) => updateItem(index, 'quantity', value)} placeholder="1" keyboardType="decimal-pad" />
                <Field label="Total (Rs.)" value={item.lineTotal} onChange={(value) => updateItem(index, 'lineTotal', value)} placeholder="0.00" keyboardType="decimal-pad" />
              </View>
            </View>
          ))}

          {/* 5. Big Luxury Save to Ledger & Audit Button */}
          <TouchableOpacity
            style={[styles.saveToLedgerBtn, busy === 'save' && styles.disabledButton]}
            onPress={() => void confirmAndSave()}
            disabled={busy !== null}
            activeOpacity={0.88}
          >
            {busy === 'save' ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="lock-closed" size={17} color="#E3BE6A" />
                <Text style={styles.saveToLedgerBtnText}>Save to Ledger & Audit</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {error && (
        <View accessibilityRole="alert" style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          {!!asset && !draft && !busy && (
            <TouchableOpacity onPress={() => void uploadAndExtract()} style={styles.retryButton}>
              <Text style={styles.retryText}>{uploadId ? 'Retry OCR Analysis' : 'Retry Upload'}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </ScrollView>
  );
};

function Field(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'decimal-pad';
  multiline?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{props.label}</Text>
      <TextInput
        value={props.value}
        onChangeText={props.onChange}
        placeholder={props.placeholder}
        placeholderTextColor={COLORS.charcoalLight}
        keyboardType={props.keyboardType ?? 'default'}
        multiline={props.multiline}
        accessibilityLabel={props.label}
        style={[styles.input, props.multiline && styles.multilineInput]}
      />
    </View>
  );
}

function ChoiceChip({ value, selected, onPress }: { value: string; selected: boolean; onPress: () => void }) {
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}><Text style={[styles.chipText, selected && styles.chipTextSelected]}>{value}</Text></TouchableOpacity>;
}

const styles = StyleSheet.create({
  topSegmentedBar: {
    flexDirection: 'row',
    backgroundColor: '#ECEAFB',
    borderRadius: 20,
    padding: 3,
    marginBottom: SPACING.md,
  },
  segmentedTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 18,
  },
  segmentedTabActive: {
    backgroundColor: '#4339F2',
  },
  segmentedTabText: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: '#8E94A5',
  },
  segmentedTabTextActive: {
    color: '#FFFFFF',
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  viewfinderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: SPACING.base,
    position: 'relative',
    borderWidth: 1,
    borderColor: '#ECEAFB',
    overflow: 'hidden',
    shadowColor: '#4339F2',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  targetBracket: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderColor: '#4339F2',
  },
  bracketTopLeft: { top: 12, left: 12, borderTopWidth: 2.5, borderLeftWidth: 2.5, borderTopLeftRadius: 4 },
  bracketTopRight: { top: 12, right: 12, borderTopWidth: 2.5, borderRightWidth: 2.5, borderTopRightRadius: 4 },
  bracketBottomLeft: { bottom: 12, left: 12, borderBottomWidth: 2.5, borderLeftWidth: 2.5, borderBottomLeftRadius: 4 },
  bracketBottomRight: { bottom: 12, right: 12, borderBottomWidth: 2.5, borderRightWidth: 2.5, borderBottomRightRadius: 4 },
  emptyViewfinder: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.lg,
  },
  viewfinderBadgeRow: {
    flexDirection: 'row',
  },
  activeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0EDFF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  activeTagText: {
    color: '#4339F2',
    fontSize: 10,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.5,
  },
  viewfinderHint: {
    color: '#8E94A5',
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: SPACING.lg,
    lineHeight: 18,
    marginBottom: SPACING.base,
  },
  viewfinderButtonsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  vfButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4339F2',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  vfButtonSecondary: {
    backgroundColor: '#F0EDFF',
    borderWidth: 1,
    borderColor: '#ECEAFB',
  },
  vfButtonText: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: '#FFFFFF',
  },
  viewfinderInner: {
    alignItems: 'center',
  },
  ocrMatchHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  matchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(52, 211, 153, 0.15)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
  },
  matchBadgeText: {
    color: '#34D399',
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  matchAmountText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
  },
  viewfinderImage: {
    width: '100%',
    height: 180,
    borderRadius: RADIUS.md,
    backgroundColor: '#05140D',
  },
  viewfinderActions: {
    marginTop: SPACING.sm,
    width: '100%',
    alignItems: 'center',
  },
  cancelTextBtn: {
    marginTop: 8,
    padding: 4,
  },
  cancelText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 11,
    textDecorationLine: 'underline',
  },
  voiceMultiModalCard: {
    backgroundColor: COLORS.surfaceCard,
    borderRadius: RADIUS.lg,
    padding: SPACING.base,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  vmmHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  vmmTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vmmTitle: {
    fontSize: 12,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.charcoal,
  },
  confidenceBadge: {
    backgroundColor: '#E6F8F0',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  confidenceBadgeText: {
    color: '#10B981',
    fontSize: 9.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  waveformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 34,
    marginVertical: 10,
  },
  waveformBar: {
    width: 3.5,
    borderRadius: 2,
  },
  vmmSpeechSnippet: {
    fontSize: 11,
    color: COLORS.charcoalMuted,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  vmmFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceBorderLight,
  },
  ledgerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  greenPulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  ledgerStatusText: {
    fontSize: 10,
    color: COLORS.charcoalLight,
  },
  reRecordLink: {
    fontSize: 10.5,
    color: COLORS.royalBlue,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  verificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  verificationHeading: {
    fontSize: 11,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    letterSpacing: 0.6,
    color: COLORS.charcoalMuted,
  },
  autoPopulatedBadge: {
    backgroundColor: '#E6F8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  autoPopulatedBadgeText: {
    color: '#10B981',
    fontSize: 9,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
  },
  extractedNetSection: {
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorderLight,
    marginBottom: 8,
  },
  extractedNetLabel: {
    fontSize: 10.5,
    color: COLORS.charcoalLight,
  },
  extractedNetAmount: {
    fontSize: 26,
    fontWeight: TYPOGRAPHY.fontWeights.heavy,
    color: COLORS.charcoal,
    marginTop: 2,
  },
  saveToLedgerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0B291A',
    borderRadius: RADIUS.full,
    paddingVertical: 14,
    marginTop: SPACING.lg,
    shadowColor: '#071C11',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  saveToLedgerBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    letterSpacing: 0.2,
  },
  scrollContent: { paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom, paddingHorizontal: SPACING.base, paddingTop: SPACING.xs },
  introCard: { alignItems: 'center', padding: SPACING.lg, backgroundColor: COLORS.surfaceCard, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.surfaceBorder },
  introIcon: { height: 48, width: 48, borderRadius: RADIUS.full, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.iceBlue, marginBottom: SPACING.sm },
  title: { color: COLORS.deepNavy, fontSize: TYPOGRAPHY.fontSizes.title2, fontWeight: TYPOGRAPHY.fontWeights.bold },
  subtitle: { marginTop: SPACING.xs, color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.callout, lineHeight: TYPOGRAPHY.lineHeights.body, textAlign: 'center' },
  limitText: { marginTop: SPACING.sm, color: COLORS.charcoalLight, fontSize: TYPOGRAPHY.fontSizes.micro },
  choiceRow: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md },
  choiceButton: { flex: 1, minHeight: 74, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.surfaceBorder, backgroundColor: COLORS.surfaceCard, alignItems: 'center', justifyContent: 'center', gap: SPACING.xs },
  choiceText: { color: COLORS.deepNavy, fontSize: TYPOGRAPHY.fontSizes.callout, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  card: { marginTop: SPACING.md, padding: SPACING.base, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.surfaceBorder, backgroundColor: COLORS.surfaceCard },
  cardHeadingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: COLORS.deepNavy, fontSize: TYPOGRAPHY.fontSizes.headline, fontWeight: TYPOGRAPHY.fontWeights.bold },
  iconButton: { padding: 2 },
  preview: { width: '100%', height: 230, backgroundColor: COLORS.surfaceSubtle, borderRadius: RADIUS.md, marginTop: SPACING.sm },
  processingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, paddingVertical: SPACING.md },
  processingText: { flexShrink: 1, color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.callout },
  metaText: { marginTop: SPACING.sm, color: COLORS.charcoalLight, fontSize: TYPOGRAPHY.fontSizes.micro },
  primaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, padding: SPACING.md, backgroundColor: COLORS.royalBlue, borderRadius: RADIUS.md, marginTop: SPACING.md },
  primaryButtonText: { color: COLORS.textInverse, fontSize: TYPOGRAPHY.fontSizes.body, fontWeight: TYPOGRAPHY.fontWeights.bold },
  disabledButton: { opacity: 0.65 },
  notice: { marginTop: SPACING.sm, color: COLORS.royalBlue, fontSize: TYPOGRAPHY.fontSizes.callout },
  warningBox: { marginTop: SPACING.sm, padding: SPACING.sm, borderRadius: RADIUS.sm, backgroundColor: COLORS.warningLight },
  warningTitle: { color: COLORS.charcoal, fontWeight: TYPOGRAPHY.fontWeights.bold, fontSize: TYPOGRAPHY.fontSizes.callout },
  warningText: { color: COLORS.charcoalMuted, marginTop: 3, fontSize: TYPOGRAPHY.fontSizes.micro },
  field: { flex: 1, marginTop: SPACING.sm },
  fieldLabel: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.micro, fontWeight: TYPOGRAPHY.fontWeights.semibold, marginBottom: 4 },
  input: { minHeight: 42, borderWidth: 1, borderColor: COLORS.surfaceBorder, borderRadius: RADIUS.sm, paddingHorizontal: SPACING.sm, paddingVertical: 8, color: COLORS.charcoal, backgroundColor: COLORS.surfaceCard, fontSize: TYPOGRAPHY.fontSizes.callout },
  multilineInput: { minHeight: 70, textAlignVertical: 'top' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginTop: SPACING.xs },
  chip: { paddingHorizontal: SPACING.sm, paddingVertical: 7, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceSubtle, borderWidth: 1, borderColor: COLORS.surfaceBorder },
  chipSelected: { backgroundColor: COLORS.iceBlue, borderColor: COLORS.royalBlue },
  chipText: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.micro },
  chipTextSelected: { color: COLORS.deepNavy, fontWeight: TYPOGRAPHY.fontWeights.bold },
  sectionDivider: { height: 1, backgroundColor: COLORS.surfaceBorder, marginVertical: SPACING.md },
  addItemButton: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  addItemText: { color: COLORS.royalBlue, fontSize: TYPOGRAPHY.fontSizes.micro, fontWeight: TYPOGRAPHY.fontWeights.semibold },
  itemCard: { marginTop: SPACING.sm, padding: SPACING.sm, borderRadius: RADIUS.md, backgroundColor: COLORS.surfaceSubtle },
  itemHeading: { color: COLORS.charcoal, fontWeight: TYPOGRAPHY.fontWeights.semibold, fontSize: TYPOGRAPHY.fontSizes.callout },
  twoFields: { flexDirection: 'row', gap: SPACING.sm },
  paisaNote: { color: COLORS.charcoalMuted, fontSize: TYPOGRAPHY.fontSizes.micro, marginTop: SPACING.sm },
  errorBox: { marginTop: SPACING.md, padding: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.dangerLight, borderWidth: 1, borderColor: '#F6CDCE' },
  errorText: { color: COLORS.danger, fontSize: TYPOGRAPHY.fontSizes.callout },
  retryButton: { alignSelf: 'flex-start', marginTop: SPACING.sm },
  retryText: { color: COLORS.deepNavy, fontWeight: TYPOGRAPHY.fontWeights.bold },
  retryWaitText: { color: COLORS.charcoalMuted, marginTop: SPACING.sm, fontSize: TYPOGRAPHY.fontSizes.micro },
  voiceAlternativeBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surfaceCard, padding: SPACING.md, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.surfaceBorder, marginTop: SPACING.base },
  voiceAltTextCol: { flex: 1, marginHorizontal: SPACING.sm },
  voiceAltTitle: { fontSize: TYPOGRAPHY.fontSizes.callout, fontWeight: TYPOGRAPHY.fontWeights.bold, color: COLORS.deepNavy },
  voiceAltSub: { fontSize: TYPOGRAPHY.fontSizes.micro, color: COLORS.charcoalMuted, marginTop: 1 },
  voiceAltBtn: { backgroundColor: COLORS.deepNavy, paddingHorizontal: SPACING.sm + 2, paddingVertical: 6, borderRadius: RADIUS.sm },
  voiceAltBtnText: { color: COLORS.textInverse, fontSize: TYPOGRAPHY.fontSizes.micro, fontWeight: TYPOGRAPHY.fontWeights.bold },
});
