import { ApiClientError, apiRequest } from '../../api/client';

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
const ACTIVE_CHECKOUT_KEY = `${STORAGE_PREFIX}active`;

type CheckoutCartLine = { variantId: string; quantity: number };

async function sha256(value: unknown) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export async function checkoutCartFingerprint(items: CheckoutCartLine[]) {
  const canonicalItems = items
    .map(({ variantId, quantity }) => ({ variantId, quantity }))
    .sort((left, right) => left.variantId.localeCompare(right.variantId));
  return sha256(canonicalItems);
}

async function idempotencyKeyForIntent(
  intent: CheckoutIntent,
  cartFingerprint: string,
) {
  const intentFingerprint = await sha256(intent);
  const fingerprint = await sha256({ version: 2, intent, cartFingerprint });
  const storageKey = `${STORAGE_PREFIX}v2.${fingerprint}`;
  const existing = sessionStorage.getItem(storageKey);
  if (existing) {
    return { key: existing, isLegacy: false, storageKey };
  }

  const legacyStorageKey = `${STORAGE_PREFIX}${intentFingerprint}`;
  const legacyKey = sessionStorage.getItem(legacyStorageKey);
  if (legacyKey) {
    return { key: legacyKey, isLegacy: true, storageKey, legacyStorageKey };
  }

  const key = crypto.randomUUID();
  sessionStorage.setItem(storageKey, key);
  return { key, isLegacy: false, storageKey };
}

export async function submitCheckoutIntent(
  intent: CheckoutIntent,
  items: CheckoutCartLine[],
) {
  const cartFingerprint = await checkoutCartFingerprint(items);
  const initialKey = await idempotencyKeyForIntent(intent, cartFingerprint);
  const submit = (idempotencyKey: string) => {
    sessionStorage.setItem(ACTIVE_CHECKOUT_KEY, idempotencyKey);
    return apiRequest<{ checkout: CheckoutResponse }>('/checkout', {
      method: 'POST',
      body: intent,
      headers: {
        'idempotency-key': idempotencyKey,
        'x-cart-fingerprint': cartFingerprint,
      },
    });
  };

  try {
    const result = await submit(initialKey.key);
    if (initialKey.isLegacy) {
      sessionStorage.setItem(initialKey.storageKey, initialKey.key);
      if (initialKey.legacyStorageKey) {
        sessionStorage.removeItem(initialKey.legacyStorageKey);
      }
    }
    return result.checkout;
  } catch (error) {
    if (
      !initialKey.isLegacy ||
      !(error instanceof ApiClientError) ||
      error.code !== 'IDEMPOTENCY_CART_CHANGED'
    ) {
      throw error;
    }

    const fingerprint = await sha256({ version: 2, intent, cartFingerprint });
    const storageKey = `${STORAGE_PREFIX}v2.${fingerprint}`;
    const currentKey = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
    sessionStorage.setItem(storageKey, currentKey);
    const result = await submit(currentKey);
    if (initialKey.legacyStorageKey) {
      sessionStorage.removeItem(initialKey.legacyStorageKey);
    }
    return result.checkout;
  }
}

export function clearCheckoutSubmissionKeys() {
  for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = sessionStorage.key(index);
    if (key?.startsWith(STORAGE_PREFIX)) {
      sessionStorage.removeItem(key);
    }
  }
}
