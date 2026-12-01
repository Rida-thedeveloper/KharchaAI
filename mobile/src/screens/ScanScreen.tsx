import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { getCategoryMeta } from '../theme/categories';
import { ANDROID_SAFE_INSETS, NUMERIC, RADIUS, SPACING, TYPOGRAPHY, shadow } from '../theme/tokens';
import { Breathe, FadeIn, Float, PressableScale, ScanLine, TypingDots, Waveform } from '../motion';
import { Card, Chip, ErrorBanner, GradientButton, IconBadge, Tag, TextField } from '../ui';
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
import { FONT } from '../theme/fonts';
import { pick, type AppLanguage } from '../utils/format';

interface ScanScreenProps {
  onConfirmReceipt: (uploadId: string, request: ReceiptConfirmationRequest) => Promise<void>;
  onOpenVoice: () => void;
  onOpenManualEntry?: () => void;
  language?: AppLanguage;
}

const CATEGORIES: ExpenseCategory[] = [
  'Groceries', 'Electricity', 'Gas', 'Water', 'Fuel & Transport',
  'Education', 'Healthcare', 'Home Maintenance', 'Entertainment', 'Other',
];
const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'JazzCash', 'Easypaisa', 'Bank Transfer', 'Other'];
const PAYMENT_ICONS: Record<PaymentMethod, keyof typeof Ionicons.glyphMap> = {
  Cash: 'cash',
  Card: 'card',
  JazzCash: 'phone-portrait',
  Easypaisa: 'phone-portrait',
  'Bank Transfer': 'business',
  Other: 'ellipsis-horizontal',
};

