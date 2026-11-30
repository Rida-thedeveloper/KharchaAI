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

export const ScanScreen: React.FC<ScanScreenProps> = ({ onConfirmReceipt, onOpenVoice }) => {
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
      <View style={styles.introCard}>
        <View style={styles.introIcon}><Ionicons name="receipt-outline" size={24} color={COLORS.royalBlue} /></View>
        <Text style={styles.title}>Scan a receipt</Text>
        <Text style={styles.subtitle}>Choose a clear JPEG, PNG, or WebP image. KharchaAI extracts the receipt, then asks you to review before saving.</Text>
        <Text style={styles.limitText}>Maximum image size: 10 MB</Text>
      </View>

      {!draft && (
        <View style={styles.choiceRow}>
          <TouchableOpacity style={styles.choiceButton} onPress={() => void captureWithCamera()} disabled={busy !== null} activeOpacity={0.8}>
            <Ionicons name="camera-outline" size={21} color={COLORS.deepNavy} />
            <Text style={styles.choiceText}>Use camera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.choiceButton} onPress={() => void pickFromGallery()} disabled={busy !== null} activeOpacity={0.8}>
            <Ionicons name="images-outline" size={21} color={COLORS.deepNavy} />
            <Text style={styles.choiceText}>Choose from gallery</Text>
          </TouchableOpacity>
        </View>
      )}

      {asset && (
        <View style={[styles.card, SHADOWS.card]}>
          <View style={styles.cardHeadingRow}>
            <Text style={styles.sectionTitle}>{draft ? 'Receipt preview' : 'Selected receipt'}</Text>
            {!busy && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancel selected receipt" onPress={clearSelection} style={styles.iconButton}>
              <Ionicons name="close-circle-outline" size={23} color={COLORS.charcoalMuted} />
            </TouchableOpacity>}
          </View>
          <Image source={{ uri: asset.uri }} style={styles.preview} resizeMode="contain" />
          {busy && (
            <View style={styles.processingRow}>
              <ActivityIndicator color={COLORS.royalBlue} />
              <Text style={styles.processingText}>{busy === 'upload' ? 'Uploading receipt securely…' : busy === 'extract' ? 'Reading receipt with the financial OCR service…' : busy === 'save' ? 'Saving your confirmed expense…' : 'Opening image source…'}</Text>
            </View>
          )}
          {extraction && <Text style={styles.metaText}>OCR confidence: {Math.round(extraction.extracted_data.overall_confidence * 100)}% · {extraction.model_used}</Text>}
          {!draft && retryButton}
        </View>
      )}

      {draft && extraction && (
        <View style={[styles.card, SHADOWS.card]}>
          <Text style={styles.sectionTitle}>Review extracted details</Text>
          {notice && <Text style={styles.notice}>{notice}</Text>}
          {(!extraction.financial_validation.is_valid || extraction.extracted_data.warnings.length > 0 || extraction.financial_validation.warnings.length > 0) && (
            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>Please check these OCR notes</Text>
              {[...extraction.extracted_data.warnings, ...extraction.financial_validation.warnings].map((warning, index) => <Text key={`${index}-${warning}`} style={styles.warningText}>• {warning}</Text>)}
            </View>
          )}
          <Field label="Merchant / store" value={draft.merchant} onChange={(value) => updateDraft('merchant', value)} placeholder="Enter the printed store name" />
          <Field label="Receipt date (YYYY-MM-DD)" value={draft.date} onChange={(value) => updateDraft('date', value)} placeholder="Optional" />
          <Field label="Currency (confirm PKR)" value={draft.currency} onChange={(value) => updateDraft('currency', value)} placeholder="PKR or Rs" />
          <Text style={styles.fieldLabel}>Category — choose one</Text>
          <View style={styles.chipWrap}>{CATEGORIES.map((value) => <ChoiceChip key={value} value={value} selected={category === value} onPress={() => setCategory(value)} />)}</View>
          <Text style={styles.fieldLabel}>Payment method — choose one</Text>
          <View style={styles.chipWrap}>{PAYMENT_METHODS.map((value) => <ChoiceChip key={value} value={value} selected={paymentMethod === value} onPress={() => setPaymentMethod(value)} />)}</View>

          <View style={styles.sectionDivider} />
          <View style={styles.cardHeadingRow}>
            <Text style={styles.sectionTitle}>Line items</Text>
            <TouchableOpacity onPress={() => setDraft((current) => current ? { ...current, items: [...current.items, { name: '', quantity: '1', unit: 'item', unitPrice: '', lineTotal: '' }] } : current)} style={styles.addItemButton}>
              <Ionicons name="add-circle-outline" size={18} color={COLORS.royalBlue} /><Text style={styles.addItemText}>Add item</Text>
            </TouchableOpacity>
          </View>
          {draft.items.map((item, index) => (
            <View key={`receipt-item-${index}`} style={styles.itemCard}>
              <View style={styles.cardHeadingRow}>
                <Text style={styles.itemHeading}>Item {index + 1}</Text>
                {draft.items.length > 1 && <TouchableOpacity accessibilityLabel={`Remove item ${index + 1}`} onPress={() => setDraft((current) => current ? { ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) } : current)}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>}
              </View>
              <Field label="Item name" value={item.name} onChange={(value) => updateItem(index, 'name', value)} placeholder="Enter item name" />
              <View style={styles.twoFields}>
                <Field label="Quantity" value={item.quantity} onChange={(value) => updateItem(index, 'quantity', value)} placeholder="e.g. 1" keyboardType="decimal-pad" />
                <Field label="Unit" value={item.unit} onChange={(value) => updateItem(index, 'unit', value)} placeholder="item" />
              </View>
              <View style={styles.twoFields}>
                <Field label="Unit price (Rs.)" value={item.unitPrice} onChange={(value) => updateItem(index, 'unitPrice', value)} placeholder="0.00" keyboardType="decimal-pad" />
                <Field label="Line total (Rs.)" value={item.lineTotal} onChange={(value) => updateItem(index, 'lineTotal', value)} placeholder="0.00" keyboardType="decimal-pad" />
              </View>
            </View>
          ))}

          <View style={styles.twoFields}>
            <Field label="Subtotal (Rs.)" value={draft.subtotal} onChange={(value) => updateDraft('subtotal', value)} placeholder="Calculated from items" keyboardType="decimal-pad" />
            <Field label="Tax (Rs.)" value={draft.tax} onChange={(value) => updateDraft('tax', value)} placeholder="0.00" keyboardType="decimal-pad" />
          </View>
          <View style={styles.twoFields}>
            <Field label="Discount (Rs.)" value={draft.discount} onChange={(value) => updateDraft('discount', value)} placeholder="0.00" keyboardType="decimal-pad" />
            <Field label="Receipt total (Rs.)" value={draft.total} onChange={(value) => updateDraft('total', value)} placeholder="0.00" keyboardType="decimal-pad" />
          </View>
          <Field label="Notes" value={draft.notes} onChange={(value) => updateDraft('notes', value)} placeholder="Optional" multiline />
          <Text style={styles.paisaNote}>Amounts are saved in PKR. Line items + tax − discount must match the total.</Text>
          <TouchableOpacity style={[styles.primaryButton, busy === 'save' && styles.disabledButton]} onPress={() => void confirmAndSave()} disabled={busy !== null} activeOpacity={0.85}>
            {busy === 'save' ? <ActivityIndicator color={COLORS.textInverse} /> : <Ionicons name="checkmark-circle-outline" size={19} color={COLORS.textInverse} />}
            <Text style={styles.primaryButtonText}>{busy === 'save' ? 'Saving confirmed expense…' : 'Confirm and save expense'}</Text>
          </TouchableOpacity>
        </View>
      )}

      {error && (
        <View accessibilityRole="alert" style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          {!!asset && !draft && !busy && <>
            {retryRemainingSeconds > 0 && <Text style={styles.retryWaitText}>Retry available in {retryRemainingSeconds} second{retryRemainingSeconds === 1 ? '' : 's'}.</Text>}
            <TouchableOpacity disabled={retryRemainingSeconds > 0} onPress={() => void uploadAndExtract()} style={[styles.retryButton, retryRemainingSeconds > 0 && styles.disabledButton]}><Text style={styles.retryText}>{retryRemainingSeconds > 0 ? 'Please wait' : uploadId ? 'Retry OCR' : 'Retry upload'}</Text></TouchableOpacity>
          </>}
        </View>
      )}

      <View style={styles.voiceAlternativeBox}>
        <Ionicons name="mic-outline" size={19} color={COLORS.deepNavy} />
        <View style={styles.voiceAltTextCol}>
          <Text style={styles.voiceAltTitle}>No printed receipt available?</Text>
          <Text style={styles.voiceAltSub}>Use the existing voice entry workflow instead.</Text>
        </View>
        <TouchableOpacity style={styles.voiceAltBtn} onPress={onOpenVoice} activeOpacity={0.7}><Text style={styles.voiceAltBtnText}>Speak</Text></TouchableOpacity>
      </View>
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
