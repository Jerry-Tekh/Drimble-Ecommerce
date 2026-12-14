import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearCheckoutSubmissionKeys,
  submitCheckoutIntent,
} from '../src/features/checkout/checkoutSubmission';

const intent = {
  shippingMethodId: 'shipping-method-1',
  shippingAddress: {
    recipientName: 'Customer Example',
    phone: '+2348000000000',
    addressLine1: '1 Market Street',
    city: 'Lagos',
    stateOrRegion: 'Lagos',
    countryCode: 'NG',
  },
};

describe('checkout submission', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('reuses the persisted idempotency key for the same checkout intent', async () => {
    const uuid = vi
      .spyOn(crypto, 'randomUUID')
      .mockReturnValue('9b4e1997-5e91-4c9d-9a9f-c7ec1d2b03a4');
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (input) => {
      const isAuthRefresh = String(input).endsWith('/auth/me');
      return new Response(
        JSON.stringify(isAuthRefresh
          ? { accessToken: 'test-access-token', csrfToken: 'test-csrf-token' }
          : {
              checkout: {
                orderNumber: 'NT260101A1B2C3D4',
                paymentReference: 'NT0123456789abcdef0123456789abcdef',
                paymentStatus: 'PENDING',
                authorizationUrl: null,
              },
            }),
        { status: isAuthRefresh ? 200 : 201, headers: { 'content-type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetcher);

    const items = [{ variantId: 'variant-1', quantity: 2 }];
    await submitCheckoutIntent(intent, items);
    await submitCheckoutIntent(intent, items);

    const checkoutCalls = fetcher.mock.calls.filter(([url]) =>
      String(url).endsWith('/checkout'),
    );
    expect(checkoutCalls).toHaveLength(2);
    expect(uuid).toHaveBeenCalledOnce();
    const firstOptions = checkoutCalls[0][1];
    const secondOptions = checkoutCalls[1][1];
    expect(new Headers(firstOptions?.headers).get('idempotency-key')).toBe(
      '9b4e1997-5e91-4c9d-9a9f-c7ec1d2b03a4',
    );
    expect(new Headers(secondOptions?.headers).get('idempotency-key')).toBe(
      '9b4e1997-5e91-4c9d-9a9f-c7ec1d2b03a4',
    );
    expect(new Headers(firstOptions?.headers).get('x-cart-fingerprint')).toMatch(
      /^[a-f0-9]{64}$/,
    );
  });

  it('clears only persisted checkout keys after payment confirmation', () => {
    sessionStorage.setItem('novatrend.checkout.fingerprint', 'uuid');
    sessionStorage.setItem('unrelated.preference', 'value');

    clearCheckoutSubmissionKeys();

    expect(sessionStorage.getItem('novatrend.checkout.fingerprint')).toBeNull();
    expect(sessionStorage.getItem('unrelated.preference')).toBe('value');
  });
});