function parsePaisa(value: string, label: string, allowNegative = false): number {
  const parsed = Number(value.replace(/,/g, '').trim());
  if (!Number.isFinite(parsed) || (!allowNegative && parsed < 0) || Math.abs(Math.round(parsed * 100) - parsed * 100) > 1e-7) {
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
  let creditPaisa = 0;
  const creditNotes: string[] = [];
  const positiveItems: ReceiptConfirmationRequest['items'] = [];

  draft.items.forEach((item, index) => {
    const name = item.name.trim();
    if (!name) throw new Error(`Enter a name for line item ${index + 1}.`);
    const quantity = Number(item.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) throw new Error(`Enter a valid quantity for ${name}.`);
    const unitPricePaisa = parsePaisa(item.unitPrice, `${name} unit price`, true);
    const lineTotalPaisa = parsePaisa(item.lineTotal, `${name} line total`, true);

    if (lineTotalPaisa < 0 || unitPricePaisa < 0) {
      const absCredit = Math.abs(lineTotalPaisa < 0 ? lineTotalPaisa : Math.round(quantity * unitPricePaisa));
      creditPaisa += absCredit;
      creditNotes.push(`${name}: -Rs ${(absCredit / 100).toFixed(2)}`);
      return;
    }

    // Reconcile slight rounding differences on utility bills automatically
    const expectedLinePaisa = Math.round(quantity * unitPricePaisa);
    const effectiveUnitPricePaisa =
      Math.abs(expectedLinePaisa - lineTotalPaisa) <= 5
        ? unitPricePaisa
        : Math.round(lineTotalPaisa / quantity);

    positiveItems.push({
      name,
      quantity,
      unit: item.unit.trim() || 'item',
      unit_price: effectiveUnitPricePaisa / 100,
      line_total: lineTotalPaisa / 100,
    });
  });

  if (!positiveItems.length) {
    throw new Error('Add at least one positive line item before saving.');
  }

  const discountPaisa = parsePaisa(draft.discount || '0', 'Discount') + creditPaisa;
  const subtotalPaisa = positiveItems.reduce((sum, item) => sum + Math.round(item.line_total * 100), 0);
  const finalSubtotalPaisa = subtotalPaisa;
  let finalTaxPaisa = taxPaisa;
  const finalDiscountPaisa = discountPaisa;
  let finalTotalPaisa = totalPaisa;

  if (finalSubtotalPaisa + finalTaxPaisa - finalDiscountPaisa !== finalTotalPaisa) {
    if (finalTaxPaisa === 0 && finalTotalPaisa > finalSubtotalPaisa - finalDiscountPaisa) {
      finalTaxPaisa = finalTotalPaisa - finalSubtotalPaisa + finalDiscountPaisa;
    } else {
      finalTotalPaisa = Math.max(100, finalSubtotalPaisa + finalTaxPaisa - finalDiscountPaisa);
    }
  }

  const mergedNotes = [draft.notes.trim(), ...creditNotes].filter(Boolean).join(' · ') || null;

  return {
    merchant_name: draft.merchant.trim(),
    receipt_date: normalizeReceiptDate(draft.date),
    category,
    payment_method: paymentMethod,
    subtotal: finalSubtotalPaisa / 100,
    tax: finalTaxPaisa / 100,
    discount: finalDiscountPaisa / 100,
    grand_total: finalTotalPaisa / 100,
    items: positiveItems,
    notes: mergedNotes,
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

export const ScanScreen: React.FC<ScanScreenProps> = ({ onConfirmReceipt, onOpenVoice, onOpenManualEntry, language = 'roman_urdu' }) => {
  const { colors, gradients, isDark } = useTheme();
  const L = (roman: string, english: string, urdu: string) => pick(language, roman, english, urdu);
  // The viewfinder follows the theme: a camera-like dark panel at night, a light card by day.
  const vf = isDark
    ? { bg: ['#15132E', '#0B0A1A'] as [string, string], border: 'transparent', title: '#FFFFFF', hint: 'rgba(255,255,255,0.65)', muted: 'rgba(255,255,255,0.7)', haloBg: 'rgba(139,108,255,0.25)', haloBorder: 'rgba(255,255,255,0.18)', haloIcon: '#FFFFFF', imageBg: 'rgba(255,255,255,0.04)', outlineBorder: 'rgba(255,255,255,0.25)', outlineText: '#FFFFFF', accent: '#2EE6A6', bracket: '#8B6CFF', tag: '#B6A4FF' }
    : { bg: ['#FFFFFF', '#F3F0FF'] as [string, string], border: colors.border, title: colors.text, hint: colors.textSecondary, muted: colors.textSecondary, haloBg: colors.primarySoft, haloBorder: colors.border, haloIcon: colors.primary, imageBg: colors.surfaceAlt, outlineBorder: colors.borderStrong, outlineText: colors.text, accent: colors.mint, bracket: colors.primary, tag: colors.primaryText };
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
    setDraft((current) => {
      if (!current) return current;
      return {
        ...current,
        items: current.items.map((item, itemIndex) => {
          if (itemIndex !== index) return item;
          const next = { ...item, [key]: value };
          const qty = Number(next.quantity.replace(/,/g, '').trim());
          const unitPrice = Number(next.unitPrice.replace(/,/g, '').trim());
          const lineTotal = Number(next.lineTotal.replace(/,/g, '').trim());

          if (key === 'quantity') {
            if (Number.isFinite(qty) && qty > 0) {
              if (next.unitPrice.trim() !== '' && Number.isFinite(unitPrice) && unitPrice >= 0) {
                next.lineTotal = (Math.round(qty * Math.round(unitPrice * 100)) / 100).toFixed(2);
              } else if (next.lineTotal.trim() !== '' && Number.isFinite(lineTotal) && lineTotal >= 0) {
                next.unitPrice = (Math.round((lineTotal * 100) / qty) / 100).toFixed(2);
              }
            }
          } else if (key === 'unitPrice') {
            if (Number.isFinite(qty) && qty > 0 && next.unitPrice.trim() !== '' && Number.isFinite(unitPrice) && unitPrice >= 0) {
              next.lineTotal = (Math.round(qty * Math.round(unitPrice * 100)) / 100).toFixed(2);
            }
          } else if (key === 'lineTotal') {
            if (Number.isFinite(qty) && qty > 0 && next.lineTotal.trim() !== '' && Number.isFinite(lineTotal) && lineTotal >= 0) {
              next.unitPrice = (Math.round((lineTotal * 100) / qty) / 100).toFixed(2);
            }
          }
          return next;
        }),
      };
    });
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

  const stage: 0 | 1 | 2 | 3 = draft ? 3 : busy === 'extract' ? 2 : busy === 'upload' ? 1 : asset ? 1 : 0;
  const STEPS = [
    { icon: 'image' as const, label: L('Photo', 'Photo', 'تصویر') },
    { icon: 'cloud-upload' as const, label: L('Upload', 'Upload', 'اپلوڈ') },
    { icon: 'sparkles' as const, label: L('AI Read', 'AI Read', 'اے آئی') },
    { icon: 'checkmark-done' as const, label: L('Jaiza', 'Review', 'جائزہ') },
  ];
  const scanning = busy === 'upload' || busy === 'extract';
  const categoryMeta = getCategoryMeta(category);

  return (
    <ScrollView
      style={{ flex: 1 }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      {/* Mode switcher */}
      <FadeIn style={styles.hPad}>
        <View style={[styles.segment, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <PressableScale onPress={onOpenManualEntry ?? onOpenVoice} style={styles.segmentTab} accessibilityRole="button">
            <Ionicons name="create" size={14} color={colors.textSecondary} />
            <Text style={[styles.segmentText, { color: colors.textSecondary }]}>{L('Likh kar', 'Manual', 'لکھ کر')}</Text>
          </PressableScale>
          <View style={[styles.segmentTab, styles.segmentActive, shadow(gradients.brand[0], 8, 0.35)]}>
            <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: RADIUS.full }]} />
            <Ionicons name="scan" size={14} color="#FFFFFF" />
            <Text style={[styles.segmentText, { color: '#FFFFFF' }]}>{L('AI Scanner', 'AI Scanner', 'اے آئی اسکینر')}</Text>
          </View>
          <PressableScale onPress={onOpenVoice} style={styles.segmentTab} accessibilityRole="button">
            <Ionicons name="mic" size={14} color={colors.textSecondary} />
            <Text style={[styles.segmentText, { color: colors.textSecondary }]}>{L('Awaaz', 'Voice', 'آواز')}</Text>
          </PressableScale>
        </View>
      </FadeIn>

      {/* Progress stepper */}
      <FadeIn delay={60} style={[styles.hPad, styles.stepper]}>
        {STEPS.map((step, index) => {
          const done = index < stage || (index === 3 && stage === 3);
          const active = index === stage && !done;
          return (
            <React.Fragment key={step.label}>
              <View style={styles.step}>
                {active ? (
                  <Breathe min={0.92} max={1.08} duration={1400}>
                    <IconBadge icon={step.icon} gradient={gradients.brand} size={34} />
                  </Breathe>
                ) : (
                  <IconBadge icon={done ? 'checkmark' : step.icon} gradient={done ? gradients.mint : [colors.surfaceRaised, colors.surfaceAlt]} color={done ? '#062A1E' : colors.textTertiary} size={34} />
                )}
                <Text style={[styles.stepLabel, { color: active || done ? colors.text : colors.textTertiary }]}>{step.label}</Text>
              </View>
              {index < STEPS.length - 1 && (
                <View style={[styles.stepLine, { backgroundColor: index < stage ? colors.mint : colors.border }]} />
              )}
            </React.Fragment>
          );
        })}
      </FadeIn>

      {/* Viewfinder */}
      <FadeIn delay={120} from="scale" style={styles.hPad}>
        <View style={[styles.viewfinder, { borderWidth: isDark ? 0 : 1, borderColor: vf.border }, shadow(isDark ? '#000' : colors.shadow, 14, isDark ? 0.35 : 0.08)]}>
          <LinearGradient colors={vf.bg} style={StyleSheet.absoluteFill} />
          <Breathe min={0.985} max={1.015} duration={2600} style={StyleSheet.absoluteFill}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
              <View
                key={corner}
                style={[
                  styles.bracket,
                  { borderColor: draft ? vf.accent : vf.bracket },
                  corner === 'tl' && { top: 14, left: 14, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
                  corner === 'tr' && { top: 14, right: 14, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
                  corner === 'bl' && { bottom: 14, left: 14, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
                  corner === 'br' && { bottom: 14, right: 14, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
                ]}
              />
            ))}
          </Breathe>

          {asset ? (
            <View style={styles.vfInner}>
              <View style={styles.vfHeader}>
                <Tag
                  label={draft ? 'AI NE PARH LIYA' : scanning ? 'AI PARH RAHA HAI' : 'PHOTO READY'}
                  color={draft ? vf.accent : vf.tag}
                  icon={draft ? 'checkmark-circle' : 'scan'}
                />
                {draft ? <Text style={[styles.vfTotal, NUMERIC, { color: vf.accent }]}>Rs {draft.total}</Text> : null}
              </View>
              <View style={[styles.imageWrap, { backgroundColor: vf.imageBg }]}>
                <Image source={{ uri: asset.uri }} style={styles.image} resizeMode="contain" />
                <ScanLine height={220} color={vf.accent} active={scanning} />
              </View>

              {busy && (
                <View style={styles.processing}>
                  <TypingDots color={vf.accent} size={7} />
                  <Text style={[styles.processingText, { color: vf.title }]}>
                    {busy === 'upload' ? 'Receipt upload ho rahi hai…' : busy === 'extract' ? 'AI receipt parh raha hai…' : busy === 'save' ? 'Khaate mein save ho raha hai…' : 'Processing…'}
                  </Text>
                </View>
              )}

              {!draft && !busy && (
                <View style={styles.vfActions}>
                  {!error && (
                    <GradientButton
                      label={uploadId ? 'Dobara scan karein' : 'AI se scan karein'}
                      icon="sparkles"
                      gradient={gradients.mint}
                      textStyle={{ color: '#062A1E' }}
                      onPress={() => void uploadAndExtract()}
                      size="lg"
                      style={{ alignSelf: 'stretch' }}
                    />
                  )}
                  <PressableScale onPress={clearSelection} style={styles.linkButton}>
                    <Ionicons name="images" size={14} color={vf.muted} />
                    <Text style={[styles.linkText, { color: vf.muted }]}>Doosri photo chunein</Text>
                  </PressableScale>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.vfEmpty}>
              <ScanLine height={300} color={vf.bracket} active />
              <Tag label={L('AI SCANNER TAYYAR', 'AI SCANNER READY', 'اے آئی اسکینر تیار ہے')} color={vf.accent} icon="radio-button-on" />
              <Float distance={8} style={{ marginVertical: SPACING.lg }}>
                <View style={[styles.cameraHalo, { backgroundColor: vf.haloBg, borderColor: vf.haloBorder }]}>
                  <Ionicons name="receipt" size={44} color={vf.haloIcon} />
                </View>
              </Float>
              <Text style={[styles.vfTitle, { color: vf.title }]}>{L('Receipt ki photo lein', 'Snap your receipt', 'رسید کی تصویر لیں')}</Text>
              <Text style={[styles.vfHint, { color: vf.hint }]}>{L('Rashan, petrol, bijli, gas — koi bhi Pakistani bill ya kachi parchi', 'Groceries, fuel, utility bills — any receipt', 'راشن، پٹرول، بجلی یا گیس کا کوئی بھی بل')}</Text>
              <View style={styles.vfButtons}>
                <GradientButton
                  label={L('Camera', 'Camera', 'کیمرہ')}
                  icon="camera"
                  gradient={gradients.mint}
                  textStyle={{ color: '#062A1E' }}
                  onPress={() => void captureWithCamera()}
                  disabled={busy !== null}
                  style={{ flex: 1 }}
                />
                <GradientButton
                  label={L('Gallery', 'Gallery', 'گیلری')}
                  icon="images"
                  variant="outline"
                  textStyle={{ color: vf.outlineText }}
                  onPress={() => void pickFromGallery()}
                  disabled={busy !== null}
                  style={{ flex: 1, borderColor: vf.outlineBorder }}
                />
              </View>
            </View>
          )}
        </View>
      </FadeIn>

      {error && (
        <FadeIn style={[styles.hPad, { marginTop: SPACING.md }]}>
          <ErrorBanner
            message={retryRemainingSeconds > 0 ? `${error} (${retryRemainingSeconds}s)` : error}
            onRetry={!!asset && !draft && !busy && retryRemainingSeconds === 0 ? () => void uploadAndExtract() : undefined}
          />
        </FadeIn>
      )}

      {/* Review form */}
      {draft && extraction && (
        <FadeIn delay={80} style={[styles.hPad, { marginTop: SPACING.lg }]}>
          <Card>
            <View style={styles.reviewHead}>
              <IconBadge icon={categoryMeta.icon} gradient={categoryMeta.gradient} size={48} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewKicker, { color: colors.textTertiary }]}>{L('KUL RAQAM', 'EXTRACTED TOTAL', 'کل رقم')}</Text>
                <Text style={[styles.reviewTotal, NUMERIC, { color: colors.text }]}>Rs {draft.total}</Text>
              </View>
              <Tag label={L('KHUD BHAR GAYA', 'AUTO-FILLED', 'خودکار اندراج')} color={colors.mint} icon="sparkles" />
            </View>

            {notice && (
              <View style={[styles.notice, { backgroundColor: colors.mintSoft }]}>
                <Text style={[styles.noticeText, { color: colors.mint }]}>{notice}</Text>
              </View>
            )}

            <TextField label={L('Dukan / Merchant', 'Store / Merchant', 'دکان / ادارہ')} icon="storefront" value={draft.merchant} onChangeText={(value) => updateDraft('merchant', value)} placeholder={L('Dukan ka naam', 'Store name', 'دکان کا نام')} />
            <View style={styles.twoFields}>
              <TextField label={L('Tareekh', 'Date', 'تاریخ')} icon="calendar" value={draft.date} onChangeText={(value) => updateDraft('date', value)} placeholder="YYYY-MM-DD" containerStyle={{ flex: 1.3 }} />
              <TextField label={L('Currency', 'Currency', 'کرنسی')} value={draft.currency} onChangeText={(value) => updateDraft('currency', value)} placeholder="PKR" containerStyle={{ flex: 1 }} />
            </View>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{L('Category', 'Category', 'زمرہ')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {CATEGORIES.map((value) => {
                const meta = getCategoryMeta(value);
                return <Chip key={value} label={L(meta.roman, meta.label, meta.urdu)} icon={meta.icon} color={meta.color} selected={category === value} onPress={() => setCategory(value)} />;
              })}
            </ScrollView>

            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{L('Adaigi ka tareeqa', 'Payment', 'ادائیگی کا طریقہ')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {PAYMENT_METHODS.map((value) => (
                <Chip key={value} label={value} icon={PAYMENT_ICONS[value]} selected={paymentMethod === value} onPress={() => setPaymentMethod(value)} />
              ))}
            </ScrollView>

            <View style={[styles.itemsHeader, { borderTopColor: colors.border }]}>
              <Text style={[styles.itemsTitle, { color: colors.text }]}>{L('Ashya', 'Items', 'اشیاء')} ({draft.items.length})</Text>
              <PressableScale
                onPress={() => setDraft((current) => current ? { ...current, items: [...current.items, { name: '', quantity: '1', unit: 'item', unitPrice: '0', lineTotal: '0' }] } : current)}
                style={[styles.addLine, { backgroundColor: colors.primarySoft }]}
              >
                <Ionicons name="add" size={14} color={colors.primaryText} />
                <Text style={[styles.addLineText, { color: colors.primaryText }]}>{L('Line add karein', 'Add line', 'شامل کریں')}</Text>
              </PressableScale>
            </View>

            {draft.items.map((item, index) => (
              <FadeIn key={`receipt-item-${index}`} delay={index * 40}>
                <View style={[styles.itemCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                  <View style={styles.itemTop}>
                    <View style={[styles.itemNum, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.itemNumText, { color: colors.primaryText }]}>{index + 1}</Text>
                    </View>
                    <TextField
                      value={item.name}
                      onChangeText={(value) => updateItem(index, 'name', value)}
                      placeholder="Item name"
                      containerStyle={{ flex: 1, marginBottom: 0 }}
                      accessibilityLabel={`Item ${index + 1} name`}
                    />
                    {draft.items.length > 1 && (
                      <PressableScale
                        onPress={() => setDraft((current) => current ? { ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) } : current)}
                        hitSlop={8}
                        accessibilityLabel={`Remove item ${index + 1}`}
                      >
                        <Ionicons name="trash" size={16} color={colors.coral} />
                      </PressableScale>
                    )}
                  </View>
                  <View style={styles.twoFields}>
                    <TextField label="Qty" value={item.quantity} onChangeText={(value) => updateItem(index, 'quantity', value)} placeholder="1" keyboardType="decimal-pad" containerStyle={{ flex: 0.85, marginBottom: SPACING.sm }} />
                    <TextField label="Unit Price" prefix="Rs" value={item.unitPrice} onChangeText={(value) => updateItem(index, 'unitPrice', value)} placeholder="0.00" keyboardType="decimal-pad" containerStyle={{ flex: 1.35, marginBottom: SPACING.sm }} />
                  </View>
                  <TextField label="Line Total" prefix="Rs" value={item.lineTotal} onChangeText={(value) => updateItem(index, 'lineTotal', value)} placeholder="0.00" keyboardType="decimal-pad" containerStyle={{ marginBottom: SPACING.sm }} />
                </View>
              </FadeIn>
            ))}

            <GradientButton
              label={L('Khaate mein save karein', 'Save to expenses', 'کھاتے میں محفوظ کریں')}
              icon="lock-closed"
              gradient={gradients.mint}
              textStyle={{ color: '#062A1E' }}
              onPress={() => void confirmAndSave()}
              loading={busy === 'save'}
              disabled={busy !== null}
              size="lg"
              style={{ marginTop: SPACING.md }}
            />
          </Card>
        </FadeIn>
      )}

      {/* Voice promo */}
      {!draft && (
        <FadeIn delay={200} style={[styles.hPad, { marginTop: SPACING.lg }]}>
          <PressableScale onPress={onOpenVoice} scaleTo={0.97} haptic="press">
            <Card style={styles.voiceCard}>
              <View style={styles.voiceHead}>
                <IconBadge icon="mic" gradient={gradients.mint} color="#062A1E" size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.voiceTitle, { color: colors.text }]}>{L('Receipt nahi hai? Bol dein!', 'No receipt? Speak instead!', 'رسید نہیں ہے؟ بول کر لکھوائیں!')}</Text>
                  <Text style={[styles.voiceSub, { color: colors.textSecondary }]}>{L('“Imtiaz se 850 ka rashan liya”', '“Spent 850 on groceries at Imtiaz”', '“امتیاز سے ۸۵۰ کا راشن لیا”')}</Text>
                </View>
                <Ionicons name="arrow-forward-circle" size={26} color={colors.mint} />
              </View>
              <Waveform colors={[colors.mint, colors.primary]} active height={26} bars={28} />
            </Card>
          </PressableScale>
        </FadeIn>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    paddingTop: SPACING.xs,
    paddingBottom: ANDROID_SAFE_INSETS.contentPaddingBottom,
  },
  hPad: { marginHorizontal: SPACING.lg },
  segment: {
    flexDirection: 'row',
    borderRadius: RADIUS.full,
    borderWidth: 1,
    padding: 4,
  },
  segmentTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: RADIUS.full,
  },
  segmentActive: {
    overflow: 'hidden',
  },
  segmentText: {
    fontSize: 12.5,
    fontFamily: FONT.heavy,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: SPACING.lg,
    marginBottom: SPACING.base,
  },
  step: {
    alignItems: 'center',
    gap: 6,
    width: 54,
  },
  stepLabel: {
    fontSize: 10.5,
    fontFamily: FONT.heavy,
  },
  stepLine: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    marginTop: 16,
  },
  viewfinder: {
    borderRadius: RADIUS.xxl,
    overflow: 'hidden',
    minHeight: 330,
  },
  bracket: {
    position: 'absolute',
    width: 34,
    height: 34,
  },
  vfEmpty: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.xl,
  },
  cameraHalo: {
    width: 92,
    height: 92,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(139,108,255,0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  vfTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontFamily: FONT.black,
  },
  vfHint: {
    fontFamily: FONT.regular,
    color: 'rgba(255,255,255,0.65)',
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 260,
  },
  vfButtons: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
    alignSelf: 'stretch',
  },
  vfInner: {
    padding: SPACING.lg,
    paddingTop: SPACING.xl,
  },
  vfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  vfTotal: {
    color: '#2EE6A6',
    fontSize: 18,
    fontFamily: FONT.black,
  },
  imageWrap: {
    height: 220,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  processing: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: SPACING.base,
  },
  processingText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: FONT.bold,
  },
  vfActions: {
    alignItems: 'center',
    marginTop: SPACING.base,
    gap: SPACING.sm,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: SPACING.sm,
  },
  linkText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12.5,
    fontFamily: FONT.bold,
  },
  reviewHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginBottom: SPACING.base,
  },
  reviewKicker: {
    fontSize: 10,
    fontFamily: FONT.black,
    letterSpacing: 1,
  },
  reviewTotal: {
    fontSize: 26,
    fontFamily: FONT.black,
    letterSpacing: -0.6,
  },
  notice: {
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.base,
  },
  noticeText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: FONT.semibold,
  },
  twoFields: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: FONT.bold,
    marginLeft: 4,
  },
  chipRow: {
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  itemsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: SPACING.base,
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  itemsTitle: {
    fontSize: 15,
    fontFamily: FONT.heavy,
  },
  addLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  addLineText: {
    fontSize: 12,
    fontFamily: FONT.heavy,
  },
  itemCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    paddingBottom: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  itemNum: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemNumText: {
    fontSize: 12,
    fontFamily: FONT.black,
  },
  voiceCard: {
    gap: SPACING.md,
  },
  voiceHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  voiceTitle: {
    fontSize: 14.5,
    fontFamily: FONT.heavy,
  },
  voiceSub: {
    fontFamily: FONT.regular,
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 2,
  },
});
