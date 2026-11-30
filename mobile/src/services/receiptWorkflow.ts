import type { ReceiptExtractionData } from '../types/api';

export const MAX_RECEIPT_IMAGE_BYTES = 10 * 1024 * 1024;

export interface ReceiptFileDescriptor {
  fileName: string | null | undefined;
  mimeType: string | null | undefined;
  sizeBytes: number | null | undefined;
}

const SUPPORTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXTENSION_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export function validateReceiptImage(file: ReceiptFileDescriptor): string | null {
  const extension = file.fileName?.split('.').pop()?.toLowerCase();
  const mimeType = file.mimeType?.toLowerCase() || (extension ? EXTENSION_TO_MIME[extension] : undefined);
  if (!mimeType || !SUPPORTED_MIME_TYPES.has(mimeType)) {
    return 'Choose a JPEG, PNG, or WebP receipt image. PDF and HEIC images cannot be scanned.';
  }
  if (!Number.isFinite(file.sizeBytes) || !file.sizeBytes || file.sizeBytes <= 0) {
    return 'The image size could not be verified. Choose the image again and retry.';
  }
  if (file.sizeBytes > MAX_RECEIPT_IMAGE_BYTES) {
    return 'Receipt images must be 10 MB or smaller.';
  }
  return null;
}

export interface ReceiptReviewItem {
  name: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  lineTotal: string;
}

export interface ReceiptReviewDraft {
  merchant: string;
  date: string;
  currency: string;
  subtotal: string;
  tax: string;
  discount: string;
  total: string;
  notes: string;
  items: ReceiptReviewItem[];
}

export function createReceiptReviewDraft(data: ReceiptExtractionData): ReceiptReviewDraft {
  const lineItems: ReceiptReviewItem[] = (data.line_items && data.line_items.length)
    ? data.line_items.map((item) => {
        const qty = item.quantity == null ? '1' : String(item.quantity);
        const total = item.line_total == null ? (item.unit_price != null ? String(item.unit_price) : '') : String(item.line_total);
        const price = item.unit_price == null ? total : String(item.unit_price);
        return {
          name: item.name || 'Item',
          quantity: qty,
          unit: 'item',
          unitPrice: price,
          lineTotal: total,
        };
      })
    : [];

  const itemsSum = lineItems.reduce((acc, it) => acc + (Number(it.lineTotal) || 0), 0);
  const totalVal = data.grand_total != null ? data.grand_total : (data.subtotal != null ? data.subtotal : itemsSum);
  const subtotalVal = data.subtotal != null ? data.subtotal : (itemsSum > 0 ? itemsSum : totalVal);
  const taxVal = data.tax != null ? data.tax : (totalVal > subtotalVal ? Math.round((totalVal - subtotalVal) * 100) / 100 : 0);
  const discountVal = data.discount != null ? data.discount : 0;

  const finalItems = lineItems.length
    ? lineItems
    : [{ name: data.merchant_name || 'Expense Item', quantity: '1', unit: 'item', unitPrice: String(totalVal || '0'), lineTotal: String(totalVal || '0') }];

  return {
    merchant: data.merchant_name ?? '',
    date: data.receipt_date ?? '',
    currency: data.currency ?? 'PKR',
    subtotal: String(subtotalVal || '0'),
    tax: String(taxVal),
    discount: String(discountVal),
    total: String(totalVal || '0'),
    notes: data.notes ?? '',
    items: finalItems,
  };
}
