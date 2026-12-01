import assert from 'node:assert/strict';
import test from 'node:test';
import { createReceiptReviewDraft, MAX_RECEIPT_IMAGE_BYTES, validateReceiptImage } from './src/services/receiptWorkflow.ts';
import { createApiError, parseRetryAfterMs } from './src/services/apiError.ts';

test('Retry-After seconds and HTTP dates are parsed without exposing response content', () => {
  assert.equal(parseRetryAfterMs('17', 1_000), 17_000);
  assert.equal(parseRetryAfterMs(new Date(21_000).toUTCString(), 1_000), 20_000);
  assert.equal(parseRetryAfterMs('invalid', 1_000), null);
});

test('429 API errors retain a bounded retry delay from response headers', () => {
  const error = createApiError(429, { detail: 'provider rate limit' }, new Headers({ 'retry-after': '90000' }));
  assert.equal(error.status, 429);
  assert.equal(error.retryAfterMs, 24 * 60 * 60 * 1000);
  assert.match(error.message, /429/);
});

test('429 API errors safely allow manual retry when Retry-After is absent', () => {
  const error = createApiError(429, undefined, new Headers());
  assert.equal(error.retryAfterMs, null);
});

test('receipt image validation accepts supported image types within the backend limit', () => {
  assert.equal(validateReceiptImage({ fileName: 'slip.webp', mimeType: 'image/webp', sizeBytes: 200 }), null);
  assert.equal(validateReceiptImage({ fileName: 'slip.jpg', mimeType: null, sizeBytes: MAX_RECEIPT_IMAGE_BYTES }), null);
});

test('receipt image validation rejects unsupported formats, unknown sizes, and oversized files', () => {
  assert.match(validateReceiptImage({ fileName: 'bill.pdf', mimeType: 'application/pdf', sizeBytes: 100 }) ?? '', /JPEG, PNG, or WebP/);
  assert.match(validateReceiptImage({ fileName: 'receipt.png', mimeType: 'image/png', sizeBytes: null }) ?? '', /size could not be verified/);
  assert.match(validateReceiptImage({ fileName: 'receipt.png', mimeType: 'image/png', sizeBytes: MAX_RECEIPT_IMAGE_BYTES + 1 }) ?? '', /10 MB/);
});

test('OCR review draft preserves extracted values and leaves missing fields editable', () => {
  const extracted = {
    is_receipt: true,
    rejection_reason: null,
    merchant_name: 'Shop',
    receipt_date: null,
    currency: 'PKR',
    subtotal: null,
    tax: 0,
    discount: null,
    grand_total: 125.5,
    line_items: [{ name: 'Milk', quantity: 1, unit_price: 125.5, line_total: null, confidence: 0.8 }],
    payment_method: null,
    notes: null,
    overall_confidence: 0.8,
    warnings: [],
  };
  const draft = createReceiptReviewDraft(extracted);
  assert.equal(draft.merchant, 'Shop');
  assert.equal(draft.total, '125.5');
  assert.equal(draft.items[0].unitPrice, '125.5');
  assert.equal(draft.items[0].lineTotal, '125.5');
  assert.equal(draft.date, '');
});

test('an OCR response without items leaves a default user-editable item', () => {
  const extracted = {
    is_receipt: true,
    rejection_reason: null,
    merchant_name: null,
    receipt_date: null,
    currency: null,
    subtotal: null,
    tax: null,
    discount: null,
    grand_total: null,
    line_items: [],
    payment_method: null,
    notes: null,
    overall_confidence: 0,
    warnings: [],
  };
  assert.deepEqual(createReceiptReviewDraft(extracted).items[0], {
    name: 'Expense Item', quantity: '1', unit: 'item', unitPrice: '0', lineTotal: '0',
  });
});
