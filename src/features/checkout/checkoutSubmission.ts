import { apiRequest } from '../../api/client';

export interface CheckoutIntent {
  shippingMethodId: string;
  couponCode?: string;
  shippingAddress: {
    recipientName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    stateOrRegion: string;
    postalCode?: string;
    countryCode: string;
    landmark?: string;
  };
}

export interface CheckoutResponse {
  orderNumber: string;
  paymentReference: string;
  paymentStatus: string;
  authorizationUrl: string | null;
}

const STORAGE_PREFIX = 'novatrend.checkout.';

async function idempotencyKeyForIntent(intent: CheckoutIntent) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(intent)),
  );
  const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  const storageKey = `${STORAGE_PREFIX}${fingerprint}`;
  const existing = sessionStorage.getItem(storageKey);
  if (existing) return existing;

  const key = crypto.randomUUID();
  sessionStorage.setItem(storageKey, key);
  return key;
}

export async function submitCheckoutIntent(intent: CheckoutIntent) {
  const idempotencyKey = await idempotencyKeyForIntent(intent);
  const result = await apiRequest<{ checkout: CheckoutResponse }>('/checkout', {
    method: 'POST',
    body: intent,
    headers: { 'idempotency-key': idempotencyKey },
  });
  return result.checkout;
}

export function clearCheckoutSubmissionKeys() {
  for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = sessionStorage.key(index);
    if (key?.startsWith(STORAGE_PREFIX)) {
      sessionStorage.removeItem(key);
    }
  }
}
